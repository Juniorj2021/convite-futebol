function jsonError(message, status) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { "Content-Type": "application/json; charset=UTF-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}

export async function onRequest(context) {
  const configured = context.env.CANAL_M3U8_URL;
  if (!configured) return jsonError("Canal não configurado no servidor.", 503);

  let base;
  try { base = new URL(configured); }
  catch { return jsonError("Configuração do canal inválida.", 500); }
  if (!["http:", "https:"].includes(base.protocol) || !base.hostname) {
    return jsonError("Configuração do canal inválida.", 500);
  }

  const requested = new URL(context.request.url).searchParams.get("u");
  let target = base;
  if (requested) {
    try { target = new URL(requested); }
    catch { return jsonError("Recurso de transmissão inválido.", 400); }
    if (target.protocol !== base.protocol || target.hostname !== base.hostname || target.port !== base.port) {
      return jsonError("Recurso de transmissão não autorizado.", 403);
    }
  }

  try {
    const headers = new Headers();
    const range = context.request.headers.get("Range");
    if (range) headers.set("Range", range);
    const upstream = await fetch(target.toString(), { method: "GET", headers, redirect: "follow" });
    const finalUrl = new URL(upstream.url || target.toString());
    if (finalUrl.hostname !== base.hostname || finalUrl.protocol !== base.protocol || finalUrl.port !== base.port) {
      return jsonError("A origem da transmissão redirecionou para um servidor não autorizado.", 502);
    }
    if (!upstream.ok) return jsonError("A origem não disponibilizou este conteúdo (" + upstream.status + ").", 502);

    const contentType = upstream.headers.get("Content-Type") || "";
    const isManifest = /mpegurl/i.test(contentType) || /\.m3u8(?:$|\?)/i.test(finalUrl.pathname);
    const responseHeaders = new Headers({
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Access-Control-Allow-Origin": new URL(context.request.url).origin
    });
    for (const name of ["Content-Range", "Accept-Ranges", "Content-Length"]) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }

    if (isManifest) {
      let body = await upstream.text();
      const proxyUrl = absolute => "/api/canal?u=" + encodeURIComponent(absolute);
      body = body.split(/\r?\n/).map(line => {
        const trimmed = line.trim();
        if (!trimmed) return line;
        if (trimmed.startsWith("#")) {
          return line.replace(/URI="([^"]+)"/g, (_match, uri) => {
            try {
              const absolute = new URL(uri, finalUrl).toString();
              const parsed = new URL(absolute);
              if (parsed.hostname !== base.hostname || parsed.protocol !== base.protocol || parsed.port !== base.port) return 'URI=""';
              return 'URI="' + proxyUrl(absolute) + '"';
            } catch { return 'URI=""'; }
          });
        }
        try {
          const absolute = new URL(trimmed, finalUrl).toString();
          const parsed = new URL(absolute);
          if (parsed.hostname !== base.hostname || parsed.protocol !== base.protocol || parsed.port !== base.port) return "";
          return proxyUrl(absolute);
        } catch { return ""; }
      }).join("\n");
      responseHeaders.set("Content-Type", "application/vnd.apple.mpegurl; charset=utf-8");
      return new Response(body, { status: 200, headers: responseHeaders });
    }

    responseHeaders.set("Content-Type", contentType || "application/octet-stream");
    return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
  } catch {
    return jsonError("Não foi possível acessar a transmissão neste momento.", 502);
  }
}
