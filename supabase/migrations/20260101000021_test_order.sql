-- Payment-free test order (tester access RF-02): the order mark and the approval without a charge.

-- Test mark of an order: set only by create_test_order, immutable afterwards.
alter table public.orders
  add column is_test boolean not null default false;

create function public.forbid_order_is_test_change() returns trigger
language plpgsql as $$
begin
  if new.is_test is distinct from old.is_test then
    raise exception 'orders.is_test cannot change after the order is created';
  end if;
  return new;
end $$;

create trigger orders_is_test_immutable
  before update of is_test on public.orders
  for each row execute function public.forbid_order_is_test_change();

revoke all on function public.forbid_order_is_test_change() from public, anon, authenticated;

-- Creates the approved order of a test attempt, with no charge and no payment row. Idempotent.
-- The attempt mark is read here, never taken from the caller. Returns jsonb
-- { state: 'created' | 'existing', order_id }.
create function public.create_test_order(p_attempt uuid, p_amount integer, p_token_hash text)
returns jsonb
language plpgsql as $$
declare
  v_expires timestamptz;
  v_is_test boolean;
  v_version uuid;
  v_questions integer;
  v_answers integer;
  v_order public.orders%rowtype;
begin
  perform pg_advisory_xact_lock(hashtext('checkout:' || p_attempt::text));

  select expires_at, is_test into v_expires, v_is_test from public.purchase_attempts where id = p_attempt;
  if v_expires is null or v_expires <= now() then
    raise exception 'ATTEMPT_NOT_FOUND' using errcode = 'P0001';
  end if;
  if not v_is_test then
    raise exception 'NOT_A_TEST_ATTEMPT' using errcode = 'P0001';
  end if;

  select version_id into v_version from public.answers where attempt_id = p_attempt limit 1;
  select count(*) into v_answers from public.answers where attempt_id = p_attempt;
  select count(*) into v_questions from public.questions where version_id = v_version;
  if v_version is null or v_questions = 0 or v_answers <> v_questions then
    raise exception 'ANSWERS_INCOMPLETE' using errcode = 'P0001';
  end if;

  -- A test order already exists (approved, in progress, delivered or failed): return it.
  select o.* into v_order from public.orders o
    where o.attempt_id = p_attempt and o.is_test
    order by o.created_at desc limit 1;
  if found then
    return jsonb_build_object('state', 'existing', 'order_id', v_order.id);
  end if;

  -- An order that is not a test: a PENDING one without a charge is a leftover and goes away,
  -- anything else stays and blocks the test order.
  delete from public.orders o
   where o.attempt_id = p_attempt and o.status = 'PENDING'
     and not exists (select 1 from public.payments p where p.order_id = o.id);
  if exists (select 1 from public.orders where attempt_id = p_attempt) then
    raise exception 'CHECKOUT_CONFLICT' using errcode = 'P0001';
  end if;

  insert into public.orders (attempt_id, amount_cents, status, approved_at, is_test)
    values (p_attempt, p_amount, 'APPROVED', now(), true)
    returning * into v_order;
  insert into public.result_tokens (order_id, token_hash, expires_at)
    values (v_order.id, p_token_hash, now() + interval '30 days');

  return jsonb_build_object('state', 'created', 'order_id', v_order.id);
end $$;

revoke all on function public.create_test_order(uuid, integer, text) from public, anon, authenticated;
