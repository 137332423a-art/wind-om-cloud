drop policy if exists "authenticated read cable routes" on public.cable_routes;

create policy "authenticated read cable routes"
on public.cable_routes
for select
to authenticated
using (true);
