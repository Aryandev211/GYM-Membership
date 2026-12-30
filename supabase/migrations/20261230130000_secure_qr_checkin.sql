create table public.member_checkin_codes (
  member_id uuid primary key references public.members (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  consumed_at timestamptz
);

alter table public.member_checkin_codes enable row level security;
revoke all on table public.member_checkin_codes from public, anon, authenticated;
grant all on table public.member_checkin_codes to service_role;

create or replace function public.redeem_member_checkin_code(p_token_hash text)
returns table (
  member_id uuid,
  check_in_id uuid,
  member_name text,
  checked_in_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member_id uuid;
  v_check_in_id uuid;
  v_member_name text;
  v_checked_in_at timestamptz;
begin
  if not public.is_gym_admin() then
    raise exception 'Administrator access required.';
  end if;

  if p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Check-in code is invalid, expired, or already used.';
  end if;

  update public.member_checkin_codes as checkin_code
  set consumed_at = clock_timestamp()
  where checkin_code.token_hash = p_token_hash
    and checkin_code.consumed_at is null
    and checkin_code.expires_at > clock_timestamp()
  returning checkin_code.member_id into v_member_id;

  if v_member_id is null then
    raise exception 'Check-in code is invalid, expired, or already used.';
  end if;

  select m.name
  into v_member_name
  from public.members m
  join auth.users u on u.id = m.auth_user_id
  where m.id = v_member_id
    and m.membership_expires_at >= current_date
    and u.email_confirmed_at is not null
    and u.phone_confirmed_at is not null;

  if v_member_name is null then
    raise exception 'Member membership is expired.';
  end if;

  v_check_in_id := public.record_check_in(v_member_id, 'qr:' || p_token_hash);

  select c.checked_in_at
  into v_checked_in_at
  from public.check_ins c
  where c.id = v_check_in_id;

  return query
  select v_member_id, v_check_in_id, v_member_name, v_checked_in_at;
end;
$$;

revoke all on function public.redeem_member_checkin_code(text) from public;
grant execute on function public.redeem_member_checkin_code(text) to authenticated;
