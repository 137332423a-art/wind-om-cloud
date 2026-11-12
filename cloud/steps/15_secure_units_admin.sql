create policy "admin manage units"
on public.units
for all
to authenticated
using (lower(auth.jwt() ->> 'email') = '1373324231@qq.com')
with check (lower(auth.jwt() ->> 'email') = '1373324231@qq.com');
