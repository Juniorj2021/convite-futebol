async function eventDateKey() {
  const base = "https://reminiscent-oyster-516.convex.site";
  try { const r = await fetch(base + "/evento"); const d = await r.json(); if (r.ok && d.eventDate) return d.eventDate; } catch {}
  const zone="America/Sao_Paulo";
  const parts=new Intl.DateTimeFormat("en-US",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date());
  const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));
  const today=new Date(Date.UTC(+p.year,+p.month-1,+p.day)), now=Number(p.hour)*60+Number(p.minute);
  const schedules=[{day:1,minutes:1140},{day:4,minutes:1140}];
  for(let offset=0;offset<=7;offset++){const d=new Date(today);d.setUTCDate(d.getUTCDate()+offset);const q=schedules.find(x=>x.day===d.getUTCDay());if(!q)continue;if(offset===0&&now>=q.minutes+300)continue;return d.toISOString().slice(0,10);}
  throw new Error("Não foi possível calcular a data do próximo futebol.");
}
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
  const { request } = context;
  const eventDate = await eventDateKey();
  const baseUrl = "https://reminiscent-oyster-516.convex.site";
  const endpoint = `${baseUrl}/confirmacoes`;

  try {
    if (request.method === "GET") {
      const requestedDate = new URL(request.url).searchParams.get("eventDate") || eventDate;
      const response = await fetch(`${endpoint}?eventDate=${encodeURIComponent(requestedDate)}`, {
        headers: { "Accept": "application/json" },
      });
      const data = await response.json();
      return json(data, response.status);
    }

    if (request.method === "POST" || request.method === "DELETE") {
      let body;
      try { body = await request.json(); } catch {
        return json({ error: "Envie dados válidos." }, 400);
      }

      const name = String(body?.name || "").trim().replace(/\s+/g, " ");
      if (name.length < 2 || name.length > 70) {
        return json({ error: "Informe seu nome (de 2 a 70 caracteres)." }, 400);
      }

      const payload = { ...body, eventDate: body?.eventDate || eventDate, name };
      const response = await fetch(endpoint, {
        method: request.method,
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      return json(data, response.status);
    }

    return json({ error: "Método não permitido." }, 405);
  } catch {
    return json({ error: "Não foi possível acessar o serviço de confirmações. Tente novamente." }, 502);
  }
}
