export default async () => {
  const configured = {
    supabase: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY),
    roverAI: Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_MODEL)
  };
  return new Response(JSON.stringify({ service: "rover-market", status: "ok", integrations: configured }), {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
};
