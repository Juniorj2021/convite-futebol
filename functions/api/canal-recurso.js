function jsonError(message, status) {
  return new Response(JSON.stringify({ error: message }), {
    status, headers: { "Content-Type": "application/json; charset=UTF-8", "Cache-Control": "no-store" }
  });
}

export async function onRequest(context) {
  if (!["GET", "HEAD"].includes(context.request.method)) return jsonError("Método não permitido.", 405);
  const server = context.env.CANAL_SERVER_URL;
  if (!server) return jsonError("Configuração do servidor incompleta.", 503);
  let base, target;
  try {
    base = new URL(server);
    target = new URL(context.request.url).searchParams.get("url");
    target = new URL(target);
    if (!["http:", "https:"].includes(base.protocol) || target.origin !== base.origin) {
      return jsonError("Recurso de transmissão não autorizado.", 403);
    }
  } catch { return jsonError("Endereço do recurso inválido.", 400); }

  try {
    const headers = new Headers({ "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36", "Accept": "*/*" });
    const range = context.request.headers.get("Range");
    if (range) headers.set("Range", range);
    const upstream = await fetch(target.toString(), { method: context.request.method, headers, redirect: "follow" });
    if (!upstream.ok) return jsonError("O provedor recusou um trecho da transmissão (" + upstream.status + ").", 502);
    const responseHeaders = new Headers({
      "Content-Type": upstream.headers.get("Content-Type") || (target.pathname.endsWith(".m3u8") ? "application/vnd.apple.mpegurl" : "video/mp2t"),
      "Cache-Control": "no-store, no-transform",
      "Access-Control-Allow-Origin": new URL(context.request.url).origin
    });
    for (const name of ["Content-Length", "Content-Range", "Accept-Ranges"]) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    return new Response(context.request.method === "HEAD" ? null : upstream.body, { status: upstream.status, headers: responseHeaders });
  } catch { return jsonError("Falha ao buscar trecho da transmissão.", 502); }
}
