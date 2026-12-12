grant select on public.reservation_audit_log to authenticated;
create policy reservation_audit_read on public.reservation_audit_log
for select to authenticated
using (public.has_organization_permission(organization_id,'reservations.read'));
