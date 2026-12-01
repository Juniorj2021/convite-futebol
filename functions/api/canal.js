function jsonError(message, status) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      "Content-Type": "application/json; charset=UTF-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

export async function onRequest(context) {
  if (!["GET", "HEAD"].includes(context.request.method)) {
    return jsonError("Método não permitido.", 405);
  }

  // A URL completa do canal (incluindo o caminho de autenticação do provedor)
  // fica somente no segredo CANAL_M3U8_URL da Cloudflare.
  const configured = context.env.CANAL_M3U8_URL;
  if (!configured) return jsonError("Canal não configurado no servidor.", 503);

  let target;
  try {
    target = new URL(configured);
  } catch {
    return jsonError("Configuração do canal inválida.", 500);
  }

  if (!["http:", "https:"].includes(target.protocol) || !target.hostname ||
      target.username || target.password) {
    return jsonError("Configuração do canal inválida.", 500);
  }

  try {
    const headers = new Headers({
      "Accept": "video/mp2t, application/octet-stream, */*",
      "User-Agent": "Mozilla/5.0"
    });
    const range = context.request.headers.get("Range");
    if (range) headers.set("Range", range);

    const upstream = await fetch(target.toString(), {
      method: context.request.method,
      headers,
      redirect: "follow"
    });

    if (!upstream.ok) {
      return jsonError("O provedor recusou ou não disponibilizou a transmissão (" + upstream.status + ").", 502);
    }

    const responseHeaders = new Headers({
      "Content-Type": upstream.headers.get("Content-Type") || "video/mp2t",
      "Cache-Control": "no-store, no-transform",
      "X-Content-Type-Options": "nosniff",
      "Access-Control-Allow-Origin": new URL(context.request.url).origin
    });

    for (const name of ["Content-Length", "Content-Range", "Accept-Ranges"]) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }

    return new Response(context.request.method === "HEAD" ? null : upstream.body, {
      status: upstream.status,
      headers: responseHeaders
    });
  } catch {
    return jsonError("Não foi possível conectar ao servidor da transmissão.", 502);
  }
}
