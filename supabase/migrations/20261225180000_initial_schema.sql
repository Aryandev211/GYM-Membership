create extension if not exists pgcrypto;

create table public.gym_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text not null default '',
  price_cents integer not null check (price_cents >= 0),
  billing_period text not null default 'month',
  features text[] not null default '{}',
  featured boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  email text not null check (length(trim(email)) > 0),
  plan_id uuid not null references public.plans (id),
  membership_expires_at date not null,
  color text not null default '#7557d9',
  created_at timestamptz not null default now()
);

create unique index members_email_lower_key on public.members (lower(email));
create index members_plan_id_idx on public.members (plan_id);

create table public.check_ins (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  checked_in_at timestamptz not null default now()
);

create index check_ins_member_date_idx on public.check_ins (member_id, checked_in_at desc);
create index check_ins_date_idx on public.check_ins (checked_in_at desc);

create or replace function public.is_gym_admin()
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
  );
$$;

alter table public.gym_admins enable row level security;
alter table public.plans enable row level security;
alter table public.members enable row level security;
alter table public.check_ins enable row level security;

grant select, insert, update, delete on public.plans, public.members, public.check_ins to authenticated;

create policy "Gym admins manage plans"
  on public.plans for all to authenticated
  using (public.is_gym_admin())
  with check (public.is_gym_admin());

create policy "Gym admins manage members"
  on public.members for all to authenticated
  using (public.is_gym_admin())
  with check (public.is_gym_admin());

create policy "Gym admins manage check-ins"
  on public.check_ins for all to authenticated
  using (public.is_gym_admin())
  with check (public.is_gym_admin());

grant execute on function public.is_gym_admin() to authenticated;

insert into public.plans (name, description, price_cents, billing_period, features, featured, sort_order)
values
  ('Starter', 'A solid start to your routine.', 2900, 'month', array['Gym floor access', 'Locker room', '2 guest passes / month'], false, 1),
  ('Performance', 'For the ones who show up.', 4900, 'month', array['Everything in Starter', 'Unlimited classes', '1 personal training session'], true, 2),
  ('All access', 'Your training, no limits.', 7900, 'month', array['Everything in Performance', 'Recovery lounge', 'Bring a guest anytime'], false, 3);
