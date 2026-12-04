import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import worker from '../worker.js';

const template = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const wall = {
  id: 'rain-neon', title: 'Rain & Neon', description: '[Cars] A rain-soaked street at night.',
  price_cents: 1200, cover_image_url: '/api/preview/rain-neon/preview.jpg'
};
const origin = 'https://nexora.example';
const env = {
  SUPABASE_URL: 'https://catalog.example', SUPABASE_PUBLIC_KEY: 'public-key',
  ASSETS: { async fetch(request) {
    assert.equal(new URL(request.url).pathname, '/');
    return new Response(template);
  } }
};
const route = (path, method = 'GET') => worker.fetch(new Request(origin + path, { method }), env);
function mock(t, response) {
  t.mock.method(globalThis, 'fetch', async (input, { headers }) => {
    assert.equal(headers.apikey, 'public-key');
    assert.equal(headers.Authorization, undefined);
    assert.equal(input.pathname, '/rest/v1/products');
    assert.equal(input.searchParams.get('is_published'), 'eq.true');
    assert.equal(input.searchParams.get('category'), 'eq.ai');
    return response(input.searchParams);
  });
}

test('deep link serves readable HTML, a canonical link and preview data', async (t) => {
  mock(t, (params) => {
    assert.equal(params.get('id'), 'eq.rain-neon');
    return Response.json([wall]);
  });
  const response = await route('/wallpapers/rain-neon?campaign=email');
  assert.equal(response.status, 200);
  const body = await response.text();
  assert.match(body, /<h1>Rain &amp; Neon<\/h1>/);
  assert.match(body, /content="A rain-soaked street at night\."/);
  assert.match(body, /rel="canonical" href="https:\/\/nexora\.example\/wallpapers\/rain-neon"/);
  assert.equal((body.match(/<title>/g) ?? []).length, 1);
  assert.equal((body.match(/name="description"/g) ?? []).length, 1);
  const structured = JSON.parse(body.match(/application\/ld\+json">(.*?)<\/script>/)[1]);
  assert.equal(structured.offers.price, '12.00');
  assert.equal(structured.image, origin + wall.cover_image_url);
  const bootstrap = JSON.parse(body.match(/id="nexora-linked-wallpaper" type="application\/json">(.*?)<\/script>/)[1]);
  assert.equal(bootstrap.id, wall.id);
});

test('metadata and bootstrap safely represent catalog text; free price is zero', async (t) => {
  const title = 'Angle < Bracket & Quotes "';
  mock(t, () => Response.json([{ ...wall, title, price_cents: 0 }]));
  const body = await (await route('/wallpapers/rain-neon')).text();
  assert.match(body, /Angle &lt; Bracket &amp; Quotes &quot;/);
  const data = JSON.parse(body.match(/application\/ld\+json">(.*?)<\/script>/)[1]);
  assert.equal(data.offers.price, '0.00');
  assert.equal(data.name, title);
});

test('sitemap includes newly published wallpaper IDs and robots advertises it', async (t) => {
  mock(t, (params) => {
    assert.equal(params.get('select'), 'id');
    assert.equal(params.get('order'), 'id.asc');
    const id = params.get('id');
    return Response.json(id === null ? [{ id: 'forest' }] : id === 'gt.forest' ? [{ id: 'rain-neon' }] : []);
  });
  const response = await route('/sitemap.xml');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /application\/xml/);
  const body = await response.text();
  assert.match(body, /<loc>https:\/\/nexora\.example\/wallpapers\/forest<\/loc>/);
  assert.match(body, /<loc>https:\/\/nexora\.example\/wallpapers\/rain-neon<\/loc>/);
  assert.match(await (await route('/robots.txt')).text(), /Sitemap: https:\/\/nexora\.example\/sitemap\.xml/);
});

test('unknown, unavailable, malformed and unsupported requests are distinct', async (t) => {
  mock(t, (params) => params.get('id') === 'eq.unavailable' ? new Response(null, { status: 502 }) : Response.json([]));
  assert.equal((await route('/wallpapers/unavailable')).status, 503);
  assert.equal((await route('/wallpapers/unpublished')).status, 404);
  assert.equal((await route('/wallpapers/invalid/id')).status, 404);
  assert.equal((await route('/wallpapers/rain-neon/')).headers.get('location'), origin + '/wallpapers/rain-neon');
  assert.equal((await route('/wallpapers/rain-neon', 'POST')).status, 405);
  const head = await route('/robots.txt', 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
});

test('existing root and API routing stays unchanged', async () => {
  assert.equal(await (await route('/')).text(), template);
  assert.equal((await route('/api/download')).status, 405);
  assert.equal((await route('/api/not-found')).status, 404);
});
