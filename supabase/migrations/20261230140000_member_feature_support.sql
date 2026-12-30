alter table public.membership_orders
  alter column auth_user_id drop not null;

alter table public.membership_orders
  drop constraint membership_orders_auth_user_id_fkey,
  add constraint membership_orders_auth_user_id_fkey
    foreign key (auth_user_id) references auth.users (id) on delete set null;

grant select on public.check_ins to authenticated;

create policy "Members can view their own check-ins"
  on public.check_ins for select to authenticated
  using (member_id = public.current_member_id());

create or replace function public.record_check_in(
  p_member_id uuid,
  p_idempotency_key text,
  p_checked_in_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_check_in_id uuid;
  v_clean_key text := nullif(trim(coalesce(p_idempotency_key, '')), '');
  v_checked_in_at timestamptz := coalesce(p_checked_in_at, clock_timestamp());
begin
  if not public.is_gym_admin() then
    raise exception 'Administrator access required.';
  end if;

  if v_checked_in_at < clock_timestamp() - interval '24 hours'
     or v_checked_in_at > clock_timestamp() + interval '1 minute' then
    raise exception 'Check-in time must be within the last 24 hours.';
  end if;

  if not exists (
    select 1
    from public.members m
    where m.id = p_member_id
      and m.membership_expires_at >= v_checked_in_at::date
  ) then
    raise exception 'Member membership was expired at the check-in time.';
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

  insert into public.check_ins (member_id, idempotency_key, checked_in_at)
  values (p_member_id, v_clean_key, v_checked_in_at)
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

create or replace function public.record_check_in(
  p_member_id uuid,
  p_idempotency_key text default null
)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select public.record_check_in(p_member_id, p_idempotency_key, clock_timestamp());
$$;

revoke all on function public.record_check_in(uuid, text, timestamptz) from public;
grant execute on function public.record_check_in(uuid, text, timestamptz) to authenticated;

create table public.community_blocks (
  blocker_member_id uuid not null references public.members (id) on delete cascade,
  blocked_member_id uuid not null references public.members (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_member_id, blocked_member_id),
  check (blocker_member_id <> blocked_member_id)
);

alter table public.community_blocks enable row level security;
grant select, insert, delete on public.community_blocks to authenticated;

create policy "Members can view their own blocks"
  on public.community_blocks for select to authenticated
  using (blocker_member_id = public.current_member_id());

create policy "Active members can block community members"
  on public.community_blocks for insert to authenticated
  with check (
    blocker_member_id = public.current_member_id()
    and public.is_active_member()
  );

create policy "Members can unblock community members"
  on public.community_blocks for delete to authenticated
  using (blocker_member_id = public.current_member_id());

create or replace function public.can_view_community_member(p_member_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_gym_admin()
    or (
      public.is_active_member()
      and not exists (
        select 1
        from public.community_blocks b
        where
          (b.blocker_member_id = public.current_member_id() and b.blocked_member_id = p_member_id)
          or (b.blocker_member_id = p_member_id and b.blocked_member_id = public.current_member_id())
      )
    );
$$;

revoke all on function public.can_view_community_member(uuid) from public;
grant execute on function public.can_view_community_member(uuid) to authenticated;

drop policy "Members and community can view profiles" on public.member_profiles;
create policy "Members and unblocked community members can view profiles"
  on public.member_profiles for select to authenticated
  using (
    member_id = public.current_member_id()
    or public.can_view_community_member(member_id)
    or exists (
      select 1
      from public.community_blocks b
      where b.blocker_member_id = public.current_member_id()
        and b.blocked_member_id = member_id
    )
  );

drop policy "Active members and admins can view community posts" on public.community_posts;
create policy "Active members and admins can view unblocked community posts"
  on public.community_posts for select to authenticated
  using (public.can_view_community_member(author_member_id));

drop policy "Active members and admins can view post likes" on public.community_post_likes;
create policy "Active members and admins can view unblocked post likes"
  on public.community_post_likes for select to authenticated
  using (
    exists (
      select 1
      from public.community_posts p
      where p.id = post_id
        and public.can_view_community_member(p.author_member_id)
    )
  );

drop policy "Active members can like posts" on public.community_post_likes;
create policy "Active members can like unblocked posts"
  on public.community_post_likes for insert to authenticated
  with check (
    member_id = public.current_member_id()
    and public.is_active_member()
    and exists (
      select 1
      from public.community_posts p
      where p.id = post_id
        and public.can_view_community_member(p.author_member_id)
    )
  );

drop policy "Active members and admins can view comments" on public.community_comments;
create policy "Active members and admins can view unblocked comments"
  on public.community_comments for select to authenticated
  using (
    exists (
      select 1
      from public.community_posts p
      where p.id = post_id
        and public.can_view_community_member(p.author_member_id)
    )
    and public.can_view_community_member(author_member_id)
  );

drop policy "Active members can comment" on public.community_comments;
create policy "Active members can comment on unblocked posts"
  on public.community_comments for insert to authenticated
  with check (
    author_member_id = public.current_member_id()
    and public.is_active_member()
    and exists (
      select 1
      from public.community_posts p
      where p.id = post_id
        and public.can_view_community_member(p.author_member_id)
    )
  );

create table public.community_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_member_id uuid not null references public.members (id) on delete cascade,
  post_id uuid references public.community_posts (id) on delete set null,
  reason text not null check (reason in ('spam', 'harassment', 'inappropriate', 'other')),
  details text not null default '' check (char_length(details) <= 500),
  status text not null default 'open'
    check (status in ('open', 'reviewed', 'actioned', 'dismissed')),
  created_at timestamptz not null default now(),
  unique (reporter_member_id, post_id)
);

alter table public.community_reports enable row level security;
grant select, insert, update, delete on public.community_reports to authenticated;

create policy "Active members can report other members' posts"
  on public.community_reports for insert to authenticated
  with check (
    reporter_member_id = public.current_member_id()
    and public.is_active_member()
    and post_id is not null
    and exists (
      select 1
      from public.community_posts p
      where p.id = post_id
        and p.author_member_id <> reporter_member_id
    )
  );

create policy "Members can view their own reports"
  on public.community_reports for select to authenticated
  using (reporter_member_id = public.current_member_id());

create policy "Gym admins manage community reports"
  on public.community_reports for all to authenticated
  using (public.is_gym_admin())
  with check (public.is_gym_admin());

create or replace function public.anonymize_member_account(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member_id uuid;
begin
  if (select auth.uid()) is not null and (select auth.uid()) <> p_user_id then
    raise exception 'You can only delete your own account.';
  end if;

  select m.id into v_member_id
  from public.members m
  where m.auth_user_id = p_user_id
  for update;

  if v_member_id is not null then
    delete from public.community_posts where author_member_id = v_member_id;
    delete from public.community_comments where author_member_id = v_member_id;
    delete from public.community_post_likes where member_id = v_member_id;
    delete from public.community_reports where reporter_member_id = v_member_id;
    delete from public.community_blocks
    where blocker_member_id = v_member_id or blocked_member_id = v_member_id;
    delete from public.member_profiles where member_id = v_member_id;

    update public.members
    set auth_user_id = null,
        name = 'Deleted member',
        email = 'deleted+' || v_member_id::text || '@example.invalid'
    where id = v_member_id;
  end if;

  update public.membership_orders
  set auth_user_id = null
  where auth_user_id = p_user_id;
end;
$$;

revoke all on function public.anonymize_member_account(uuid) from public, anon, authenticated;
grant execute on function public.anonymize_member_account(uuid) to service_role;
