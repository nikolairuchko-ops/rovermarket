const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});

export default async () => {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return json({ error: "Catalog database is not configured", products: [] }, 503);

  try {
    const endpoint = new URL("/rest/v1/products", url);
    endpoint.searchParams.set("select", "id,name,description,category,price_amount,currency,image_url,partner_url,partner_name");
    endpoint.searchParams.set("is_active", "eq.true");
    endpoint.searchParams.set("order", "created_at.desc");
    const response = await fetch(endpoint, { headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json" } });
    if (!response.ok) return json({ error: "Catalog provider returned an error", products: [] }, 502);
    const products = await response.json();
    return json({ products: Array.isArray(products) ? products : [] });
  } catch {
    return json({ error: "Catalog temporarily unavailable", products: [] }, 502);
  }
};
