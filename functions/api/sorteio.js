function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=UTF-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

export async function onRequest(context) {
  const base = "https://reminiscent-oyster-516.convex.site";
  try {
    if (context.request.method === "GET") {
      const eventDate = new URL(context.request.url).searchParams.get("eventDate");
      const response = await fetch(base + "/sorteio?eventDate=" + encodeURIComponent(eventDate || ""));
      return json(await response.json(), response.status);
    }

    if (context.request.method === "DELETE") {
      let body;
      try {
        body = await context.request.json();
      } catch {
        return json({ error: "Dados inválidos." }, 400);
      }
      const response = await fetch(base + "/sorteio/desfazer", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(body)
      });
      return json(await response.json(), response.status);
    }

    if (context.request.method === "POST") {
      let body;
      try { body = await context.request.json(); } catch { return json({ error: "Dados inválidos." }, 400); }
      if (body?.action !== "adjustTeams") return json({ error: "Ação inválida." }, 400);\n      const response = await fetch(base + "/sorteio/ajustar", {
        method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(body)
      });
      return json(await response.json(), response.status);
    }

    if (context.request.method === "POST") {
      let body;
      try {
        body = await context.request.json();
      } catch {
        return json({ error: "Dados inválidos." }, 400);
      }
      const response = await fetch(base + "/sorteio", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(body)
      });
      return json(await response.json(), response.status);
    }

    return json({ error: "Método não permitido." }, 405);
  } catch {
    return json({ error: "Não foi possível acessar o sorteio. Tente novamente." }, 502);
  }
}
