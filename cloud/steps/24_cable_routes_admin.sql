drop policy if exists "admin manage cable routes" on public.cable_routes;

create policy "admin manage cable routes"
on public.cable_routes
for all
to authenticated
using (lower(auth.jwt() ->> 'email') = '1373324231@qq.com')
with check (lower(auth.jwt() ->> 'email') = '1373324231@qq.com');
