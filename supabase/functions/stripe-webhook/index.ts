import Stripe from "npm:stripe@^22";
import { createClient } from "npm:@supabase/supabase-js@^2";

const stripeSecretKey = Deno.env.get("STRIPE_SECRET_KEY") ?? "";
const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "";
const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const stripe = new Stripe(stripeSecretKey);
const cryptoProvider = Stripe.createSubtleCryptoProvider();
const admin = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false }
});

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!stripeSecretKey || !webhookSecret || !supabaseUrl || !serviceRoleKey) {
    return new Response("Webhook is not configured", { status: 500 });
  }

  const signature = req.headers.get("Stripe-Signature");
  if (!signature) return new Response("Missing Stripe signature", { status: 400 });

  let event: Stripe.Event;
  try {
    const rawBody = await req.text();
    event = await stripe.webhooks.constructEventAsync(
      rawBody,
      signature,
      webhookSecret,
      undefined,
      cryptoProvider
    );
  } catch (error) {
    console.error("Invalid Stripe webhook signature:", error);
    return new Response("Invalid signature", { status: 400 });
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.payment_status !== "paid") {
        return new Response(JSON.stringify({ received: true, skipped: "Payment is not marked paid." }), { status: 200 });
      }

      const userId = session.metadata?.user_id;
      const rawQuantities = session.metadata?.product_quantities;
      if (!userId || !rawQuantities || session.currency !== "usd") {
        throw new Error("Checkout session is missing required user, product, or USD metadata.");
      }

      const entries = JSON.parse(rawQuantities) as Array<[string, number]>;
      if (!Array.isArray(entries) || entries.length < 1 || entries.length > 20) {
        throw new Error("Invalid product list in Stripe session metadata.");
      }

      const quantities = new Map<string, number>();
      for (const [id, quantity] of entries) {
        if (typeof id !== "string" || !Number.isInteger(quantity) || quantity < 1 || quantity > 25) {
          throw new Error("Invalid purchased product quantity.");
        }
        quantities.set(id, quantity);
      }

      const productIds = [...quantities.keys()];
      const { data: products, error: productError } = await admin
        .from("products")
        .select("id,title,price_cents,is_published")
        .in("id", productIds);
      if (productError) throw productError;
      if (!products || products.length !== productIds.length || products.some((product) => !product.is_published)) {
        throw new Error("One or more purchased products are not available in the catalog.");
      }

      const { data: order, error: orderError } = await admin
        .from("orders")
        .upsert({
          user_id: userId,
          stripe_checkout_session_id: session.id,
          stripe_payment_intent_id: typeof session.payment_intent === "string" ? session.payment_intent : null,
          status: "paid",
          currency: "usd",
          subtotal_cents: session.amount_subtotal ?? session.amount_total ?? 0,
          total_cents: session.amount_total ?? 0,
          paid_at: new Date().toISOString()
        }, { onConflict: "stripe_checkout_session_id" })
        .select("id")
        .single();
      if (orderError) throw orderError;

      const orderItems = products.map((product) => ({
        order_id: order.id,
        product_id: product.id,
        product_title: product.title,
        unit_price_cents: product.price_cents,
        quantity: quantities.get(product.id) ?? 1
      }));
      const { error: itemsError } = await admin
        .from("order_items")
        .upsert(orderItems, { onConflict: "order_id,product_id" });
      if (itemsError) throw itemsError;

      const entitlements = products.map((product) => ({
        order_id: order.id,
        user_id: userId,
        product_id: product.id
      }));
      const { error: entitlementError } = await admin
        .from("download_entitlements")
        .upsert(entitlements, { onConflict: "order_id,product_id" });
      if (entitlementError) throw entitlementError;
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (error) {
    console.error("stripe-webhook processing error:", error);
    return new Response("Webhook processing failed", { status: 500 });
  }
});
