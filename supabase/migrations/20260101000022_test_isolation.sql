-- Test order isolation and cleanup (tester access RF-03): tests stay out of every figure, and the
-- data of a test attempt is deleted 72 hours after the attempt was created.

-- Selects the due test attempts without scanning every attempt.
create index purchase_attempts_test_created_idx
  on public.purchase_attempts (created_at) where is_test;

-- The version comparison ignores tests: same columns, same order, one more filter. The grants of the
-- existing view are kept by "create or replace".
create or replace view public.attempt_version_outcomes with (security_invoker = true) as
select pa.id as attempt_id,
       qv.id as version_id,
       qv.version,
       f.started_at,
       exists (select 1 from public.orders o where o.attempt_id = pa.id) as reached_checkout
from public.purchase_attempts pa
join lateral (
  select a.version_id, min(a.answered_at) as started_at
  from public.answers a
  where a.attempt_id = pa.id
  group by a.version_id
  order by min(a.answered_at)
  limit 1
) f on true
join public.questionnaire_versions qv on qv.id = f.version_id
where not pa.is_test;

-- The only source of orders, payments and revenue figures: real orders only.
create view public.sales_orders with (security_invoker = true) as
select o.id, o.attempt_id, o.amount_cents, o.status, o.failure_reason,
       o.approved_at, o.delivered_at, o.created_at
from public.orders o
where not o.is_test;

create view public.sales_payments with (security_invoker = true) as
select p.id, p.order_id, p.provider, p.status, p.amount_cents, p.paid_at, p.created_at
from public.payments p
join public.orders o on o.id = p.order_id
where not o.is_test;

revoke all on public.sales_orders from public, anon, authenticated;
revoke all on public.sales_payments from public, anon, authenticated;
grant select on public.sales_orders to service_role;
grant select on public.sales_payments to service_role;

-- The attempts whose test data is due: marked as a test, older than p_hours, with no real paid or
-- delivered order, and with no order in flight unless the attempt is older than p_hours + p_grace_hours.
-- Both the plan and the purge read it, so the conditions live in one place.
create function public.test_data_due_attempts(p_hours integer, p_grace_hours integer)
returns setof uuid
language sql stable as $$
  select a.id
    from public.purchase_attempts a
   where a.is_test
     and a.created_at < now() - make_interval(hours => p_hours)
     and not exists (
       select 1 from public.orders o
        where o.attempt_id = a.id
          and ((not o.is_test and o.status in ('APPROVED', 'PROCESSING', 'DELIVERED'))
               or exists (select 1 from public.payments p where p.order_id = o.id and p.status = 'PAID'))
     )
     and (
       a.created_at < now() - make_interval(hours => p_hours + p_grace_hours)
       or not exists (
         select 1 from public.orders o where o.attempt_id = a.id and o.status in ('APPROVED', 'PROCESSING')
       )
     )
$$;

-- Read only. Returns jsonb { attempts: [uuid], pdf_orders: [uuid], forced_orders: integer }: at most
-- p_limit due attempts (oldest first), the orders of those attempts that have a stored PDF, and how
-- many of their orders are still in flight (deleted after the grace period).
create function public.test_data_plan(p_limit integer, p_hours integer, p_grace_hours integer)
returns jsonb
language plpgsql stable as $$
declare
  v_attempts uuid[];
  v_pdf uuid[];
  v_forced integer;
begin
  select coalesce(array_agg(s.id order by s.created_at), '{}') into v_attempts from (
    select a.id, a.created_at
      from public.purchase_attempts a
     where a.id in (select public.test_data_due_attempts(p_hours, p_grace_hours))
     order by a.created_at
     limit p_limit
  ) s;
  select coalesce(array_agg(r.order_id), '{}') into v_pdf
    from public.results r
    join public.orders o on o.id = r.order_id
   where o.attempt_id = any(v_attempts) and r.pdf_path is not null;
  select count(*) into v_forced
    from public.orders o
   where o.attempt_id = any(v_attempts) and o.status in ('APPROVED', 'PROCESSING');
  return jsonb_build_object('attempts', to_jsonb(v_attempts), 'pdf_orders', to_jsonb(v_pdf), 'forced_orders', v_forced);
end $$;

-- Deletes the data of the given attempts, but only of those that still qualify: the marks, the age
-- and the paid orders are read again here, so a wrong id deletes nothing. Orders go first because
-- orders.attempt_id is "on delete set null". Returns jsonb { attempts, orders, customers } with the
-- numbers actually deleted. Idempotent.
create function public.purge_test_data(p_attempts uuid[], p_hours integer, p_grace_hours integer)
returns jsonb
language plpgsql as $$
declare
  v_order uuid;
  v_ids uuid[];
  v_customers uuid[];
  v_orders integer := 0;
  v_attempts integer := 0;
  v_gone integer := 0;
begin
  -- The same lock approve_order and erase_customer take: an order being approved is not deleted.
  for v_order in
    select o.id from public.orders o where o.attempt_id = any(p_attempts) order by o.id
  loop
    perform pg_advisory_xact_lock(hashtext('approve:' || v_order::text));
  end loop;

  select coalesce(array_agg(d), '{}') into v_ids
    from public.test_data_due_attempts(p_hours, p_grace_hours) d
   where d = any(p_attempts);
  if cardinality(v_ids) = 0 then
    return jsonb_build_object('attempts', 0, 'orders', 0, 'customers', 0);
  end if;

  select coalesce(array_agg(distinct customer_id), '{}') into v_customers
    from public.purchase_attempts where id = any(v_ids);

  delete from public.orders where attempt_id = any(v_ids);
  get diagnostics v_orders = row_count;
  delete from public.purchase_attempts where id = any(v_ids);
  get diagnostics v_attempts = row_count;
  delete from public.customers c
   where c.id = any(v_customers)
     and not exists (select 1 from public.purchase_attempts a where a.customer_id = c.id);
  get diagnostics v_gone = row_count;

  return jsonb_build_object('attempts', v_attempts, 'orders', v_orders, 'customers', v_gone);
end $$;

revoke all on function public.test_data_due_attempts(integer, integer) from public, anon, authenticated;
revoke all on function public.test_data_plan(integer, integer, integer) from public, anon, authenticated;
revoke all on function public.purge_test_data(uuid[], integer, integer) from public, anon, authenticated;
