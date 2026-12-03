create or replace function public.admin_register_variant(p_product text,p_size text,p_format text,p_key text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_store_admin() then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_key not like 'private/' || p_product || '/%' then raise exception 'Invalid key'; end if;
 insert into public.product_variants(product_id,size,format,object_key) values(p_product,p_size,p_format,p_key)
 on conflict(product_id,size,format) do update set object_key=excluded.object_key;
end $$;
revoke all on function public.admin_register_variant(text,text,text,text) from public;
grant execute on function public.admin_register_variant(text,text,text,text) to authenticated;
create or replace function public.admin_save_wallpaper(p_id text,p_title text,p_description text,p_price integer)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_store_admin() then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_id is null or p_id !~ '^[a-z0-9-]{2,80}$' or p_title is null or length(trim(p_title)) not between 1 and 200 or p_price is null or p_price<0 then raise exception 'Invalid product'; end if;
 insert into public.products(id,slug,title,description,category,price_cents,currency,is_published)
 values(p_id,p_id,p_title,coalesce(p_description,''),'ai',p_price,'usd',false)
 on conflict(id) do update set title=excluded.title,description=excluded.description,price_cents=excluded.price_cents,is_published=false,updated_at=now()
 where public.products.category='ai';
end $$;
revoke all on function public.admin_save_wallpaper(text,text,text,integer) from public;
grant execute on function public.admin_save_wallpaper(text,text,text,integer) to authenticated;
create or replace function public.admin_publish_wallpaper(p_id text,p_cover text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_store_admin() then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_cover not like '/api/preview/' || p_id || '/%' or not exists(select 1 from public.product_variants where product_id=p_id and size='original' and format='original') then raise exception 'Missing original or preview'; end if;
 update public.products set cover_image_url=p_cover,is_published=true,updated_at=now() where id=p_id and category='ai' and price_cents=0;
 if not found then raise exception 'Paid products require checkout configuration before publication'; end if;
end $$;
revoke all on function public.admin_publish_wallpaper(text,text) from public;
grant execute on function public.admin_publish_wallpaper(text,text) to authenticated;
