# Gift Hub

A global digital marketplace concept for AI art, 3D assets, Roblox creator resources, and digital bundles.

## Store direction

- **Audience:** global / international
- **Primary storefront language:** English
- **Catalog currency:** USD ($)
- **Payment policy:** card payments only
- **Products:** digital downloads
- **Visual identity:** dark interface with purple accents

The current catalog uses sample products and sample prices for interface development. They are not live offers.

## Current storefront

- Responsive English-language storefront.
- Search and category filters.
- Product detail modal and local shopping bag.
- USD price display.
- Search engine title, description, Open Graph and robots metadata.
- Sitemap generator for the final production domain.

## Run locally

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Create a production build:

```bash
npm run build
npm run preview
```

## Google indexing and SEO

1. Deploy the site to a public HTTPS domain.
2. Generate the sitemap using the final domain:

   ```bash
   npm run sitemap -- https://your-real-domain.com
   ```

3. Commit and deploy the generated `public/sitemap.xml` and `public/robots.txt`.
4. Add the verified domain to Google Search Console and submit `https://your-real-domain.com/sitemap.xml`.
5. Keep product titles, descriptions, file formats, license terms, and images unique and accurate. Add dedicated crawlable product pages before scaling the catalog.

Google decides independently when and whether pages are indexed; metadata and a sitemap help discovery but do not guarantee rankings or indexing.

## Payments — USD and cards only

The storefront currently displays prices in USD, but it does **not** process payments. Production checkout needs a server-side integration and a verified merchant account.

A Brazilian Stripe account can process card payments in USD. Stripe's Brazil documentation currently lists Visa and Mastercard credit cards, plus international debit cards; locally issued debit cards and some other schemes are not listed as supported. Confirm account eligibility, exact card brands, cross-border fees, settlement currency, and payout details directly in the Stripe Dashboard before launch.

For a basic Stripe Checkout implementation, the server should create sessions with:
- `mode: "payment"`
- `currency: "usd"`
- `payment_method_types: ["card"]`

Never create checkout sessions from client-side code, expose secret keys in the browser, or deliver a paid file based only on a frontend success screen. Verify signed payment webhooks on the server, then issue a protected download link.

**Tax note:** standard Stripe Payments does not automatically make the store a merchant of record. The business owner remains responsible for applicable tax, consumer, refund, and digital-goods obligations in the countries where it sells unless a separate service contract explicitly covers them. Stripe Managed Payments is a separate product with country eligibility restrictions; do not assume a Brazil-based business can use it.

Lemon Squeezy is not a sensible new-store dependency as of December 2, 2026: it has closed new seller sign-ups and says it will stop processing transactions on March 31, 2027.

## Next implementation milestones

1. Replace the sample catalog with real products and approved product artwork.
2. Choose and verify the payment provider for the business entity and USD card processing.
3. Build the secure backend, product database, order records, and admin dashboard.
4. Implement card-only USD checkout and signed payment webhooks.
5. Add protected file delivery, order emails, refunds, and customer support workflows.
6. Publish Terms of Service, Privacy Policy, Refund Policy, and product-specific license terms.
7. Add individual product pages, structured product data, canonical URLs, and a complete sitemap.

## Security

- Keep all API secrets in server-side environment variables.
- Validate prices and product IDs on the server; never trust totals submitted by the browser.
- Validate payment webhooks before marking orders as paid.
- Store paid files outside public static directories and issue expiring download links.

## License

No open-source license has been selected yet.