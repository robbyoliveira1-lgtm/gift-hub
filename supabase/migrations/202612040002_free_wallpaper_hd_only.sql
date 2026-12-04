-- Stage 2: apply after current free products have HD JPGs and the Worker serves them.
-- Paid entitlements and non-wallpaper free products retain their existing access.
create or replace function public.resolve_download(p_product text, p_size text, p_format text)
returns text language sql stable security definer set search_path = '' as $$
 select v.object_key from public.product_variants v join public.products p on p.id = v.product_id
 where p.id = p_product and v.size = p_size and v.format = p_format
 and (
   (p.is_published and p.price_cents = 0 and
     (p.category <> 'ai' or (v.size = 'hd' and v.format = 'jpg')))
   or (
     auth.uid() is not null and exists (
       select 1 from public.download_entitlements e join public.orders o on o.id = e.order_id
       where e.product_id = p.id and e.user_id = auth.uid() and o.user_id = auth.uid() and o.status = 'paid'
     )
   )
 )
$$;

create or replace function public.admin_publish_wallpaper(p_id text, p_cover text)
returns void language plpgsql security definer set search_path = '' as $$
begin
 if not public.is_store_admin() then raise exception 'Forbidden' using errcode = '42501'; end if;
 if p_cover is null or p_cover not like '/api/preview/' || p_id || '/%'
   or not exists (select 1 from public.product_variants where product_id = p_id and size = 'hd' and format = 'jpg')
   or not exists (select 1 from public.product_variants where product_id = p_id and size = 'original' and format = 'original')
 then raise exception 'Missing HD JPG, original, or preview'; end if;
 update public.products set cover_image_url = p_cover, is_published = true, updated_at = now()
 where id = p_id and category = 'ai' and price_cents = 0;
 if not found then raise exception 'Paid products require checkout configuration before publication'; end if;
end
$$;
