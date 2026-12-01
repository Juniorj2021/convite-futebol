function jsonError(message, status) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { "Content-Type": "application/json; charset=UTF-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}

function isSafeStreamUrl(url) {
  if (!["http:", "https:"].includes(url.protocol) || !url.hostname || url.username || url.password) return false;
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) return false;
  const parts = host.split(".");
  if (parts.length === 4 && parts.every(part => /^\d+$/.test(part))) {
    const octets = parts.map(Number);
    if (octets.some(n => n > 255)) return false;
    const [a, b] = octets;
    if (a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
        (a === 100 && b >= 64 && b <= 127)) return false;
  }
  return true;
}

function toBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "");
}
function fromBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  return Uint8Array.from(atob(padded), character => character.charCodeAt(0));
}
async function encryptionKey(secret) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", digest, "AES-GCM", false, ["encrypt", "decrypt"]);
}
async function sealUrl(url, secret) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await encryptionKey(secret);
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(url));
  const combined = new Uint8Array(iv.length + encrypted.byteLength);
  combined.set(iv);
  combined.set(new Uint8Array(encrypted), iv.length);
  return toBase64Url(combined);
}
async function openUrl(token, secret) {
  const combined = fromBase64Url(token);
  if (combined.length < 29) throw new Error("invalid token");
  const iv = combined.slice(0, 12);
  const encrypted = combined.slice(12);
  const key = await encryptionKey(secret);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, encrypted);
  return new TextDecoder().decode(plain);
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

  const token = new URL(context.request.url).searchParams.get("u");
  let target = base;
  if (token) {
    try {
      target = new URL(await openUrl(token, configured));
    } catch {
      return jsonError("Recurso de transmissão inválido.", 400);
    }
    if (!isSafeStreamUrl(target)) {
      return jsonError("Recurso de transmissão não autorizado.", 403);
    }
  }

  try {
    const headers = new Headers({
      "Accept": context.request.headers.get("Accept") || "*/*",
      "User-Agent": context.request.headers.get("User-Agent") || "Mozilla/5.0"
    });
    const range = context.request.headers.get("Range");
    if (range) headers.set("Range", range);
    const upstream = await fetch(target.toString(), { method: "GET", headers, redirect: "follow" });
    const finalUrl = new URL(upstream.url || target.toString());
    if (!isSafeStreamUrl(finalUrl)) {
      return jsonError("O servidor de destino da transmissão não é permitido.", 502);
    }
    if (!upstream.ok) return jsonError("A origem não disponibilizou este conteúdo (" + upstream.status + ").", 502);

    const contentType = upstream.headers.get("Content-Type") || "";
    const isManifest = /mpegurl/i.test(contentType) || finalUrl.pathname.toLowerCase().endsWith(".m3u8");
    const responseHeaders = new Headers({
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Access-Control-Allow-Origin": new URL(context.request.url).origin
    });

    if (isManifest) {
      let body = await upstream.text();
      const proxyUrl = async absolute => "/api/canal?u=" + encodeURIComponent(await sealUrl(absolute, configured));
      const lines = body.split(/\r?\n/);
      const rewritten = await Promise.all(lines.map(async line => {
        const trimmed = line.trim();
        if (!trimmed) return line;
        if (trimmed.startsWith("#")) {
          const matches = [...line.matchAll(/URI="([^"]+)"/g)];
          let result = line;
          for (const match of matches) {
            try {
              const absolute = new URL(match[1], finalUrl).toString();
              const parsed = new URL(absolute);
              if (!isSafeStreamUrl(parsed)) {
                result = result.replace(match[0], 'URI=""');
              } else {
                result = result.replace(match[0], 'URI="' + await proxyUrl(absolute) + '"');
              }
            } catch { result = result.replace(match[0], 'URI=""'); }
          }
          return result;
        }
        try {
          const absolute = new URL(trimmed, finalUrl).toString();
          const parsed = new URL(absolute);
          if (!isSafeStreamUrl(parsed)) return "";
          return await proxyUrl(absolute);
        } catch { return ""; }
      }));
      responseHeaders.set("Content-Type", "application/vnd.apple.mpegurl; charset=utf-8");
      return new Response(rewritten.join("\n"), { status: 200, headers: responseHeaders });
    }

    for (const name of ["Content-Range", "Accept-Ranges", "Content-Length"]) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    responseHeaders.set("Content-Type", contentType || "application/octet-stream");
    return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
  } catch {
    return jsonError("Não foi possível acessar a transmissão neste momento.", 502);
  }
}
