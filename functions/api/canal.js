function jsonError(message, status) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { "Content-Type": "application/json; charset=UTF-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}

function getConfig(env) {
  const { CANAL_SERVER_URL: server, CANAL_USERNAME: username, CANAL_PASSWORD: password } = env;
  if (!server || !username || !password) throw new Error("Configuração de acesso do canal incompleta no servidor.");
  const base = new URL(server);
  if (!["http:", "https:"].includes(base.protocol) || !base.hostname || base.username || base.password || base.search || base.hash) {
    throw new Error("Endereço do servidor do canal inválido.");
  }
  return { base, username, password, basePath: base.pathname.replace(/\/$/, "") };
}

function upstreamUrl(config) {
  const target = new URL("/live/" + encodeURIComponent(config.username) + "/" + encodeURIComponent(config.password) + "/1008.m3u8", config.base.origin);
  if (config.basePath) target.pathname = config.basePath + target.pathname;
  return target;
}

export async function onRequest(context) {
  if (!["GET", "HEAD"].includes(context.request.method)) return jsonError("Método não permitido.", 405);
  let config;
  try { config = getConfig(context.env); }
  catch (error) { return jsonError(error.message, 503); }

  try {
    const target = upstreamUrl(config);
    const upstream = await fetch(target.toString(), {
      method: context.request.method,
      headers: { "Accept": "application/vnd.apple.mpegurl, application/x-mpegURL, */*", "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" },
      redirect: "follow"
    });
    if (!upstream.ok) return jsonError("O provedor recusou ou não disponibilizou a transmissão (" + upstream.status + ").", 502);

    const type = upstream.headers.get("Content-Type") || "";
    const isPlaylist = type.includes("mpegurl") || type.includes("m3u") || target.pathname.endsWith(".m3u8");
    if (!isPlaylist) {
      return new Response(upstream.body, {
        status: upstream.status,
        headers: { "Content-Type": type || "application/octet-stream", "Cache-Control": "no-store, no-transform", "Access-Control-Allow-Origin": new URL(context.request.url).origin }
      });
    }

    const source = await upstream.text();
    const proxy = new URL("/api/canal-recurso", context.request.url);
    const rewritten = source.split(/\r?\n/).map(line => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) {
        return line.replace(/URI="([^"]+)"/g, (_match, uri) => {
          const absolute = new URL(uri, target).toString();
          return 'URI="' + proxy.toString() + "?url=" + encodeURIComponent(absolute) + '"';
        });
      }
      const absolute = new URL(trimmed, target).toString();
      return proxy.toString() + "?url=" + encodeURIComponent(absolute);
    }).join("\n");

    return new Response(context.request.method === "HEAD" ? null : rewritten, {
      status: upstream.status,
      headers: { "Content-Type": "application/vnd.apple.mpegurl; charset=utf-8", "Cache-Control": "no-store, no-transform", "Access-Control-Allow-Origin": new URL(context.request.url).origin }
    });
  } catch {
    return jsonError("Não foi possível conectar ao servidor da transmissão.", 502);
  }
}
