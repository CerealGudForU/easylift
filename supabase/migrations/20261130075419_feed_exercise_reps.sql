-- Feed posts list each exercise with its sets, rep range, muscle and equipment
-- (name on the left, Sets and Reps boxes on the right, a muscle-group dot).
create or replace function public.get_feed(
  before_started timestamptz default null,
  before_id uuid default null,
  page_size int default 10,
  only_owner uuid default null
)
returns table (
  id uuid, owner_id uuid, username text, display_name text, avatar_url text, title text,
  started_at timestamptz, ended_at timestamptz, exercise_count int, set_count int, volume_kg numeric,
  top_exercises jsonb, like_count int, comment_count int, liked boolean, photos jsonb, comments jsonb
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    w.id, w.owner_id, p.username::text, p.display_name, p.avatar_url, w.title, w.started_at, w.ended_at,
    (select count(*) from public.workout_exercises we
      where we.workout_id = w.id and we.deleted_at is null)::int,
    (select count(*) from public.workout_sets s
      where s.workout_id = w.id and s.deleted_at is null and s.completed_at is not null)::int,
    (select coalesce(sum(coalesce(s.weight_kg, 0) * coalesce(s.reps, 0)), 0) from public.workout_sets s
      where s.workout_id = w.id and s.deleted_at is null and s.completed_at is not null and s.set_type <> 'warmup'),
    (select coalesce(jsonb_agg(jsonb_build_object(
        'name', x.name, 'sets', x.sets, 'min_reps', x.min_reps, 'max_reps', x.max_reps,
        'muscle', x.muscle, 'equipment', x.equipment
      ) order by x.position), '[]'::jsonb)
      from (
        select we.position, coalesce(e.name, 'Exercise') as name, e.primary_muscle as muscle, e.equipment,
          r.sets, r.min_reps, r.max_reps
        from public.workout_exercises we
        left join public.exercises e on e.id = we.exercise_id
        cross join lateral (
          select count(*)::int as sets, min(s.reps)::int as min_reps, max(s.reps)::int as max_reps
          from public.workout_sets s
          where s.workout_exercise_id = we.id and s.deleted_at is null and s.completed_at is not null
        ) r
        where we.workout_id = w.id and we.deleted_at is null
        order by we.position
        limit 3
      ) x),
    (select count(*) from public.likes l where l.workout_id = w.id)::int,
    (select count(*) from public.comments c where c.workout_id = w.id)::int,
    exists (select 1 from public.likes l where l.workout_id = w.id and l.user_id = (select auth.uid())),
    (select coalesce(jsonb_agg(jsonb_build_object(
        'id', ph.id, 'path', ph.path, 'width', ph.width, 'height', ph.height,
        'crop_x', ph.crop_x, 'crop_y', ph.crop_y, 'crop_w', ph.crop_w, 'crop_h', ph.crop_h
      ) order by ph.position, ph.created_at), '[]'::jsonb)
      from public.workout_photos ph where ph.workout_id = w.id),
    (select coalesce(jsonb_agg(to_jsonb(cm) order by cm.created_at desc, cm.id), '[]'::jsonb)
      from (
        select c.id, c.body, c.created_at, c.user_id, cp.username::text as username,
          (select count(*) from public.comment_likes l where l.comment_id = c.id)::int as like_count,
          exists (select 1 from public.comment_likes l where l.comment_id = c.id and l.user_id = (select auth.uid())) as liked
        from public.comments c
        join public.profiles cp on cp.id = c.user_id
        where c.workout_id = w.id
        order by c.created_at desc, c.id
        limit 10
      ) cm)
  from public.workouts w
  join public.profiles p on p.id = w.owner_id
  where w.deleted_at is null
    and w.ended_at is not null
    and w.visibility = 'friends'
    and (w.owner_id = (select auth.uid()) or private.is_friend((select auth.uid()), w.owner_id))
    and (only_owner is null or w.owner_id = only_owner)
    and (before_started is null or (w.started_at, w.id) < (before_started, before_id))
  order by w.started_at desc, w.id desc
  limit least(greatest(page_size, 1), 50);
$$;

