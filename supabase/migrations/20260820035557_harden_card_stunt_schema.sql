-- Hardening reported by Supabase database advisors.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

create index if not exists project_access_created_by_idx
  on public.project_access (created_by);

create index if not exists projects_last_saved_by_idx
  on public.projects (last_saved_by);
