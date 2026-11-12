create policy "authenticated manage defect photos"
on storage.objects
for all
to authenticated
using (bucket_id = 'defect-photos')
with check (bucket_id = 'defect-photos');
