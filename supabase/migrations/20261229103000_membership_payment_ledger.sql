create table public.membership_payments (
  id uuid primary key default gen_random_uuid(),
  membership_order_id uuid not null references public.membership_orders (id) on delete cascade,
  razorpay_payment_id text not null unique,
  amount_paise integer not null check (amount_paise > 0),
  paid_at timestamptz not null default now()
);

alter table public.membership_payments enable row level security;
grant select on public.membership_payments to authenticated;
grant all on public.membership_payments to service_role;

create policy "Members can view their own payment history"
  on public.membership_payments for select to authenticated
  using (
    exists (
      select 1
      from public.membership_orders o
      where o.id = membership_order_id
        and (o.auth_user_id = (select auth.uid()) or public.is_gym_admin())
    )
  );

create or replace function public.complete_membership_payment(
  p_order_id uuid,
  p_payment_id text,
  p_amount_paise integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  order_row public.membership_orders%rowtype;
  term_row public.plan_terms%rowtype;
  user_row auth.users%rowtype;
  member_row_id uuid;
  member_expiry date;
  next_expiry date;
  display_name text;
  existing_payment_order_id uuid;
begin
  select * into order_row
  from public.membership_orders
  where id = p_order_id
  for update;
  if not found then
    raise exception 'Membership order was not found.';
  end if;

  select membership_order_id into existing_payment_order_id
  from public.membership_payments
  where razorpay_payment_id = p_payment_id;
  if found then
    if existing_payment_order_id <> order_row.id then
      raise exception 'Payment was already applied to a different membership order.';
    end if;
    return order_row.member_id;
  end if;

  if order_row.status in ('failed', 'cancelled') then
    raise exception 'This membership order is no longer payable.';
  end if;
  if p_amount_paise <> order_row.amount_paise then
    raise exception 'Payment amount does not match the membership order.';
  end if;
  if not order_row.auto_renew and order_row.status = 'paid' then
    raise exception 'This one-time membership order has already been paid.';
  end if;

  select * into term_row
  from public.plan_terms
  where id = order_row.plan_term_id
  for share;
  if not found then
    raise exception 'Membership term for this order was not found.';
  end if;

  select * into user_row
  from auth.users
  where id = order_row.auth_user_id;
  if not found
     or user_row.email is null
     or user_row.email_confirmed_at is null
     or user_row.phone_confirmed_at is null then
    raise exception 'The member account must verify email and phone before payment settlement.';
  end if;

  display_name := coalesce(
    nullif(user_row.raw_user_meta_data ->> 'full_name', ''),
    nullif(user_row.raw_user_meta_data ->> 'name', ''),
    split_part(user_row.email, '@', 1)
  );

  select id, membership_expires_at
  into member_row_id, member_expiry
  from public.members
  where auth_user_id = order_row.auth_user_id
     or (auth_user_id is null and lower(email) = lower(user_row.email))
  order by (auth_user_id = order_row.auth_user_id) desc
  limit 1
  for update;

  if member_row_id is null then
    insert into public.members (
      auth_user_id,
      name,
      email,
      plan_id,
      membership_expires_at
    )
    values (
      order_row.auth_user_id,
      display_name,
      user_row.email,
      term_row.plan_id,
      (current_date + make_interval(months => term_row.duration_months))::date
    )
    returning id, membership_expires_at into member_row_id, next_expiry;
  else
    next_expiry := (
      greatest(coalesce(member_expiry, current_date), current_date)
      + make_interval(months => term_row.duration_months)
    )::date;
    update public.members
    set auth_user_id = order_row.auth_user_id,
        name = display_name,
        plan_id = term_row.plan_id,
        membership_expires_at = next_expiry
    where id = member_row_id;
  end if;

  insert into public.member_profiles (member_id, display_name)
  values (member_row_id, display_name)
  on conflict (member_id) do update
  set display_name = excluded.display_name;

  insert into public.membership_payments (
    membership_order_id,
    razorpay_payment_id,
    amount_paise
  )
  values (order_row.id, p_payment_id, p_amount_paise);

  update public.membership_orders
  set member_id = member_row_id,
      status = 'paid',
      razorpay_payment_id = coalesce(razorpay_payment_id, p_payment_id),
      paid_at = coalesce(paid_at, now())
  where id = order_row.id;

  return member_row_id;
end;
$$;

revoke all on function public.complete_membership_payment(uuid, text, integer) from public;
revoke all on function public.complete_membership_payment(uuid, text, integer) from anon, authenticated;
grant execute on function public.complete_membership_payment(uuid, text, integer) to service_role;
