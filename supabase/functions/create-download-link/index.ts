import { createClient } from "npm:@supabase/supabase-js@^2";

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json"
};

Deno.serve(async (req) => {
  const siteUrl = Deno.env.get("SITE_URL") ?? "";
  const headers = {
    ...corsHeaders,
    "Access-Control-Allow-Origin": siteUrl || "null"
  };

  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !anonKey || !serviceRoleKey) throw new Error("Download service is not configured.");

    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\\s+/i, "");
    if (!token) return new Response(JSON.stringify({ error: "Sign in to access your purchases." }), { status: 401, headers });

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data: authData, error: authError } = await userClient.auth.getUser(token);
    if (authError || !authData.user) return new Response(JSON.stringify({ error: "Your session is invalid." }), { status: 401, headers });

    const { productId } = await req.json();
    if (typeof productId !== "string" || !/^[a-z0-9-]{2,80}$/.test(productId)) {
      return new Response(JSON.stringify({ error: "Invalid product." }), { status: 400, headers });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data: entitlement, error: entitlementError } = await admin
      .from("download_entitlements")
      .select("id")
      .eq("user_id", authData.user.id)
      .eq("product_id", productId)
      .limit(1)
      .maybeSingle();

    if (entitlementError) throw entitlementError;
    if (!entitlement) return new Response(JSON.stringify({ error: "No paid purchase was found for this product." }), { status: 403, headers });

    const { data: product, error: productError } = await admin
      .from("products")
      .select("title,private_file_path")
      .eq("id", productId)
      .maybeSingle();

    if (productError) throw productError;
    if (!product?.private_file_path) {
      return new Response(JSON.stringify({ error: "This product file has not been uploaded yet. Contact support." }), { status: 404, headers });
    }

    const { data: signed, error: signedError } = await admin.storage
      .from("product-files")
      .createSignedUrl(product.private_file_path, 300, { download: true });

    if (signedError) throw signedError;
    return new Response(JSON.stringify({ url: signed.signedUrl, title: product.title }), { status: 200, headers });
  } catch (error) {
    console.error("create-download-link:", error);
    return new Response(JSON.stringify({ error: error.message ?? "Could not create download link." }), { status: 500, headers });
  }
});
