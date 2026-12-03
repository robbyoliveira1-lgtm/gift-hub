-- Public metadata, private R2 object keys. Only the server-side entitlement RPC returns a key.
create table if not exists public.product_variants (
 product_id text not null references public.products(id) on delete cascade,
 size text not null check(size in ('original','4k','fhd','mobile')),
 format text not null check(format in ('original','png','jpg')),
 object_key text not null check(length(object_key) between 1 and 1024),
 primary key(product_id,size,format),
 check ((size='original') = (format='original'))
);
alter table public.product_variants enable row level security;
revoke all on public.product_variants from anon,authenticated;
grant all on public.product_variants to service_role;
grant select(product_id,size,format) on public.product_variants to anon,authenticated;
drop policy if exists "Visible variants" on public.product_variants;
create policy "Visible variants" on public.product_variants for select to anon,authenticated using (
 exists(select 1 from public.products p where p.id=product_id)
);
create or replace function public.resolve_download(p_product text,p_size text,p_format text)
returns text language sql stable security definer set search_path='' as $$
 select v.object_key from public.product_variants v join public.products p on p.id=v.product_id
 where p.id=p_product and v.size=p_size and v.format=p_format
 and ((p.is_published and p.price_cents=0) or (auth.uid() is not null and exists(
 select 1 from public.download_entitlements e join public.orders o on o.id=e.order_id
 where e.product_id=p.id and e.user_id=auth.uid() and o.user_id=auth.uid() and o.status='paid'
 )))
$$;
revoke all on function public.resolve_download(text,text,text) from public;
grant execute on function public.resolve_download(text,text,text) to anon,authenticated;
