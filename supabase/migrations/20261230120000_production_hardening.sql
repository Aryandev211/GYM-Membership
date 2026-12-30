-- Production hardening migration:
-- Covers RBAC roles, parameterized search & pagination, idempotency keys,
-- distributed rate limiting, background job queue, and shared circuit-breaker state.

-- 1. User Roles (RBAC)
alter table public.gym_admins
  add column if not exists role text not null default 'admin'
  check (role in ('owner', 'admin', 'staff'));

revoke truncate, references, trigger on public.plan_terms from anon, authenticated;

create or replace function public.is_gym_manager()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.gym_admins
    where user_id = (select auth.uid())
      and role in ('owner', 'admin')
  );
$$;

create or replace function public.current_app_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select role from public.gym_admins where user_id = (select auth.uid()) limit 1),
    case
      when public.is_active_member() then 'member'
      when (select auth.uid()) is not null then 'authenticated'
      else 'anon'
    end
  );
$$;

revoke all on function public.is_gym_manager() from public;
revoke all on function public.current_app_role() from public;
grant execute on function public.is_gym_manager() to authenticated;
grant execute on function public.current_app_role() to anon, authenticated;

-- 2. Parameterized Search, Pagination, and Summary Counts (SQL-injection safe)
create index if not exists members_name_lower_idx
  on public.members (lower(name), id);

create or replace function public.get_member_summary_counts()
returns table (
  total_count bigint,
  active_count bigint,
  due_soon_count bigint,
  expired_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_gym_admin() then
    raise exception 'Administrator access required.';
  end if;

  return query
  select
    count(*)::bigint as total_count,
    count(*) filter (where m.membership_expires_at > current_date + 7)::bigint as active_count,
    count(*) filter (where m.membership_expires_at >= current_date and m.membership_expires_at <= current_date + 7)::bigint as due_soon_count,
    count(*) filter (where m.membership_expires_at < current_date)::bigint as expired_count
  from public.members m;
end;
$$;

create or replace function public.search_members_page(
  p_search text default '',
  p_status text default 'All',
  p_limit integer default 15,
  p_offset integer default 0
)
returns table (
  id uuid,
  name text,
  email text,
  plan_id uuid,
  plan_name text,
  membership_expires_at date,
  color text,
  last_checked_in_at timestamptz,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 15), 1), 100);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  v_clean text := trim(coalesce(p_search, ''));
  v_escaped text := replace(replace(replace(v_clean, '\', '\\'), '%', '\%'), '_', '\_');
  v_pattern text := '%' || lower(v_escaped) || '%';
  v_status text := coalesce(nullif(trim(p_status), ''), 'All');
begin
  if not public.is_gym_admin() then
    raise exception 'Administrator access required.';
  end if;

  if v_status not in ('All', 'Active', 'Due soon', 'Expired', 'Eligible') then
    raise exception 'Invalid member status filter.';
  end if;

  return query
  select
    m.id,
    m.name,
    m.email,
    m.plan_id,
    coalesce(p.name, 'Unknown plan') as plan_name,
    m.membership_expires_at,
    m.color,
    l.checked_in_at as last_checked_in_at,
    count(*) over ()::bigint as total_count
  from public.members m
  left join public.plans p on p.id = m.plan_id
  left join public.member_last_check_ins l on l.member_id = m.id
  where (
    v_status = 'All'
    or (v_status = 'Active' and m.membership_expires_at > current_date + 7)
    or (v_status = 'Due soon' and m.membership_expires_at >= current_date and m.membership_expires_at <= current_date + 7)
    or (v_status = 'Expired' and m.membership_expires_at < current_date)
    or (v_status = 'Eligible' and m.membership_expires_at >= current_date)
  )
  and (
    v_clean = ''
    or lower(m.name) like v_pattern escape '\'
    or lower(m.email) like v_pattern escape '\'
    or lower(coalesce(p.name, '')) like v_pattern escape '\'
  )
  order by lower(m.name) asc, m.id asc
  limit v_limit
  offset v_offset;
end;
$$;

revoke all on function public.get_member_summary_counts() from public;
revoke all on function public.search_members_page(text, text, integer, integer) from public;
grant execute on function public.get_member_summary_counts() to authenticated;
grant execute on function public.search_members_page(text, text, integer, integer) to authenticated;

-- 3. Idempotency Keys (checkout & check-ins)
alter table public.membership_orders
  add column if not exists idempotency_key text,
  add column if not exists checkout_url text;

create unique index if not exists membership_orders_user_idempotency_key
  on public.membership_orders (auth_user_id, idempotency_key)
  where idempotency_key is not null;

alter table public.check_ins
  add column if not exists idempotency_key text;

create unique index if not exists check_ins_member_idempotency_key
  on public.check_ins (member_id, idempotency_key)
  where idempotency_key is not null;

create or replace function public.record_check_in(
  p_member_id uuid,
  p_idempotency_key text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_check_in_id uuid;
  v_clean_key text := nullif(trim(coalesce(p_idempotency_key, '')), '');
begin
  if not public.is_gym_admin() then
    raise exception 'Administrator access required.';
  end if;

  if v_clean_key is not null then
    select c.id into v_check_in_id
    from public.check_ins c
    where c.member_id = p_member_id
      and c.idempotency_key = v_clean_key
    limit 1;

    if v_check_in_id is not null then
      return v_check_in_id;
    end if;
  end if;

  insert into public.check_ins (member_id, idempotency_key)
  values (p_member_id, v_clean_key)
  on conflict (member_id, idempotency_key) where idempotency_key is not null
  do nothing
  returning id into v_check_in_id;

  if v_check_in_id is null and v_clean_key is not null then
    select c.id into v_check_in_id
    from public.check_ins c
    where c.member_id = p_member_id
      and c.idempotency_key = v_clean_key
    limit 1;
  end if;

  return v_check_in_id;
end;
$$;

revoke all on function public.record_check_in(uuid, text) from public;
grant execute on function public.record_check_in(uuid, text) to authenticated;

-- 4. Distributed Rate Limiting (DB-backed fallback & DB trigger guard)
create table if not exists public.api_rate_limits (
  bucket text not null,
  subject_key text not null,
  window_started_at timestamptz not null default clock_timestamp(),
  hit_count integer not null default 1,
  primary key (bucket, subject_key)
);

alter table public.api_rate_limits enable row level security;
grant all on public.api_rate_limits to service_role;

create or replace function public.check_rate_limit(
  p_bucket text,
  p_subject_key text,
  p_max_hits integer,
  p_window_seconds integer
)
returns table (
  allowed boolean,
  remaining integer,
  retry_after_seconds integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_row public.api_rate_limits%rowtype;
  v_elapsed integer;
begin
  if p_max_hits <= 0 or p_window_seconds <= 0 then
    raise exception 'Rate limit configuration must be positive.';
  end if;

  insert into public.api_rate_limits (bucket, subject_key, window_started_at, hit_count)
  values (p_bucket, p_subject_key, v_now, 1)
  on conflict (bucket, subject_key) do update
    set hit_count = case
          when public.api_rate_limits.window_started_at + make_interval(secs => p_window_seconds) <= v_now
            then 1
          else public.api_rate_limits.hit_count + 1
        end,
        window_started_at = case
          when public.api_rate_limits.window_started_at + make_interval(secs => p_window_seconds) <= v_now
            then v_now
          else public.api_rate_limits.window_started_at
        end
  returning * into v_row;

  v_elapsed := greatest(0, floor(extract(epoch from (v_now - v_row.window_started_at)))::integer);

  if v_row.hit_count > p_max_hits then
    return query select
      false,
      0,
      greatest(1, p_window_seconds - v_elapsed);
  else
    return query select
      true,
      greatest(0, p_max_hits - v_row.hit_count),
      0;
  end if;
end;
$$;

revoke all on function public.check_rate_limit(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, text, integer, integer) to service_role;

create or replace function public.enforce_community_write_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_allowed boolean;
  v_retry integer;
  v_bucket text;
  v_max integer;
  v_window integer;
begin
  if tg_table_name = 'community_posts' then
    v_bucket := 'community_posts';
    v_max := 10;
    v_window := 3600;
  elsif tg_table_name = 'community_comments' then
    v_bucket := 'community_comments';
    v_max := 30;
    v_window := 600;
  else
    return new;
  end if;

  select r.allowed, r.retry_after_seconds
  into v_allowed, v_retry
  from public.check_rate_limit(v_bucket, new.author_member_id::text, v_max, v_window) r;

  if not coalesce(v_allowed, true) then
    raise exception 'Rate limit exceeded. Try again in % seconds.', coalesce(v_retry, 60)
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

drop trigger if exists community_posts_rate_limit_trg on public.community_posts;
create trigger community_posts_rate_limit_trg
  before insert on public.community_posts
  for each row execute function public.enforce_community_write_rate_limit();

drop trigger if exists community_comments_rate_limit_trg on public.community_comments;
create trigger community_comments_rate_limit_trg
  before insert on public.community_comments
  for each row execute function public.enforce_community_write_rate_limit();

-- 5. Durable Background Job Queue
create table if not exists public.background_jobs (
  id uuid primary key default gen_random_uuid(),
  job_type text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'completed', 'failed', 'dead')),
  attempts integer not null default 0,
  max_attempts integer not null default 5,
  run_after timestamptz not null default now(),
  locked_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists background_jobs_ready_idx
  on public.background_jobs (status, run_after, created_at)
  where status in ('pending', 'failed');

alter table public.background_jobs enable row level security;
grant all on public.background_jobs to service_role;
grant select on public.background_jobs to authenticated;

drop policy if exists "Gym admins can view background jobs" on public.background_jobs;
create policy "Gym admins can view background jobs"
  on public.background_jobs for select to authenticated
  using (public.is_gym_admin());

create or replace function public.enqueue_background_job(
  p_job_type text,
  p_payload jsonb default '{}'::jsonb,
  p_run_after timestamptz default now()
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job_id uuid;
begin
  insert into public.background_jobs (job_type, payload, run_after)
  values (p_job_type, coalesce(p_payload, '{}'::jsonb), coalesce(p_run_after, now()))
  returning id into v_job_id;
  return v_job_id;
end;
$$;

create or replace function public.enqueue_storage_cleanup(
  p_bucket text,
  p_path text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid text := (select auth.uid())::text;
begin
  if v_uid is null then
    raise exception 'Sign in before queueing media cleanup.';
  end if;
  if p_bucket <> 'member-media' then
    raise exception 'Unsupported media bucket.';
  end if;
  if (storage.foldername(p_path))[1] <> v_uid and not public.is_gym_admin() then
    raise exception 'Not authorized to clean up this media path.';
  end if;

  return public.enqueue_background_job(
    'delete_storage_object',
    jsonb_build_object('bucket', p_bucket, 'path', p_path)
  );
end;
$$;

create or replace function public.claim_background_jobs(
  p_limit integer default 10
)
returns setof public.background_jobs
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 10), 1), 50);
begin
  return query
  with picked as (
    select j.id
    from public.background_jobs j
    where (
      j.status in ('pending', 'failed')
      and j.run_after <= now()
    ) or (
      j.status = 'processing'
      and j.locked_at < now() - interval '5 minutes'
    )
    order by j.run_after asc, j.created_at asc
    limit v_limit
    for update skip locked
  )
  update public.background_jobs b
  set status = 'processing',
      attempts = b.attempts + 1,
      locked_at = now()
  from picked
  where b.id = picked.id
  returning b.*;
end;
$$;

create or replace function public.complete_background_job(p_job_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.background_jobs
  set status = 'completed',
      completed_at = now(),
      last_error = null
  where id = p_job_id;
end;
$$;

create or replace function public.fail_background_job(
  p_job_id uuid,
  p_error text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempts integer;
  v_max integer;
  v_backoff_seconds integer;
begin
  select attempts, max_attempts into v_attempts, v_max
  from public.background_jobs
  where id = p_job_id;

  if not found then
    return;
  end if;

  if v_attempts >= v_max then
    update public.background_jobs
    set status = 'dead',
        last_error = left(coalesce(p_error, 'Job failed.'), 1000)
    where id = p_job_id;
  else
    v_backoff_seconds := least(3600, (power(2, v_attempts) * 15)::integer);
    update public.background_jobs
    set status = 'failed',
        run_after = now() + make_interval(secs => v_backoff_seconds),
        last_error = left(coalesce(p_error, 'Job failed.'), 1000)
    where id = p_job_id;
  end if;
end;
$$;

revoke all on function public.enqueue_background_job(text, jsonb, timestamptz) from public, anon, authenticated;
revoke all on function public.enqueue_storage_cleanup(text, text) from public;
revoke all on function public.claim_background_jobs(integer) from public, anon, authenticated;
revoke all on function public.complete_background_job(uuid) from public, anon, authenticated;
revoke all on function public.fail_background_job(uuid, text) from public, anon, authenticated;

grant execute on function public.enqueue_background_job(text, jsonb, timestamptz) to service_role;
grant execute on function public.enqueue_storage_cleanup(text, text) to authenticated;
grant execute on function public.claim_background_jobs(integer) to service_role;
grant execute on function public.complete_background_job(uuid) to service_role;
grant execute on function public.fail_background_job(uuid, text) to service_role;

create or replace function public.enqueue_payment_receipt_job()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.enqueue_background_job(
    'membership_payment_receipt',
    jsonb_build_object(
      'membership_order_id', new.membership_order_id,
      'razorpay_payment_id', new.razorpay_payment_id,
      'amount_paise', new.amount_paise,
      'paid_at', new.paid_at
    )
  );
  return new;
end;
$$;

drop trigger if exists membership_payments_enqueue_receipt_trg on public.membership_payments;
create trigger membership_payments_enqueue_receipt_trg
  after insert on public.membership_payments
  for each row execute function public.enqueue_payment_receipt_job();

-- 6. Shared Server Circuit Breaker State
create table if not exists public.service_circuit_breakers (
  service_name text primary key,
  state text not null default 'CLOSED'
    check (state in ('CLOSED', 'OPEN', 'HALF_OPEN')),
  failure_count integer not null default 0,
  opened_until timestamptz,
  last_error text,
  updated_at timestamptz not null default now()
);

alter table public.service_circuit_breakers enable row level security;
grant all on public.service_circuit_breakers to service_role;

create or replace function public.get_circuit_breaker_state(p_service_name text)
returns table (
  state text,
  failure_count integer,
  opened_until timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.service_circuit_breakers%rowtype;
begin
  insert into public.service_circuit_breakers (service_name)
  values (p_service_name)
  on conflict (service_name) do nothing;

  select * into v_row
  from public.service_circuit_breakers
  where service_name = p_service_name;

  if v_row.state = 'OPEN' and v_row.opened_until is not null and v_row.opened_until <= clock_timestamp() then
    update public.service_circuit_breakers
    set state = 'HALF_OPEN',
        updated_at = clock_timestamp()
    where service_name = p_service_name
    returning * into v_row;
  end if;

  return query select v_row.state, v_row.failure_count, v_row.opened_until;
end;
$$;

create or replace function public.record_circuit_breaker_outcome(
  p_service_name text,
  p_success boolean,
  p_error text default null,
  p_failure_threshold integer default 5,
  p_cooldown_seconds integer default 30
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_row public.service_circuit_breakers%rowtype;
  v_next_failures integer;
  v_next_state text;
  v_opened_until timestamptz;
begin
  insert into public.service_circuit_breakers (service_name)
  values (p_service_name)
  on conflict (service_name) do nothing;

  select * into v_row
  from public.service_circuit_breakers
  where service_name = p_service_name
  for update;

  if p_success then
    v_next_state := 'CLOSED';
    v_next_failures := 0;
    v_opened_until := null;
  else
    v_next_failures := v_row.failure_count + 1;
    if v_row.state = 'HALF_OPEN' or v_next_failures >= greatest(1, p_failure_threshold) then
      v_next_state := 'OPEN';
      v_opened_until := v_now + make_interval(secs => greatest(5, p_cooldown_seconds));
    else
      v_next_state := 'CLOSED';
      v_opened_until := null;
    end if;
  end if;

  update public.service_circuit_breakers
  set state = v_next_state,
      failure_count = v_next_failures,
      opened_until = v_opened_until,
      last_error = case when p_success then null else left(coalesce(p_error, 'Upstream failure'), 500) end,
      updated_at = v_now
  where service_name = p_service_name;

  return v_next_state;
end;
$$;

revoke all on function public.get_circuit_breaker_state(text) from public, anon, authenticated;
revoke all on function public.record_circuit_breaker_outcome(text, boolean, text, integer, integer) from public, anon, authenticated;
grant execute on function public.get_circuit_breaker_state(text) to service_role;
grant execute on function public.record_circuit_breaker_outcome(text, boolean, text, integer, integer) to service_role;
