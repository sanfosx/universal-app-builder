-- Explicitly remove the default Supabase anon EXECUTE grants.
-- Authenticated callers retain only the RPCs intended for signed-in workflows.
revoke execute on function public.create_organization(text, text) from anon;
revoke execute on function public.is_organization_member(uuid) from anon;
revoke execute on function public.has_organization_permission(uuid, text) from anon;
revoke execute on function public.set_organization_role_permission(uuid, text, text, boolean) from anon;

-- Trigger-only function: it must never be callable through the Data API.
revoke all on function public.handle_new_user() from public;
revoke all on function public.handle_new_user() from anon, authenticated;
