-- Card Stunt Studio database schema
-- Apply with the Supabase migration tooling or Dashboard SQL editor.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  zone_label text not null default 'A' check (char_length(zone_label) between 1 and 24),
  rows smallint not null default 10 check (rows between 1 and 80),
  columns smallint not null default 15 check (columns between 1 and 120),
  bpm smallint not null default 120 check (bpm between 30 and 300),
  palette jsonb not null default '[]'::jsonb check (jsonb_typeof(palette) = 'array'),
  grid_layout jsonb not null default '{"voidCells":[]}'::jsonb check (jsonb_typeof(grid_layout) = 'object'),
  settings jsonb not null default '{"maxPageJump":2,"paperSize":"a6"}'::jsonb check (jsonb_typeof(settings) = 'object'),
  last_saved_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.stunt_frames (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  position integer not null default 0 check (position >= 0),
  code_label text not null check (char_length(code_label) between 1 and 80),
  grid_state jsonb not null default '[]'::jsonb check (jsonb_typeof(grid_state) = 'array'),
  lyric_cue text not null default '' check (char_length(lyric_cue) <= 200),
  time_prompt text not null default '' check (char_length(time_prompt) <= 80),
  duration_beats numeric(6, 2) not null default 4 check (duration_beats > 0 and duration_beats <= 128),
  notes text not null default '' check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.project_access (
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('designer', 'staff')),
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

create index if not exists projects_owner_updated_idx on public.projects (owner_id, updated_at desc);
create index if not exists stunt_frames_project_position_idx on public.stunt_frames (project_id, position);
create index if not exists project_access_user_idx on public.project_access (user_id, project_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public;

drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at
before update on public.projects
for each row execute function public.set_updated_at();

drop trigger if exists stunt_frames_set_updated_at on public.stunt_frames;
create trigger stunt_frames_set_updated_at
before update on public.stunt_frames
for each row execute function public.set_updated_at();

create or replace function public.keep_project_owner_immutable()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.owner_id is distinct from old.owner_id then
    raise exception 'Project ownership cannot be reassigned through this API';
  end if;
  return new;
end;
$$;

revoke all on function public.keep_project_owner_immutable() from public;

drop trigger if exists projects_keep_owner on public.projects;
create trigger projects_keep_owner
before update on public.projects
for each row execute function public.keep_project_owner_immutable();

create or replace function private.is_project_owner(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and exists (
      select 1
      from public.projects p
      where p.id = p_project_id
        and p.owner_id = (select auth.uid())
    );
$$;

create or replace function private.can_read_project(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and (
      exists (
        select 1
        from public.projects p
        where p.id = p_project_id
          and p.owner_id = (select auth.uid())
      )
      or exists (
        select 1
        from public.project_access a
        where a.project_id = p_project_id
          and a.user_id = (select auth.uid())
      )
    );
$$;

create or replace function private.can_edit_project(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and (
      exists (
        select 1
        from public.projects p
        where p.id = p_project_id
          and p.owner_id = (select auth.uid())
      )
      or exists (
        select 1
        from public.project_access a
        where a.project_id = p_project_id
          and a.user_id = (select auth.uid())
          and a.role = 'designer'
      )
    );
$$;

revoke all on function private.is_project_owner(uuid) from public;
revoke all on function private.can_read_project(uuid) from public;
revoke all on function private.can_edit_project(uuid) from public;
grant execute on function private.is_project_owner(uuid) to authenticated;
grant execute on function private.can_read_project(uuid) to authenticated;
grant execute on function private.can_edit_project(uuid) to authenticated;

alter table public.projects enable row level security;
alter table public.stunt_frames enable row level security;
alter table public.project_access enable row level security;

drop policy if exists "projects_select_accessible" on public.projects;
create policy "projects_select_accessible"
on public.projects for select
to authenticated
using ((select private.can_read_project(id)));

drop policy if exists "projects_insert_owned" on public.projects;
create policy "projects_insert_owned"
on public.projects for insert
to authenticated
with check (
  owner_id = (select auth.uid())
  and last_saved_by = (select auth.uid())
);

drop policy if exists "projects_update_editors" on public.projects;
create policy "projects_update_editors"
on public.projects for update
to authenticated
using ((select private.can_edit_project(id)))
with check (
  (select private.can_edit_project(id))
  and last_saved_by = (select auth.uid())
);

drop policy if exists "projects_delete_owner" on public.projects;
create policy "projects_delete_owner"
on public.projects for delete
to authenticated
using ((select private.is_project_owner(id)));

drop policy if exists "frames_select_accessible" on public.stunt_frames;
create policy "frames_select_accessible"
on public.stunt_frames for select
to authenticated
using ((select private.can_read_project(project_id)));

drop policy if exists "frames_insert_editors" on public.stunt_frames;
create policy "frames_insert_editors"
on public.stunt_frames for insert
to authenticated
with check ((select private.can_edit_project(project_id)));

drop policy if exists "frames_update_editors" on public.stunt_frames;
create policy "frames_update_editors"
on public.stunt_frames for update
to authenticated
using ((select private.can_edit_project(project_id)))
with check ((select private.can_edit_project(project_id)));

drop policy if exists "frames_delete_editors" on public.stunt_frames;
create policy "frames_delete_editors"
on public.stunt_frames for delete
to authenticated
using ((select private.can_edit_project(project_id)));

drop policy if exists "access_select_owner_or_self" on public.project_access;
create policy "access_select_owner_or_self"
on public.project_access for select
to authenticated
using (
  user_id = (select auth.uid())
  or (select private.is_project_owner(project_id))
);

drop policy if exists "access_insert_owner" on public.project_access;
create policy "access_insert_owner"
on public.project_access for insert
to authenticated
with check (
  (select private.is_project_owner(project_id))
  and created_by = (select auth.uid())
);

drop policy if exists "access_update_owner" on public.project_access;
create policy "access_update_owner"
on public.project_access for update
to authenticated
using ((select private.is_project_owner(project_id)))
with check ((select private.is_project_owner(project_id)));

drop policy if exists "access_delete_owner" on public.project_access;
create policy "access_delete_owner"
on public.project_access for delete
to authenticated
using ((select private.is_project_owner(project_id)));

grant select, insert, update, delete on public.projects to authenticated;
grant select, insert, update, delete on public.stunt_frames to authenticated;
grant select, insert, update, delete on public.project_access to authenticated;

create or replace function public.save_project_state(p_project jsonb, p_frames jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_project_id uuid;
  v_frame jsonb;
  v_frames jsonb := coalesce(p_frames, '[]'::jsonb);
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required';
  end if;

  if jsonb_typeof(p_project) <> 'object' or jsonb_typeof(v_frames) <> 'array' then
    raise exception 'Invalid project payload';
  end if;

  v_project_id := coalesce(nullif(p_project ->> 'id', '')::uuid, gen_random_uuid());

  insert into public.projects (
    id,
    owner_id,
    name,
    zone_label,
    rows,
    columns,
    bpm,
    palette,
    grid_layout,
    settings,
    last_saved_by
  )
  values (
    v_project_id,
    (select auth.uid()),
    coalesce(nullif(btrim(p_project ->> 'name'), ''), 'Untitled stunt project'),
    coalesce(nullif(btrim(p_project ->> 'zone_label'), ''), 'A'),
    coalesce((p_project ->> 'rows')::smallint, 10),
    coalesce((p_project ->> 'columns')::smallint, 15),
    coalesce((p_project ->> 'bpm')::smallint, 120),
    coalesce(p_project -> 'palette', '[]'::jsonb),
    coalesce(p_project -> 'grid_layout', '{"voidCells":[]}'::jsonb),
    coalesce(p_project -> 'settings', '{"maxPageJump":2,"paperSize":"a6"}'::jsonb),
    (select auth.uid())
  )
  on conflict (id) do update
  set name = excluded.name,
      zone_label = excluded.zone_label,
      rows = excluded.rows,
      columns = excluded.columns,
      bpm = excluded.bpm,
      palette = excluded.palette,
      grid_layout = excluded.grid_layout,
      settings = excluded.settings,
      last_saved_by = (select auth.uid());

  delete from public.stunt_frames existing_frame
  where existing_frame.project_id = v_project_id
    and not exists (
      select 1
      from jsonb_array_elements(v_frames) supplied_frame
      where nullif(supplied_frame ->> 'id', '')::uuid = existing_frame.id
    );

  for v_frame in select value from jsonb_array_elements(v_frames)
  loop
    insert into public.stunt_frames (
      id,
      project_id,
      position,
      code_label,
      grid_state,
      lyric_cue,
      time_prompt,
      duration_beats,
      notes
    )
    values (
      coalesce(nullif(v_frame ->> 'id', '')::uuid, gen_random_uuid()),
      v_project_id,
      coalesce((v_frame ->> 'position')::integer, 0),
      coalesce(nullif(btrim(v_frame ->> 'code_label'), ''), 'Code'),
      coalesce(v_frame -> 'grid_state', '[]'::jsonb),
      coalesce(v_frame ->> 'lyric_cue', ''),
      coalesce(v_frame ->> 'time_prompt', ''),
      coalesce((v_frame ->> 'duration_beats')::numeric, 4),
      coalesce(v_frame ->> 'notes', '')
    )
    on conflict (id) do update
    set project_id = excluded.project_id,
        position = excluded.position,
        code_label = excluded.code_label,
        grid_state = excluded.grid_state,
        lyric_cue = excluded.lyric_cue,
        time_prompt = excluded.time_prompt,
        duration_beats = excluded.duration_beats,
        notes = excluded.notes;
  end loop;

  return v_project_id;
end;
$$;

revoke all on function public.save_project_state(jsonb, jsonb) from public;
grant execute on function public.save_project_state(jsonb, jsonb) to authenticated;

comment on table public.projects is 'Card stunt projects with JSONB palette, aisle layout, and project settings.';
comment on table public.stunt_frames is 'Ordered stunt frames; grid_state is a row-major JSONB array of palette IDs.';
comment on table public.project_access is 'Per-project designer and forced-blind staff access.';
comment on function public.save_project_state(jsonb, jsonb) is 'Atomically saves project metadata and its complete ordered frame sequence.';
