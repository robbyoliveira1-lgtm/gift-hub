# Gift Hub

A global, English-language storefront for digital downloads: AI art, 3D assets, Roblox creator resources, and creative bundles.

## Business and checkout model

- Audience: international customers.
- Store language: English.
- Catalog and checkout currency: USD.
- Payment methods: credit/debit cards only.
- Merchant model in this version: one store owner selling their own digital products.
- Card processing: Stripe Checkout.
- Accounts and database: Supabase Auth + Supabase Postgres.
- Digital product files: private Supabase Storage bucket.

Stripe hosts the card entry form and processes card payments. Gift Hub does not collect or store card numbers. Supabase Auth stores the login identity and password hash; the public application database stores an opaque customer ID, product records, orders, and download entitlements. The profile table does not duplicate the email.

A Stripe account registered in Brazil currently supports Visa and Mastercard credit cards and international debit cards. Brazilian-issued debit cards and some local card networks are not listed as supported. Verify the methods available to your activated Stripe account before launch. Stripe can process card payments in USD, subject to account eligibility, currency conversion, settlement, and fees.

## Current project status

Implemented in the repository:
- Responsive English storefront with USD sample prices.
- Product search, category filters, detail view, and shopping bag.
- Supabase browser client configuration.
- Customer email/password registration and sign-in UI.
- Customer library screen listing purchased products.
- Database migration for profiles, products, orders, order items, and download entitlements.
- Row Level Security policies for customer data and owned products.
- Private storage bucket for digital product files.
- Authenticated Stripe Checkout Edge Function configured for USD and cards only.
- Signed Stripe webhook that verifies payment events and records paid orders/entitlements.
- Authenticated download function that issues five-minute signed links after checking a paid entitlement.
- Shareable wallpaper previews, product metadata, and a live sitemap.

Not yet completed:
- Supabase project has not been created or connected to this repository's deployment.
- Stripe account and live API keys have not been connected.
- Product records still contain unpublished demo data.
- Admin dashboard and product-management tools still need to be built.
- Real product files, descriptions, licenses, support, legal pages, refund process, and production domain must be supplied.

**Do not launch or publish paid products until those remaining items are completed and the complete test purchase flow has passed.**

## Run locally

Requirements: Node.js 20+ and npm.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local` after creating a Supabase project. These are browser-facing project settings. Never put service-role or Stripe secret keys in Vite variables.

## Connect Supabase

1. Create a project at [Supabase](https://supabase.com/dashboard).
2. In the Supabase SQL Editor, run the migration:
   `supabase/migrations/202612020001_gift_hub_core.sql`.
3. Copy the project URL and publishable key into `.env.local` for local development and into your hosting provider's environment variables for production.
4. In Supabase Authentication settings, enable email/password sign-in, configure the production Site URL, and add the local and production redirect URLs.
5. The migration creates the customer profile trigger and the main tables. Demo products are deliberately unpublished until real assets and terms are ready.

## Connect Stripe

1. Create and verify the merchant account at [Stripe](https://dashboard.stripe.com/).
2. Add the Stripe secret key as a Supabase Edge Function secret named `STRIPE_SECRET_KEY`.
3. Set `SITE_URL` to the final HTTPS domain.
4. Set or confirm the Supabase function secrets `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`. The service-role key must never be placed in frontend code.
5. Deploy the two Edge Functions:
   ```bash
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase functions deploy create-checkout-session
   supabase functions deploy stripe-webhook
   supabase functions deploy create-download-link
   ```
6. In Stripe Workbench, register this webhook endpoint:
   `https://YOUR_PROJECT_REF.supabase.co/functions/v1/stripe-webhook`
   Subscribe to `checkout.session.completed`.
7. Copy the webhook signing secret into Supabase Function Secrets as `STRIPE_WEBHOOK_SECRET`.
8. Test in Stripe test mode first. Only switch to live keys after successful end-to-end tests.

The checkout function reads current product prices from Supabase (not from the browser), enforces USD, and explicitly requests the `card` payment method. Stripe confirms the payment asynchronously through a signed webhook. The webhook then records the order and grants a database entitlement. The customer's My Library screen reads those entitlements, and the download function issues a five-minute signed URL only after checking the logged-in user's entitlement.

## Product catalog

The migration inserts six demo rows with `is_published = false`. Replace each title, description, price, file path, and license with real values. Upload product files to the private `product-files` bucket. Set `is_published = true` only after the product is complete and deliverable.

Prices are stored as integer cents: `1499` means US$14.99.

## Google Search indexing

- Each published wallpaper has a stable URL at `/wallpapers/<product-id>`. Opening it shows the usual preview over the catalog; no separate storefront screen is added.
- The Worker serves the wallpaper title, description, canonical URL, preview image, and product data in the initial HTML. Keep titles and descriptions unique and in English in the catalog.
- The Worker generates `/sitemap.xml` from published wallpapers and advertises it in `/robots.txt`. No sitemap file needs to be committed or regenerated after publishing.
- After deploying to the production domain, verify the property in [Google Search Console](https://search.google.com/search-console) and submit `/sitemap.xml`.

Run the Worker route tests with `node --test tests/wallpaper-seo.test.js`.

A sitemap helps Google discover pages, but Google decides independently whether and when to crawl, index, or rank them. Indexing and ranking are never guaranteed.

## Security rules

Read [SECURITY.md](./SECURITY.md) for the payment-data separation, account protections, secret handling, and launch checklist.

- Gift Hub does not collect or store full card numbers, expiration dates, or CVC/CVV codes. Customers enter card details only on Stripe-hosted Checkout.
- Browser password managers may save credentials on the customer's own device or browser account. Supabase Auth still needs the email identity and stores only a bcrypt password hash, never the raw password.
- The store owner can view email identities in Supabase Dashboard → Authentication → Users. The public `profiles` table does not duplicate those emails.
- Never expose Stripe secret keys or the Supabase service-role key in browser code.
- Never trust prices or totals sent by the browser; the checkout function reads product prices from the database.
- Never grant a download from a browser success redirect. A signed Stripe webhook must confirm payment first.
- Keep product files in the private storage bucket and issue expiring signed download URLs only after checking the user's entitlement.
- Keep row-level security enabled on every customer/order table.

## Tax, refunds, and business obligations

Stripe is the payment processor, not automatically the reseller or merchant of record. The store owner remains responsible for determining and meeting tax, consumer protection, refund, privacy, and digital-goods obligations in the countries where the store sells. Obtain qualified accounting/legal advice before international launch.

## Build

```bash
npm run build
npm run preview
```

## License

No open-source license has been selected yet.
