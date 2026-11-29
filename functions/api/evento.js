function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=UTF-8", "Cache-Control": "no-store" }
  });
}
function validDate(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}
export async function onRequest(context) {
  const baseUrl = "https://reminiscent-oyster-516.convex.site";
  try {
    if (context.request.method === "POST") {
      let body;
      try { body = await context.request.json(); }
      catch { return json({ error: "Data inválida." }, 400); }
      const eventDate = body?.eventDate;
      if (eventDate !== null && !validDate(eventDate)) {
        return json({ error: "Selecione uma data válida ou deixe em branco para usar a agenda padrão." }, 400);
      }
      const response = await fetch(baseUrl + "/evento", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ eventDate: eventDate || null })
      });
      const data = await response.json();
      return json(data, response.status);
    }
    return json({ error: "Método não permitido." }, 405);
  } catch {
    return json({ error: "Não foi possível salvar a data do futebol. Tente novamente." }, 502);
  }
}
