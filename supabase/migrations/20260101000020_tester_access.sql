-- Tester access (RF-01): the tester mark of an attempt, the check records and their purge.

-- Tester mark of an attempt: decided once, at creation.
alter table public.purchase_attempts
  add column is_test boolean not null default false;

create function public.forbid_is_test_change() returns trigger
language plpgsql as $$
begin
  if new.is_test is distinct from old.is_test then
    raise exception 'purchase_attempts.is_test cannot change after the attempt is created';
  end if;
  return new;
end $$;

create trigger purchase_attempts_is_test_immutable
  before update of is_test on public.purchase_attempts
  for each row execute function public.forbid_is_test_change();

revoke all on function public.forbid_is_test_change() from public, anon, authenticated;

-- One row per check of the test parameter. No secret, no e-mail, no personal data.
create table public.tester_access_checks (
  id uuid primary key default gen_random_uuid(),
  checked_at timestamptz not null default now(),
  result text not null check (result in
    ('accepted', 'wrong_secret', 'email_not_allowed', 'not_configured', 'limited')),
  -- set null, not cascade: the record outlives the attempt (72 h for tests, 7 days for unpaid).
  attempt_id uuid references public.purchase_attempts(id) on delete set null
);
create index tester_access_checks_checked_at_idx on public.tester_access_checks (checked_at);
create index tester_access_checks_attempt_idx
  on public.tester_access_checks (attempt_id) where attempt_id is not null;
alter table public.tester_access_checks enable row level security;

-- Replace the 8-argument function by the 10-argument one. Called without the two new arguments
-- it behaves as before.
drop function public.create_purchase_attempt(text, text, text, text, text, text, text, text);

create function public.create_purchase_attempt(
  p_name text,
  p_email text,
  p_whatsapp text,
  p_preference text,
  p_ip_hash text,
  p_idempotency_key text,
  p_consent_version text,
  p_consent_text text,
  p_is_test boolean default false,
  p_check_result text default null
) returns uuid
language plpgsql as $$
declare
  v_customer uuid;
  v_attempt uuid;
begin
  -- A test attempt always carries its accepted record.
  if p_is_test and p_check_result is distinct from 'accepted' then
    raise exception 'a test attempt needs an accepted check result';
  end if;

  insert into public.customers (name, email, whatsapp)
    values (p_name, p_email, p_whatsapp)
    returning id into v_customer;

  insert into public.purchase_attempts (customer_id, delivery_preference, ip_hash, idempotency_key, is_test)
    values (v_customer, p_preference, p_ip_hash, p_idempotency_key, p_is_test)
    returning id into v_attempt;

  insert into public.consent_records (attempt_id, customer_id, consent_text_version, consent_text)
    values (v_attempt, v_customer, p_consent_version, p_consent_text);

  if p_check_result is not null then
    insert into public.tester_access_checks (result, attempt_id)
      values (p_check_result, v_attempt);
  end if;

  return v_attempt;
end $$;

revoke all on function public.create_purchase_attempt(
  text, text, text, text, text, text, text, text, boolean, text
) from public, anon, authenticated;

-- Deletes up to p_limit check records older than 30 days (oldest first). Returns how many went.
create function public.purge_tester_checks(p_limit integer) returns integer
language plpgsql as $$
declare
  v_count integer;
begin
  with doomed as (
    select id from public.tester_access_checks
     where checked_at < now() - interval '30 days'
     order by checked_at
     limit p_limit
     for update skip locked
  )
  delete from public.tester_access_checks t using doomed d where t.id = d.id;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

revoke all on function public.purge_tester_checks(integer) from public, anon, authenticated;
