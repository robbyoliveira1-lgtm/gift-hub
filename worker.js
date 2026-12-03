// Nexora: stream authorized downloads from private R2, never expose its URL.
const sizes = new Set(['original','4k','fhd','mobile']);
const formats = new Set(['original','png','jpg']);
const fail = (status,message) => Response.json({error:message},{status,headers:{'Cache-Control':'no-store'}});
export default {
 async fetch(request,env) {
  const url=new URL(request.url);
  if(url.pathname!=='/api/download'){
   if(url.pathname.startsWith('/api/'))return fail(404,'Not found');
   return env.ASSETS.fetch(request);
  }
  if(request.method!=='POST')return fail(405,'Method not allowed');
  if(request.headers.get('Origin') && request.headers.get('Origin')!==url.origin)return fail(403,'Forbidden');
  try {
   if(!env.PRODUCTS||!env.SUPABASE_URL||!env.SUPABASE_PUBLIC_KEY)return fail(503,'Downloads not configured');
   const {productId,size,format}=await request.json();
   if(typeof productId!=='string'||!/^[a-z0-9-]{2,80}$/.test(productId)||!sizes.has(size)||!formats.has(format)||(size==='original')!==(format==='original'))return fail(400,'Invalid selection');
   const authorization=request.headers.get('Authorization');
   const headers={'apikey':env.SUPABASE_PUBLIC_KEY,'Content-Type':'application/json'};
   if(authorization){if(!/^Bearer [^ ]+$/.test(authorization))return fail(401,'Invalid session');headers.Authorization=authorization;}
   const result=await fetch(env.SUPABASE_URL+'/rest/v1/rpc/resolve_download',{method:'POST',headers,body:JSON.stringify({p_product:productId,p_size:size,p_format:format})});
   if(!result.ok)return fail(result.status===401?401:503,'Authorization unavailable');
   const key=await result.json();
   if(typeof key!=='string'||!key)return fail(403,'Purchase required or file unavailable');
   const file=await env.PRODUCTS.get(key);
   if(!file)return fail(404,'File not available');
   const ext=(key.split('.').pop()||'').toLowerCase();
   const safeExt=/^[a-z0-9]{1,8}$/.test(ext)?ext:'bin';
   const filename=productId+'-'+size+'.'+safeExt;
   return new Response(file.body,{headers:{'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="'+filename+'"','Content-Length':String(file.size),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
  }catch{return fail(503,'Download unavailable');}
 }
};
