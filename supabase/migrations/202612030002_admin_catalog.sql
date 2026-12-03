-- Nexora: administrator-only catalog management and private metadata.
-- Apply after the core migration. Assign admins manually using the SQL editor.
create or replace function public.is_store_admin()
returns boolean language sql stable security definer set search_path = ''
as $$ select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin') $$;
revoke all on function public.is_store_admin() from public;
grant execute on function public.is_store_admin() to authenticated;

-- Restrict direct updates to profile display names; roles cannot be self-assigned.
revoke update on public.profiles from anon, authenticated;
grant update(display_name) on public.profiles to authenticated;

drop policy if exists "Administrators manage catalog" on public.products;
create policy "Administrators manage catalog" on public.products
for all to authenticated using (public.is_store_admin()) with check (public.is_store_admin());

-- Hide private storage paths from direct browser reads. Admins use RPC below.
revoke select on public.products from anon, authenticated;
grant select(id,slug,title,description,category,price_cents,currency,cover_image_url,stripe_price_id,is_published,created_at,updated_at) on public.products to anon, authenticated;

create or replace function public.admin_save_product(p_id text,p_title text,p_description text,p_category text,p_price_cents integer,p_cover text,p_file_path text,p_publish boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
 if not public.is_store_admin() then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_id is null or p_id !~ '^[a-z0-9-]{2,80}$' or p_title is null or length(trim(p_title))=0 or p_price_cents is null or p_price_cents<=0 or p_category is null or p_category not in ('ai','3d','roblox','bundles') then raise exception 'Invalid product'; end if;
 if p_publish is true and (p_file_path is null or trim(p_file_path)='') then raise exception 'A private file path is required'; end if;
 insert into public.products(id,slug,title,description,category,price_cents,currency,cover_image_url,private_file_path,is_published)
 values(p_id,p_id,p_title,coalesce(p_description,''),p_category,p_price_cents,'usd',nullif(p_cover,''),nullif(p_file_path,''),coalesce(p_publish,false))
 on conflict(id) do update set title=excluded.title,description=excluded.description,category=excluded.category,price_cents=excluded.price_cents,cover_image_url=excluded.cover_image_url,private_file_path=excluded.private_file_path,is_published=excluded.is_published,updated_at=now();
end $$;
revoke all on function public.admin_save_product(text,text,text,text,integer,text,text,boolean) from public;
grant execute on function public.admin_save_product(text,text,text,text,integer,text,text,boolean) to authenticated;
