export async function onRequest(context) {
  if (context.request.method !== "GET" && context.request.method !== "HEAD") {
    return new Response("Método não permitido.", { status: 405 });
  }

  const { CANAL_SERVER_URL: server, CANAL_USERNAME: username, CANAL_PASSWORD: password } = context.env;
  if (!server || !username || !password) {
    return new Response("Configuração do canal incompleta.", { status: 503 });
  }

  try {
    const base = new URL(server);
    if (!["http:", "https:"].includes(base.protocol) || base.username || base.password || base.search || base.hash) {
      return new Response("Endereço do servidor inválido.", { status: 503 });
    }

    const target = new URL(
      "/live/" + encodeURIComponent(username) + "/" + encodeURIComponent(password) + "/1008.m3u8",
      base.origin
    );
    if (base.pathname && base.pathname !== "/") {
      target.pathname = base.pathname.replace(/\/$/, "") + target.pathname;
    }

    return new Response(null, {
      status: 302,
      headers: {
        "Location": target.toString(),
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch {
    return new Response("Não foi possível abrir o canal.", { status: 503 });
  }
}
