import { hairProductId, hairProductPath } from './src/hairRelease.js';

const storeOrigin = 'https://gift-hub.nexora3d.workers.dev';
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);

export async function serveHairPage(request, env) {
 const url = new URL(request.url);
 if (!['GET','HEAD'].includes(request.method)) return new Response('Method not allowed', {status:405, headers:{Allow:'GET, HEAD'}});
 const canonical = storeOrigin + hairProductPath;
 if (url.pathname !== hairProductPath) return Response.redirect(canonical, 301);
 try {
  const catalogUrl = new URL('/rest/v1/products', env.SUPABASE_URL);
  catalogUrl.search = new URLSearchParams({id:'eq.'+hairProductId,is_published:'eq.true',select:'title,description,cover_image_url,price_cents,currency',limit:'1'});
  const result = await fetch(catalogUrl, {headers:{apikey:env.SUPABASE_PUBLIC_KEY}});
  if (!result.ok) throw Error('Catalog unavailable');
  const [product] = await result.json();
  if (!product) return new Response('Product not found', {status:404});
  const image = new URL(product.cover_image_url, storeOrigin);
  if (image.origin !== storeOrigin || !image.pathname.startsWith('/api/preview/'+hairProductId+'/')) throw Error('Invalid product cover');
  const title = 'Lumière Twin Ponytail | Blonde 3D Hair for Roblox | Nexora';
  const desc = 'Honey-blonde twin ponytail 3D hair for Roblox creators. Includes editable Blender, FBX and PNG texture files, with personal use and resale rights.';
  const price = (product.price_cents / 100).toFixed(2);
  const currency = product.currency.toUpperCase();
  const schema = JSON.stringify({'@context':'https://schema.org','@type':'Product',name:product.title,description:product.description,image:[image.href],sku:hairProductId,brand:{'@type':'Brand',name:'Nexora'},offers:{'@type':'Offer',url:canonical,price,priceCurrency:currency,availability:'https://schema.org/InStock'}}).replace(/</g,'\\u003c');
  const shell = await env.ASSETS.fetch(new Request(new URL('/',url),{headers:{Accept:'text/html'}}));
  if (!shell.ok || !shell.headers.get('Content-Type')?.includes('text/html')) throw Error('Storefront unavailable');
  const cleanHeaders = new Headers(shell.headers);
  for (const h of ['Content-Length','ETag','Last-Modified']) cleanHeaders.delete(h);
  cleanHeaders.set('Cache-Control','public, max-age=120');
  const html = new Response(shell.body,{headers:cleanHeaders});
  if(request.method==='HEAD') return new Response(null,{headers:cleanHeaders});
  const rewriteProp = (value) => ({element(e){e.setAttribute('content',value);}});
  return new HTMLRewriter()
   .on('title',{element(e){e.setInnerContent(title);}})
   .on('meta[name="description"]',rewriteProp(desc))
   .on('meta[property="og:title"]',rewriteProp(title))
   .on('meta[property="og:description"]',rewriteProp(desc))
   .on('meta[name="twitter:title"]',rewriteProp(title))
   .on('meta[name="twitter:description"]',rewriteProp(desc))
   .on('head',{element(e){e.append('<link rel="canonical" href="'+canonical+'"><meta property="og:url" content="'+canonical+'"><meta property="og:image" content="'+escapeHtml(image.href)+'"><meta name="twitter:image" content="'+escapeHtml(image.href)+'"><script type="application/ld+json">'+schema+'</script>',{html:true});}})
   .on('#root',{element(e){e.setInnerContent('<main style="max-width:740px;margin:2rem auto;padding:1rem"><h1>'+escapeHtml(product.title)+'</h1><img src="'+escapeHtml(image.href)+'" alt="Front and rear views of honey-blonde twin ponytails with face-framing locks" width="1200" height="900" style="width:100%;height:auto"><p>'+escapeHtml(product.description)+'</p><p>'+escapeHtml(currency)+' '+price+'</p><p><a href="/#catalog">Browse the Nexora catalog</a></p></main>',{html:true});}})
   .transform(html);
 } catch {
  return new Response('Temporarily unavailable', {status:503,headers:{'Cache-Control':'no-store'}});
 }
}
