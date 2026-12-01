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

  // Credenciais Xtream ficam somente nos Secrets de produção da Cloudflare.
  const server = context.env.CANAL_SERVER_URL;
  const username = context.env.CANAL_USERNAME;
  const password = context.env.CANAL_PASSWORD;

  if (!server || !username || !password) {
    return jsonError("Configuração de acesso do canal incompleta no servidor.", 503);
  }

  let base;
  try {
    base = new URL(server);
  } catch {
    return jsonError("Endereço do servidor do canal inválido.", 500);
  }

  if (!["http:", "https:"].includes(base.protocol) || !base.hostname ||
      base.username || base.password || base.search || base.hash) {
    return jsonError("Endereço do servidor do canal inválido.", 500);
  }

  // Identificador 1008 corresponde ao canal Jogos do dia já integrado.
  const target = new URL(
    "/live/" + encodeURIComponent(username) + "/" +
    encodeURIComponent(password) + "/1008.ts",
    base.origin
  );

  // Preserva eventual subdiretório informado no endereço-base.
  const basePath = base.pathname.replace(/\/$/, "");
  if (basePath) target.pathname = basePath + target.pathname;

  try {
    const headers = new Headers({
      "Accept": "video/mp2t, application/octet-stream, */*",
      "User-Agent": "VLC/3.0.20 LibVLC/3.0.20"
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
