# Gift Hub Security Model

## Non-negotiable payment rule

**Gift Hub must never collect, receive, log, or store full card numbers, expiration dates, CVC/CVV codes, PINs, or magnetic-stripe data.**

The customer is redirected to Stripe Checkout, a payment page hosted by Stripe. Gift Hub must not build its own card form and must not send card fields to Supabase, GitHub, analytics, logs, email, or support chat.

Stripe documents that Checkout hosts card-data collection inputs on Stripe's domain, so card data does not touch the merchant's servers. The merchant still has to complete the applicable PCI validation and follow Stripe's current instructions.

## Payment data flow

1. The customer signs in through Supabase Auth.
2. Gift Hub sends product IDs and quantities to the authenticated Supabase Edge Function. The browser never sends trusted prices.
3. The Edge Function reads published products and USD prices from Supabase, then creates a Stripe Checkout Session with card-only payment methods.
4. The customer is redirected to Stripe's hosted Checkout page. They enter their card details directly on Stripe's page.
5. Stripe sends a signed webhook event to the Supabase Edge Function.
6. The webhook verifies the Stripe signature and records only the order/payment references, status, currency, and total needed for the store's records.
7. Once payment is confirmed, the customer's account receives a product entitlement. A separate authenticated function checks that entitlement and creates a short-lived signed URL for the private product file.

## What Gift Hub may store

The public application database should keep only the Supabase user ID (opaque UUID) in the profile, plus the minimum purchase records needed to deliver the order. The current schema deliberately does **not** duplicate the email into `public.profiles`.

Important distinction: email/password login still requires Supabase Auth to retain the email address in its protected `auth.users` schema. The project owner can view customer email addresses in Supabase Dashboard → Authentication → Users, and via privileged database access. Therefore, this setup reduces duplication but does **not** hide customer email addresses from the project owner.

Supabase Auth stores a bcrypt hash of the password, not the original password. The raw password is submitted by the browser to Supabase Auth over HTTPS for login or registration; the Gift Hub application database does not store or log the raw password. The project owner should never create a separate password table, ask customers to send passwords, or log the form values.

A customer's browser or password manager may offer to save the login locally on their device or sync it to their browser account. That saved copy is controlled by the customer, not by Gift Hub. Browser storage is a convenience and does not replace the Supabase Auth record needed to verify future sign-ins.
- Product IDs and titles at time of purchase.
- Stripe Checkout Session ID and PaymentIntent ID.
- Payment status, currency (USD), amount in cents, and timestamps.
- Download entitlement records.

The Gift Hub application database must not contain:
- Customer email duplicated in `public.profiles`.
- Raw passwords or password reset codes.
- Full card number / PAN.
- CVC/CVV or PIN.
- Card expiration month/year.
- Magnetic-stripe or chip authentication data.
- Images, screenshots, or copied documents containing card details.

Stripe Checkout is hosted by Stripe. Gift Hub no longer pre-fills Stripe Checkout with the Supabase login email. Stripe may independently request contact details on its own hosted page for its transaction and receipt processes. Those details remain with Stripe unless a future integration explicitly sends them to Gift Hub. Stripe may display limited card information in its own dashboard (for example card brand and last four digits). That remains within the payment processor's environment and is not required by Gift Hub's database.

## Login and customer accounts

- Use Supabase Auth for sign-up, sign-in, email confirmation, and password handling. Do not build a custom password database.
- Supabase Auth stores password hashes rather than plaintext passwords. Enable leaked-password protection and set appropriate password requirements in the Supabase Auth dashboard.
- Enable MFA for owner/admin accounts. Use a unique password and password manager.
- Keep email confirmation enabled for customer registrations.
- Use the built-in Auth rate limits and bot protection/CAPTCHA where appropriate.
- Never ask customers to send passwords, one-time codes, reset links, or card details to support.
- Customer records and orders must remain protected by Row Level Security (RLS).

## Secret management

Only these values may appear in browser-exposed configuration:
- Supabase project URL.
- Supabase publishable key (or legacy anon key), paired with correctly configured RLS.

Keep these values exclusively in Supabase Edge Function secrets:
- Stripe secret API key.
- Stripe webhook signing secret.
- Supabase service-role/secret key.
- Any administrative credentials.

Never:
- Put a Stripe secret key or Supabase service-role/secret key in a Vite `VITE_*` variable.
- Commit real credentials to GitHub.
- Paste secrets into screenshots, issue reports, public chat, or client-side logs.
- Send secrets to customers or contractors who do not need them.

If a secret is exposed, rotate/revoke it immediately in the provider dashboard, then update the Edge Function secret and redeploy if necessary.

## Required launch checklist

- [ ] Stripe account verified and two-step authentication enabled.
- [ ] Supabase owner account protected with MFA.
- [ ] GitHub account protected with MFA.
- [ ] Stripe Checkout stays hosted by Stripe; no custom card inputs are added to Gift Hub.
- [ ] Stripe API and webhook secrets are saved only in Supabase Edge Function secrets.
- [ ] Supabase service-role/secret key is server-side only.
- [ ] RLS is enabled and tested for every customer-facing database table.
- [ ] Product storage bucket is private.
- [ ] Downloads require a verified paid entitlement and use expiring signed URLs.
- [ ] Stripe test-mode purchases, failed payments, duplicate webhooks, and unauthorized download attempts are tested.
- [ ] Production domain uses HTTPS.
- [ ] Complete the payment processor's PCI questionnaire/validation steps applicable to the selected Checkout integration.

## Incident response

If any card number, CVC, password, API key, or webhook secret is accidentally exposed:
1. Do not copy or forward the exposed value.
2. Revoke/rotate the affected credential immediately.
3. Contact Stripe/Supabase support if payment or account data may be involved.
4. Preserve relevant security logs without exposing the secret itself.
5. Assess notification and reporting obligations with qualified counsel.

## Important limitation

A hosted checkout reduces the amount of sensitive payment data that Gift Hub handles; it does not make the store immune to phishing, account takeover, compromised admin accounts, malicious code, or misconfiguration. The store owner must maintain account security, least-privilege access, accurate privacy disclosures, and the applicable legal/PCI obligations.
