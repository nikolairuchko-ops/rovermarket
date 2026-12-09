const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});

export default async (request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!process.env.OPENAI_API_KEY || !process.env.OPENAI_MODEL) return json({ error: "ROVER AI is not configured yet" }, 503);

  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid JSON body" }, 400); }
  const question = typeof body?.message === "string" ? body.message.trim() : "";
  if (!question || question.length > 2000) return json({ error: "Message must contain 1–2000 characters" }, 400);

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL,
        instructions: "Ти — ROVER AI, помічник каталогу ROVER MARKET. Відповідай українською, коротко й корисно. Допомагай уточнити потреби та порівняти характеристики. Не вигадуй ціни, наявність, характеристики, партнерські умови чи посилання. Якщо даних немає, прямо скажи про це. Не проси платіжні або секретні дані.",
        input: question,
        max_output_tokens: 500
      })
    });
    const result = await response.json();
    if (!response.ok) return json({ error: "AI provider request failed" }, 502);
    const answer = result.output_text || (result.output || []).flatMap((item) => item.content || []).filter((part) => part.type === "output_text").map((part) => part.text).join("\\n");
    return json({ answer: answer || "Не вдалося сформувати відповідь. Спробуйте ще раз." });
  } catch {
    return json({ error: "ROVER AI temporarily unavailable" }, 502);
  }
};
