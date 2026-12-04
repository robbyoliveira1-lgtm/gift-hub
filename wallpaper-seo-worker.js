import { publicDescription, wallpaperIdFromPath, wallpaperIdPattern, wallpaperPath } from './src/wallpaperSeo.js';

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => entities[char]);
const html = { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff' };
const pageCache = 'public, max-age=0, s-maxage=300';
const validId = (id) => typeof id === 'string' && wallpaperIdPattern.test(id);

async function wallpaperRows(env, query) {
  const endpoint = new URL('/rest/v1/products', env.SUPABASE_URL);
  endpoint.search = new URLSearchParams({ is_published: 'eq.true', category: 'eq.ai', ...query });
  const response = await fetch(endpoint, { headers: { apikey: env.SUPABASE_PUBLIC_KEY } });
  if (!response.ok) throw new Error('Public catalog unavailable');
  const rows = await response.json();
  if (!Array.isArray(rows)) throw new Error('Invalid catalog response');
  return rows;
}

function publicImage(value, origin) {
  if (!value) return null;
  try { const url = new URL(value, origin); return url.protocol === 'https:' || (url.protocol === 'http:' && url.origin === origin) ? url.href : null; }
  catch { return null; }
}

function errorPage(status, title) {
  const safe = escape(title);
  return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>' + safe + ' | Nexora</title><main><h1>' + safe + '</h1><p><a href="/#catalog">Browse the Nexora collection</a></p></main></html>', {
    status, headers: { ...html, 'Cache-Control': 'no-store', ...(status === 503 ? { 'Retry-After': '60' } : {}) }
  });
}

async function wallpaperPage(env, url) {
  const id = wallpaperIdFromPath(url.pathname);
  if (!id) return errorPage(404, 'Wallpaper not found');
  const [item] = await wallpaperRows(env, { id: 'eq.' + id, select: 'id,title,description,price_cents,cover_image_url', limit: '1' });
  if (!item) return errorPage(404, 'Wallpaper not found');
  const source = await env.ASSETS.fetch(new Request(new URL('/', url)));
  if (!source.ok) throw new Error('Storefront unavailable');
  const template = await source.text();
  const canonical = new URL(wallpaperPath(id), url.origin).href;
  const name = item.title;
  const title = name + ' | Nexora Wallpapers';
  const description = publicDescription(item.description) || 'Explore this digital wallpaper from Nexora.';
  const snippet = [...description.replace(/\s+/g, ' ')].slice(0, 160).join('');
  const image = publicImage(item.cover_image_url, url.origin);
  const price = (item.price_cents / 100).toFixed(2);
  const data = { '@context': 'https://schema.org', '@type': 'Product', name, description, url: canonical, category: 'Digital Wallpaper',
    ...(image ? { image } : {}), offers: { '@type': 'Offer', url: canonical, priceCurrency: 'USD', price } };
  const scriptJson = (value) => JSON.stringify(value).replace(/</g, '\\u003c');
  const json = scriptJson(data);
  const bootstrap = scriptJson({ id: item.id, title: name, description, price_cents: item.price_cents, cover_image_url: image, category: 'ai' });
  const meta = [
    '<title>' + escape(title) + '</title>',
    '<meta name="robots" content="index, follow, max-image-preview:large">',
    '<meta name="description" content="' + escape(snippet) + '">',
    '<link rel="canonical" href="' + escape(canonical) + '">',
    '<meta property="og:type" content="product">',
    '<meta property="og:site_name" content="Nexora">',
    '<meta property="og:title" content="' + escape(title) + '">',
    '<meta property="og:description" content="' + escape(snippet) + '">',
    '<meta property="og:url" content="' + escape(canonical) + '">',
    '<meta name="twitter:card" content="' + (image ? 'summary_large_image' : 'summary') + '">',
    ...(image ? ['<meta property="og:image" content="' + escape(image) + '">'] : []),
    '<script type="application/ld+json">' + json + '</script>',
    '<script id="nexora-linked-wallpaper" type="application/json">' + bootstrap + '</script>'
  ].join('\n');
  const fallback = '<div id="root"><main class="section-wrap catalog product-detail"><a href="/#catalog">Browse collection</a><h1>' + escape(name) + '</h1>' +
    (image ? '<img class="product-detail-cover" src="' + escape(image) + '" alt="' + escape(name) + '">' : '') +
    '<p>' + escape(description) + '</p><p>' + (price === '0.00' ? 'Free' : '$' + escape(price) + ' USD') + '</p></main></div>';
  if (!template.includes('<div id="root"></div>') || !template.includes('</head>')) throw new Error('Invalid storefront template');
  const rendered = template
    .replace(/<title>[^<]*<\/title>|<meta\s+(?:name|property)="(?:description|robots|keywords|og:[^"]+|twitter:[^"]+)"[^>]*>/gi, '')
    .replace('</head>', () => meta + '\n</head>')
    .replace('<div id="root"></div>', () => fallback);
  return new Response(rendered, { headers: { ...html, 'Cache-Control': pageCache } });
}

async function sitemap(env, url) {
  const locations = [url.origin + '/'];
  // Keyset pagination keeps published items beyond the first API batch discoverable.
  let after;
  while (locations.length < 50000) {
    const rows = await wallpaperRows(env, { select: 'id', order: 'id.asc', limit: '1000', ...(after ? { id: 'gt.' + after } : {}) });
    if (!rows.length) break;
    for (const { id } of rows) {
      if (validId(id) && locations.length < 50000) locations.push(url.origin + wallpaperPath(id));
    }
    const next = rows.at(-1)?.id;
    if (typeof next !== 'string' || next === after) throw new Error('Invalid sitemap page');
    after = next;
  }
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    locations.map((location) => '  <url><loc>' + escape(location) + '</loc></url>').join('\n') + '\n</urlset>\n';
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': pageCache } });
}

export async function handleSeoRequest(request, env, url) {
  const { pathname } = url;
  if (!(pathname === '/sitemap.xml' || pathname === '/robots.txt' || pathname === '/wallpapers' || pathname.startsWith('/wallpapers/'))) return null;
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  let response;
  try {
    const normalized = pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
    if (pathname !== normalized && wallpaperIdFromPath(normalized)) response = Response.redirect(new URL(normalized + url.search, url), 308);
    else if (pathname === '/robots.txt') response = new Response('User-agent: *\nAllow: /\nSitemap: ' + url.origin + '/sitemap.xml\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': pageCache } });
    else if (pathname === '/sitemap.xml') response = await sitemap(env, url);
    else response = await wallpaperPage(env, url);
  } catch {
    response = errorPage(503, 'Temporarily unavailable');
  }
  return request.method === 'HEAD' ? new Response(null, response) : response;
}
