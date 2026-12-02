import fs from 'node:fs';
import path from 'node:path';

const rawUrl = process.argv[2];
if (!rawUrl) {
  console.error('Usage: npm run sitemap -- https://your-real-domain.com');
  process.exit(1);
}

let siteUrl;
try {
  siteUrl = new URL(rawUrl);
} catch {
  console.error('Please provide a valid public HTTPS URL.');
  process.exit(1);
}

if (siteUrl.protocol !== 'https:') {
  console.error('The production site must use HTTPS.');
  process.exit(1);
}

const origin = siteUrl.origin.replace(/\/$/, '');
const publicDir = path.resolve('public');
fs.mkdirSync(publicDir, { recursive: true });

const today = new Date().toISOString().slice(0, 10);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${origin}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>
`;

const robots = `User-agent: *
Allow: /

Sitemap: ${origin}/sitemap.xml
`;

fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), sitemap);
fs.writeFileSync(path.join(publicDir, 'robots.txt'), robots);
console.log(`Generated sitemap.xml and robots.txt for ${origin}`);
