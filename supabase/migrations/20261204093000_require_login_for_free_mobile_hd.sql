CREATE OR REPLACE FUNCTION public.resolve_download(p_product text, p_size text, p_format text)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select v.object_key from public.product_variants v join public.products p on p.id = v.product_id
 where p.id = p_product and v.size = p_size and v.format = p_format
 and (
   (p.is_published and p.price_cents = 0 and
     (p.category <> 'mobile-wallpaper' or (auth.uid() is not null and coalesce(auth.jwt()->>'is_anonymous', 'false') <> 'true')) and
     (p.category <> 'ai' or (v.size = 'hd' and v.format = 'jpg')))
   or (
     auth.uid() is not null and exists (
       select 1 from public.download_entitlements e join public.orders o on o.id = e.order_id
       where e.product_id = p.id and e.user_id = auth.uid() and o.user_id = auth.uid() and o.status = 'paid'
     )
   )
 )
$function$;
