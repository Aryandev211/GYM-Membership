create or replace view public.member_last_check_ins
with (security_invoker = true)
as
select distinct on (member_id)
  member_id,
  checked_in_at
from public.check_ins
order by member_id, checked_in_at desc;

create or replace view public.member_plan_counts
with (security_invoker = true)
as
select
  plan_id,
  count(*) as member_count
from public.members
group by plan_id;

grant select on public.member_last_check_ins, public.member_plan_counts to authenticated;
