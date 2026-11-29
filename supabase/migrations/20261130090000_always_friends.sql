-- Workouts are always visible to friends (the "Only you" option was removed from the app).
-- Older app versions or device copies may still send 'private'; a trigger turns it into
-- 'friends' so nothing can be hidden again. The enum and column stay so old clients keep syncing.

update public.workouts set visibility = 'friends' where visibility <> 'friends';

create or replace function private.force_friends_visibility()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.visibility := 'friends';
  return new;
end;
$$;

drop trigger if exists workouts_force_friends on public.workouts;
create trigger workouts_force_friends
  before insert or update of visibility on public.workouts
  for each row execute function private.force_friends_visibility();
