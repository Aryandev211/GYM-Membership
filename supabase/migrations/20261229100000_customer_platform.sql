alter table public.members
  add column auth_user_id uuid unique references auth.users (id) on delete set null;

create table public.plan_terms (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans (id) on delete cascade,
  duration_months smallint not null check (duration_months in (1, 3, 6, 12)),
  price_paise integer check (price_paise is null or price_paise > 0),
  auto_renew_enabled boolean not null default true,
  is_active boolean not null default true,
  razorpay_plan_id text unique,
  created_at timestamptz not null default now(),
  unique (plan_id, duration_months)
);

insert into public.plan_terms (plan_id, duration_months)
select plans.id, terms.duration_months
from public.plans
cross join (values (1), (3), (6), (12)) as terms(duration_months)
on conflict (plan_id, duration_months) do nothing;

create table public.member_profiles (
  member_id uuid primary key references public.members (id) on delete cascade,
  username text unique,
  display_name text not null,
  bio text not null default '' check (char_length(bio) <= 280),
  avatar_path text,
  updated_at timestamptz not null default now()
);

create table public.membership_orders (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null references auth.users (id) on delete cascade,
  member_id uuid references public.members (id) on delete set null,
  plan_term_id uuid not null references public.plan_terms (id),
  amount_paise integer not null check (amount_paise > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  auto_renew boolean not null default false,
  auto_renew_status text not null default 'not_enabled'
    check (auto_renew_status in ('not_enabled', 'pending', 'active', 'cancel_at_cycle_end', 'cancelled', 'halted')),
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'failed', 'cancelled')),
  razorpay_payment_link_id text unique,
  razorpay_subscription_id text unique,
  razorpay_payment_id text unique,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create index membership_orders_auth_user_id_idx
  on public.membership_orders (auth_user_id, created_at desc);

create table public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author_member_id uuid not null references public.members (id) on delete cascade,
  media_path text not null,
  media_type text not null check (media_type in ('image', 'video')),
  caption text not null default '' check (char_length(caption) <= 1000),
  created_at timestamptz not null default now()
);

create index community_posts_created_at_idx on public.community_posts (created_at desc);

create table public.community_post_likes (
  post_id uuid not null references public.community_posts (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, member_id)
);

create table public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts (id) on delete cascade,
  author_member_id uuid not null references public.members (id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index community_comments_post_created_idx
  on public.community_comments (post_id, created_at);

create or replace function public.current_member_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id
  from public.members
  where auth_user_id = (select auth.uid())
  limit 1;
$$;

create or replace function public.is_active_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.members m
    join auth.users u on u.id = m.auth_user_id
    where m.auth_user_id = (select auth.uid())
      and m.membership_expires_at >= current_date
      and u.email_confirmed_at is not null
      and u.phone_confirmed_at is not null
  );
$$;

create or replace function public.can_access_community()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_gym_admin() or public.is_active_member();
$$;

create or replace function public.claim_member_account()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  verified_email text;
  email_confirmed_at timestamptz;
  phone_confirmed_at timestamptz;
  member_row_id uuid;
  initial_name text;
  initial_username text;
begin
  if current_user_id is null then
    raise exception 'Sign in before linking a member account.';
  end if;

  select u.email, u.email_confirmed_at, u.phone_confirmed_at,
         coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'),
         nullif(u.raw_user_meta_data ->> 'username', '')
  into verified_email, email_confirmed_at, phone_confirmed_at, initial_name, initial_username
  from auth.users u
  where u.id = current_user_id;

  if verified_email is null or email_confirmed_at is null then
    raise exception 'Verify your email address before linking your member account.';
  end if;

  if phone_confirmed_at is null then
    raise exception 'Verify your phone number before linking your member account.';
  end if;

  update public.members m
  set auth_user_id = current_user_id
  where lower(m.email) = lower(verified_email)
    and m.auth_user_id is null
  returning m.id into member_row_id;

  if member_row_id is null then
    select m.id into member_row_id
    from public.members m
    where m.auth_user_id = current_user_id
    limit 1;
  end if;

  if member_row_id is null then
    return null;
  end if;

  insert into public.member_profiles (member_id, username, display_name)
  select
    member_row_id,
    case
      when initial_username is not null and not exists (
        select 1 from public.member_profiles p where p.username = initial_username
      ) then initial_username
      else null
    end,
    coalesce(nullif(initial_name, ''), m.name)
  from public.members m
  where m.id = member_row_id
  on conflict (member_id) do nothing;

  return member_row_id;
end;
$$;

revoke all on function public.current_member_id() from public;
revoke all on function public.is_active_member() from public;
revoke all on function public.can_access_community() from public;
revoke all on function public.claim_member_account() from public;
grant execute on function public.current_member_id() to authenticated;
grant execute on function public.is_active_member() to authenticated;
grant execute on function public.can_access_community() to authenticated;
grant execute on function public.claim_member_account() to authenticated;

alter table public.plan_terms enable row level security;
alter table public.member_profiles enable row level security;
alter table public.membership_orders enable row level security;
alter table public.community_posts enable row level security;
alter table public.community_post_likes enable row level security;
alter table public.community_comments enable row level security;

grant select on public.plans to anon, authenticated;
grant select on public.plan_terms to anon, authenticated;
grant all on public.plan_terms to authenticated;
grant all on public.plan_terms to service_role;
grant all on public.members, public.member_profiles, public.membership_orders to service_role;
grant select, update on public.member_profiles to authenticated;
grant select on public.membership_orders to authenticated;
grant select, insert, update, delete on public.community_posts to authenticated;
grant select, insert, delete on public.community_post_likes to authenticated;
grant select, insert, update, delete on public.community_comments to authenticated;

create policy "Anyone can view active plans"
  on public.plans for select to anon, authenticated
  using (is_active);

create policy "Anyone can view active plan terms"
  on public.plan_terms for select to anon, authenticated
  using (is_active);

create policy "Gym admins manage plan terms"
  on public.plan_terms for all to authenticated
  using (public.is_gym_admin())
  with check (public.is_gym_admin());

create policy "Members can view their own record"
  on public.members for select to authenticated
  using (auth_user_id = (select auth.uid()));

create policy "Members and community can view profiles"
  on public.member_profiles for select to authenticated
  using (
    member_id = public.current_member_id()
    or public.can_access_community()
  );

create policy "Members can update their own profile"
  on public.member_profiles for update to authenticated
  using (member_id = public.current_member_id())
  with check (
    member_id = public.current_member_id()
    and (
      avatar_path is null
      or (storage.foldername(avatar_path))[1] = (select auth.uid())::text
    )
  );

create policy "Members can view their own orders"
  on public.membership_orders for select to authenticated
  using (auth_user_id = (select auth.uid()) or public.is_gym_admin());

create policy "Active members and admins can view community posts"
  on public.community_posts for select to authenticated
  using (public.can_access_community());

create policy "Active members can create community posts"
  on public.community_posts for insert to authenticated
  with check (
    author_member_id = public.current_member_id()
    and (storage.foldername(media_path))[1] = (select auth.uid())::text
    and public.is_active_member()
  );

create policy "Authors and admins can update community posts"
  on public.community_posts for update to authenticated
  using (author_member_id = public.current_member_id() or public.is_gym_admin())
  with check (
    (author_member_id = public.current_member_id()
      and (storage.foldername(media_path))[1] = (select auth.uid())::text)
    or public.is_gym_admin()
  );

create policy "Authors and admins can delete community posts"
  on public.community_posts for delete to authenticated
  using (author_member_id = public.current_member_id() or public.is_gym_admin());

create policy "Active members and admins can view post likes"
  on public.community_post_likes for select to authenticated
  using (public.can_access_community());

create policy "Active members can like posts"
  on public.community_post_likes for insert to authenticated
  with check (member_id = public.current_member_id() and public.is_active_member());

create policy "Members can unlike their own posts"
  on public.community_post_likes for delete to authenticated
  using (member_id = public.current_member_id());

create policy "Active members and admins can view comments"
  on public.community_comments for select to authenticated
  using (public.can_access_community());

create policy "Active members can comment"
  on public.community_comments for insert to authenticated
  with check (
    author_member_id = public.current_member_id()
    and public.is_active_member()
  );

create policy "Authors can update their comments"
  on public.community_comments for update to authenticated
  using (author_member_id = public.current_member_id() or public.is_gym_admin())
  with check (author_member_id = public.current_member_id() or public.is_gym_admin());

create policy "Authors and admins can delete comments"
  on public.community_comments for delete to authenticated
  using (author_member_id = public.current_member_id() or public.is_gym_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'member-media',
  'member-media',
  false,
  52428800,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'video/mp4', 'video/quicktime']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Active members can view member media"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'member-media'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.can_access_community()
    )
  );

create policy "Members can upload to their media folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'member-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.is_active_member()
  );

create policy "Members can update their media"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'member-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.is_active_member()
  )
  with check (
    bucket_id = 'member-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.is_active_member()
  );

create policy "Members can delete their media"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'member-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
