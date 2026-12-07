drop policy if exists "authenticated insert cable routes" on public.cable_routes;
drop policy if exists "authenticated update cable routes" on public.cable_routes;

create policy "authenticated insert cable routes"
on public.cable_routes
for insert
to authenticated
with check (true);

create policy "authenticated update cable routes"
on public.cable_routes
for update
to authenticated
using (true)
with check (true);
