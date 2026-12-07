const OG_IMAGE = "https://alquilatucancha-public.s3.sa-east-1.amazonaws.com/production/public/clubs/bg/bg_default.jpeg";

async function nextEvent() {
  const zone = "America/Sao_Paulo";
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).formatToParts(new Date());
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  const today = new Date(Date.UTC(+p.year, +p.month - 1, +p.day));
  const nowMinutes = Number(p.hour) * 60 + Number(p.minute);
  const schedules = [
    { day: 1, minutes: 19 * 60, time: "19:00", session: "SEGUNDA À NOITE" },
    { day: 4, minutes: 19 * 60, time: "19:00", session: "QUINTA À NOITE" }
  ];
  try {
    const response = await fetch("https://reminiscent-oyster-516.convex.site/evento");
    const configured = await response.json();
    if (response.ok && configured.eventDate) {
      const candidate = new Date(configured.eventDate + "T12:00:00Z");
      const date = new Intl.DateTimeFormat("pt-BR", {timeZone:"UTC",weekday:"long",day:"2-digit",month:"long",year:"numeric"}).format(candidate);
      return {eventDate:configured.eventDate,time:configured.time || "19:00",session:"FUTEBOL EXTRAORDINÁRIO",label:"EVENTO ESPECIAL",date,manual:true};
    }
  } catch {}
  for (let offset = 0; offset <= 7; offset++) {
    const candidate = new Date(today);
    candidate.setUTCDate(candidate.getUTCDate() + offset);
    const schedule = schedules.find(item => item.day === candidate.getUTCDay());
    if (!schedule) continue;
    // Mantém o evento atual selecionado durante as 5 horas em que a lista continua aberta.
    if (offset === 0 && nowMinutes >= schedule.minutes + 300) continue;
    const eventDate = candidate.toISOString().slice(0, 10);
    const label = offset === 0 ? "JOGO DE HOJE" : offset === 1 ? "É AMANHÃ" : "PRÓXIMO JOGO";
    const date = new Intl.DateTimeFormat("pt-BR", {
      timeZone: "UTC", weekday: "long", day: "2-digit", month: "long", year: "numeric"
    }).format(candidate);
    return { eventDate, time: schedule.time, session: schedule.session, label, date };
  }
  throw new Error("Não foi possível calcular o próximo futebol.");
}
function upcomingScheduleEvents() {
  const zone = "America/Sao_Paulo";
  const parts = new Intl.DateTimeFormat("en-US", {timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date());
  const p = Object.fromEntries(parts.map(x => [x.type,x.value]));
  const today = new Date(Date.UTC(+p.year,+p.month-1,+p.day));
  const nowMinutes = Number(p.hour)*60+Number(p.minute);
  const schedules = [{day:1,minutes:1140,time:"19:00",session:"SEGUNDA À NOITE",short:"SEGUNDA"},{day:4,minutes:1140,time:"19:00",session:"QUINTA À NOITE",short:"QUINTA"}];
  const events=[];
  for(let offset=0;offset<=8 && events.length<2;offset++){
    const d=new Date(today);d.setUTCDate(d.getUTCDate()+offset);
    const schedule=schedules.find(x=>x.day===d.getUTCDay());
    if(!schedule)continue;
    if(offset===0 && nowMinutes>=schedule.minutes+300)continue;
    const eventDate=d.toISOString().slice(0,10);
    const date=new Intl.DateTimeFormat("pt-BR",{timeZone:"UTC",weekday:"long",day:"2-digit",month:"long",year:"numeric"}).format(d);
    events.push({eventDate,time:schedule.time,session:schedule.session,short:schedule.short,date});
  }
  return events;
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
export async function onRequest(context) {
  const event = await nextEvent();
  const scheduleEvents = event.manual ? [] : upcomingScheduleEvents();
  const date = event.date;
  const desc = `${event.label} ${date}, às ${event.time}, no Campo do Corujão. Obrigatório o uso do colete ou de camisas nas cores do colete.`;
  const canonical = new URL(context.request.url).origin + "/";
  const html = `<!doctype html>
<html lang="pt-BR"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=2"><link rel="icon" type="image/png" sizes="180x180" href="/apple-touch-icon.png?v=5"><meta name="theme-color" content="#071a33"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Futebol">
<title>PRÓXIMO FUTEBOL | Campo do Corujão</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="website"><meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="Futebol no Campo do Corujão">
<meta property="og:title" content="PRÓXIMO FUTEBOL"><meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${OG_IMAGE}"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1000"><meta property="og:image:height" content="667"><meta property="og:image:alt" content="Campo de futebol com gramado verde e arquibancadas">
<meta property="og:url" content="${esc(canonical)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="PRÓXIMO FUTEBOL">
<meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${OG_IMAGE}">
<meta name="theme-color" content="#071a33">
<style>
*{box-sizing:border-box}body{margin:0;background:#071a33;color:#fff;font-family:Arial,Helvetica,sans-serif;min-height:100vh;display:grid;place-items:center;padding:24px}
main{width:min(100%,620px);overflow:hidden;border-radius:22px;background:#102b4d;box-shadow:0 20px 60px #0006}
 .hero{position:relative;min-height:250px;background:linear-gradient(0deg,#071a33ee,#071a3330);display:flex;align-items:end;padding:28px;isolation:isolate;overflow:hidden}.hero-photo{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center;z-index:-1}
.tag{display:inline-block;background:#b8f34a;color:#102b13;font-size:12px;font-weight:800;letter-spacing:1.5px;padding:8px 12px;border-radius:30px;margin-bottom:12px}
h1{font-size:clamp(34px,8vw,54px);line-height:.98;margin:0;font-weight:900;letter-spacing:-1.5px}
.content{padding:28px}.date{color:#b8f34a;font-weight:800;font-size:18px;text-transform:capitalize;margin:0 0 22px}
.details{display:grid;grid-template-columns:auto minmax(0,1fr);gap:12px 22px;align-items:center;margin-bottom:12px}.detail{display:flex;gap:10px;align-items:center;font-size:16px;min-width:0}.detail .time-line{min-width:0;flex-wrap:wrap}.detail strong{white-space:nowrap}.event-status[hidden]{display:none}.event-status{margin:0 0 12px;padding:6px 9px;border-radius:9px;background:#ffffff0d;border:1px solid #ffffff26;text-align:center;font-weight:900;font-size:12px;line-height:1.15;letter-spacing:.2px;color:#ffd2ca}.event-status.confirmed{color:#b8f34a;border-color:#b8f34a66;background:#b8f34a12}.time-line{display:flex;flex-direction:column;align-items:flex-start;gap:5px;min-width:0}.detail-value{display:flex;align-items:center;gap:8px;min-width:0;overflow-wrap:anywhere}.edit-time{flex:0 0 30px;min-width:30px;width:30px;height:30px;margin:0;padding:0;border:1px solid #7890aa;border-radius:8px;background:#ffffff16;color:#b8f34a;font-size:16px;line-height:1}.symbol{width:38px;height:38px;display:grid;place-items:center;border-radius:12px;background:#ffffff14;font-size:19px;flex:none}
.notice{border-left:4px solid #b8f34a;background:#ffffff0d;padding:15px 16px;border-radius:0 12px 12px 0;line-height:1.5;margin:22px 0 26px}
/* Aviso em uma única linha, com fonte adaptável à largura da tela */
.notice{white-space:normal;padding-left:8px;padding-right:8px;line-height:1.25}
.notice strong{display:block;margin:0 0 3px}
.notice-message{display:block;width:100%;text-align:left;white-space:nowrap;font-size:clamp(11px,3.1vw,16px);line-height:1.25}
.form-title{font-size:20px;margin:0 0 12px}.name-input{width:100%;padding:16px;border:1px solid #68809b;border-radius:12px;background:#fff;color:#102b4d;font-size:17px;outline:none}.name-input:focus{border-color:#b8f34a;box-shadow:0 0 0 3px #b8f34a33}
button{width:100%;border:0;cursor:pointer;text-align:center;background:#b8f34a;color:#102b13;font-weight:900;font-size:17px;padding:17px 20px;border-radius:12px;margin-top:12px}
button:disabled{opacity:.65;cursor:wait}
/* Botões de sorteio aguardando jogadores: não usar cursor de carregamento */
.teams-draw:disabled,.teams-draw-new:disabled{cursor:not-allowed}.status{min-height:22px;color:#d7e6f6;font-size:14px;margin:10px 0 0}
.participants{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 22px;padding:14px 16px;background:#0b2340;border:1px solid #ffffff26;border-radius:12px}.count{color:#b8f34a;font-weight:800;margin:0}.participants-toggle{width:auto;flex:none;margin:0;background:#ffffff16;color:#fff;border:1px solid #7890aa;padding:11px 14px;font-size:13px}.participants-screen{position:fixed;inset:0;z-index:20;background:#041225f2;display:flex;justify-content:center;align-items:flex-start;padding:24px 16px;overflow-y:auto}.participants-screen[hidden]{display:none}.draw-screen{position:fixed;inset:0;z-index:22;background:#041225f5;display:flex;justify-content:center;align-items:flex-start;padding:24px 16px;overflow-y:auto}.draw-screen[hidden]{display:none}.draw-panel{width:min(100%,580px);max-height:calc(100vh - 48px);overflow-y:auto;padding:20px;background:linear-gradient(160deg,#15385f,#102b4d 55%);border:1px solid #ffffff35;border-radius:18px;box-shadow:0 20px 60px #0009}.draw-panel{padding:8px}.draw-panel .participants-header{margin:0!important;padding:0;gap:6px}.draw-panel .participants-header h2{font-size:16px;line-height:1.1;margin:0}.draw-panel .participants-close{padding:5px 8px}.draw-panel .teams-result{margin:-4px 0 0!important;padding:3px 5px}.draw-panel .teams-result h3{margin:0 0 2px;font-size:13px;line-height:1.1}.draw-panel .team-group{padding:4px 0}.draw-panel .team-group strong{margin-bottom:2px;font-size:13px}.draw-panel .team-members{gap:1px;padding-left:19px;font-size:13px}.draw-panel .teams-draw-new,.draw-panel .draw-back,.draw-panel .team-adjust-btn{margin-top:5px;padding:9px 10px}
.teams-undo-icon{display:block;width:30px;height:30px;min-width:30px;margin:7px 0 0 auto;padding:0;border:0;border-radius:50%;background:#ffffff12;color:#d7e6f6;font-size:23px;font-weight:400;line-height:1;opacity:.72}.teams-undo-icon:hover,.teams-undo-icon:active{background:#ffffff20;color:#fff;opacity:1}.teams-undo-icon:disabled{cursor:wait;opacity:.5}
.team-members li{touch-action:pan-y}.team-adjust-active .team-members li{padding:5px 7px;margin:2px 0;border:1px dashed #b8f34a55;border-radius:7px;background:#ffffff0b;cursor:grab;touch-action:none}.team-adjust-active .team-members li.player-being-dragged{opacity:.45}
.team-adjust-active .team-members li{cursor:pointer;-webkit-tap-highlight-color:transparent}.team-adjust-active .team-members li.player-selected{background:#b8f34a!important;color:#102b13!important;border:1px solid #b8f34a!important;border-radius:7px;font-weight:900;box-shadow:0 0 0 2px #b8f34a55}.team-adjust-active .team-group{cursor:pointer}.team-adjust-active .team-group.drop-target{background:#b8f34a20;border-color:#b8f34a}.team-adjust-active .team-group{border:1px dashed #b8f34a55;border-radius:9px;padding:6px}.team-adjust-active .team-group.drop-target{background:#b8f34a20;border-color:#b8f34a}.team-adjust-note{font-size:12px;color:#d7e6f6;margin:4px 0;text-align:center}.draw-back{background:#ffffff16;color:#fff;border:1px solid #7890aa;font-size:13px;padding:12px 14px}.participants-panel{width:min(100%,580px);max-height:calc(100vh - 48px);overflow-y:auto;padding:20px 20px 12px;background:#102b4d;border:1px solid #7890aa;border-radius:18px;box-shadow:0 20px 60px #0009}.participants-panel .teams-draw{margin-top:28px}.participants-panel h2{font-size:22px;margin:0}.participants-header{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:18px}.participants-close{width:auto;margin:0;padding:9px 12px;background:#ffffff16;color:#fff;border:1px solid #7890aa;font-size:13px}.names{list-style:decimal;margin:0;padding-left:28px;display:grid;gap:8px}.names li{padding:0 0 0 4px;overflow-wrap:anywhere}.participant-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;background:#ffffff0d;border-radius:9px}.person-name{overflow-wrap:anywhere}.cancel-button{width:auto;flex:none;margin:0;padding:8px 10px;border:1px solid #ffb4a8;background:transparent;color:#ffd2ca;font-size:12px;border-radius:8px}.empty{color:#c4d2e1;font-size:14px}.cancel-status{min-height:18px;color:#ffd2ca;font-size:13px;margin:12px 0 0}
.event-picker{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin:0 0 13px}.event-choice{margin:0;padding:10px 8px;background:#ffffff12;border:1px solid #7890aa;color:#fff;border-radius:10px;font-size:13px;font-weight:900}.event-choice small{display:block;margin-top:3px;font-size:10px;font-weight:600;color:#c4d2e1;text-transform:capitalize}.event-choice.active{background:#b8f34a;color:#102b13;border-color:#b8f34a}.event-choice.active small{color:#24451b}@media(max-width:380px){.event-picker{gap:6px}.event-choice{padding:9px 5px;font-size:12px}}.date-line{display:flex;align-items:center;gap:8px}.date-line .date{flex:1;margin-bottom:12px}.date-reset{width:100%;margin-top:8px;background:#ffffff16;color:#fff;border:1px solid #7890aa;font-size:12px;padding:10px}.schedule-editor{margin:-8px 0 22px;padding:14px;background:#0b2340;border:1px solid #ffffff26;border-radius:12px}.schedule-editor[hidden]{display:none}.schedule-title{font-weight:800;color:#b8f34a;margin:0 0 10px}.schedule-editor-header{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}.schedule-editor-header .schedule-title{margin:0}.schedule-close{width:30px;height:30px;min-width:30px;margin:0;padding:0;display:grid;place-items:center;background:transparent!important;color:#d7e6f6;border:0!important;border-radius:0;box-shadow:none!important;font-size:22px;line-height:1}.schedule-close:hover,.schedule-close:active{background:transparent!important;color:#b8f34a}.schedule-controls{display:flex;gap:8px;align-items:center}.schedule-controls input{min-width:0;flex:1;padding:11px;border:1px solid #68809b;border-radius:9px;font-size:16px}.schedule-controls button{width:auto;margin:0;padding:11px 14px;font-size:13px}.schedule-status{font-size:13px;color:#d7e6f6;margin:8px 0 0}.foot{text-align:center;color:#b7c6d8;font-size:12px;margin-top:18px}
#enable-push{background:#d7e8ff;color:#102b4d;border:1px solid #9bb9d8;font-size:13px;padding:11px 14px;margin-top:16px}
#push-help{color:#b7c6d8;font-size:11px;line-height:1.35;text-align:center;margin:7px 0 0}

/* Refinamento visual: painel principal e lista de participantes */
.details{gap:14px;margin-bottom:16px}
.detail{padding:12px;background:linear-gradient(135deg,#ffffff12,#ffffff08);border:1px solid #ffffff20;border-radius:14px;min-height:66px}
.detail .time-line{gap:6px}
.detail strong{color:#b8c8d9;font-size:12px;letter-spacing:.35px;text-transform:uppercase}
.detail-value{font-weight:800;color:#fff}
.symbol{background:#b8f34a1c;color:#b8f34a;border:1px solid #b8f34a35}
.event-status{box-shadow:inset 0 1px #ffffff0c}
.participants{background:linear-gradient(135deg,#17385e,#0b2340);border:1px solid #ffffff30;box-shadow:0 8px 20px #0002}
.count{font-size:15px;letter-spacing:.1px}
.participants-toggle{font-weight:800;letter-spacing:.35px;transition:background .15s ease,border-color .15s ease}
.participants-toggle:hover{background:#ffffff25;border-color:#b8f34a}
.participants-panel{background:linear-gradient(160deg,#15385f,#102b4d 55%);border-color:#ffffff35}
.participants-panel h2{font-weight:900;letter-spacing:-.35px}
.names{gap:9px;padding-left:30px}
.names li{padding-left:5px}
.names li::marker{color:#b8f34a;font-weight:900}
.participant-row{min-height:48px;padding:10px 12px;background:#ffffff12;border:1px solid #ffffff12;border-radius:11px;transition:background .15s ease}
.participant-row:hover{background:#ffffff19}
.person-name{font-weight:700;line-height:1.3}
.cancel-button{font-weight:800;letter-spacing:.15px;transition:background .15s ease,border-color .15s ease}
.cancel-button:hover{background:#ffb4a81a;border-color:#ffd2ca}
@media (max-width:600px){
  body{padding:0;place-items:start center;min-height:100svh}
  .details{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px 12px}.detail{min-width:0;gap:6px}.detail .time-line{min-width:0}.detail-value{white-space:nowrap;font-size:clamp(11px,3.1vw,14px);gap:3px}.symbol{width:29px;height:29px;flex:0 0 29px}.edit-time{flex:0 0 25px;min-width:25px;width:25px;height:25px}
  .detail{font-size:15px}
  main{width:100%;border-radius:0;min-height:100svh}
  .hero{min-height:clamp(135px,21svh,175px);padding:18px}
  .content{padding:16px 18px}
  .date{font-size:16px;margin:0 0 13px}
  .details{gap:9px;margin-bottom:12px}
  .detail{font-size:clamp(13px,3.5vw,15px);align-items:center;gap:7px;padding:9px 8px;min-height:58px}.detail .time-line{gap:4px;flex-wrap:nowrap}.detail strong{font-size:10px;white-space:normal}.detail-value{gap:3px;font-size:clamp(11px,3.1vw,14px)}.edit-time{flex:0 0 25px;min-width:25px;width:25px}
  .symbol{width:29px;height:29px;border-radius:9px;font-size:15px;flex:0 0 29px}.edit-time{width:25px;height:25px;font-size:13px}.event-status{font-size:11px;padding:7px 9px;margin:0 0 13px}
  .count{font-size:13px}
  .participant-row{min-height:45px;padding:9px 10px}
  .notice{padding:12px 14px;margin:13px 0 16px;font-size:13px;line-height:1.45}.participants{align-items:center;padding:10px 12px;gap:10px;margin:0 0 14px}
  .count{font-size:13px;line-height:1.35}
  .participants-toggle{padding:9px 11px;font-size:12px}.form-title{font-size:18px;margin:0 0 9px}.name-input{font-size:16px;padding:13px}button{font-size:14px;padding:13px 14px;margin-top:10px}.status{font-size:13px;min-height:18px;margin:8px 0 0}.foot{font-size:11px;margin-top:12px}
  .participants-screen{padding:12px}
  .participants-panel{max-height:calc(100dvh - 24px);padding:16px}
  .participants-header{align-items:flex-start}
  .participants-panel h2{font-size:19px}
  .schedule-controls{flex-wrap:wrap}
  .schedule-controls input{flex:1 1 150px}
}
@media (max-width:380px){
  body{padding:0}
  main{border-radius:0;min-height:100svh}
  .hero{min-height:130px;padding:16px}
  .content{padding:13px 15px}
  .participants{flex-wrap:nowrap}
  .count{flex:1 1 auto}
  .participants-toggle{width:auto}
  .detail{gap:5px;padding:8px 6px}
  .edit-time{flex:0 0 23px;min-width:23px;width:23px;height:23px}
  .participant-row{padding:8px;gap:6px}
  .cancel-button{padding:8px;font-size:11px}
}

/* Correções de encaixe no celular: evita transbordamento do lápis e reduz a altura do painel */
.detail-value{flex:1 1 auto;min-width:0}
.detail-value>span:first-child{min-width:0;overflow-wrap:anywhere}
.edit-time{flex:0 0 25px}
@media (max-width:600px){
  .detail-value{white-space:normal}
  .detail-value>span:first-child{flex:1 1 auto;line-height:1.2}
  .edit-time{flex:0 0 23px;min-width:23px;width:23px;height:23px}
  .hero{min-height:clamp(180px,28svh,225px);padding:18px}
  .content{padding:11px 16px}
  .date{font-size:15px;margin:0 0 9px}
  .details{gap:8px;margin-bottom:9px}
  .detail{min-height:50px;padding:7px 7px;gap:5px}
  .detail .time-line{gap:3px}
  .detail strong{font-size:9px}
  .detail-value{font-size:clamp(10px,2.9vw,13px);gap:3px}
  .symbol{width:26px;height:26px;flex:0 0 26px;font-size:14px}
  .event-status{padding:7px 9px;margin-bottom:9px;font-size:12px}
  .notice{padding:9px 11px;margin:9px 0 11px;font-size:12px;line-height:1.35}
  .participants{padding:8px 10px;margin-bottom:10px}
  .participants-toggle{padding:8px 10px;font-size:11px}
  .form-title{font-size:16px;margin-bottom:7px}
  .name-input{padding:10px;font-size:15px}
  #submit-button{padding:10px 12px;margin-top:7px}
  .status{min-height:15px;margin-top:5px;font-size:12px}
  .foot{margin-top:7px;font-size:10px}
}
@media (max-width:600px) and (max-height:720px){
  .hero{min-height:clamp(155px,24svh,185px)}
  .content{padding-top:9px;padding-bottom:8px}
  .date{margin-bottom:7px}
  .notice{margin-top:7px;margin-bottom:8px}
  .participants{margin-bottom:8px}
  .foot{margin-top:5px}
}
@media (max-width:600px) and (orientation:landscape){
  body{padding:10px}
  .hero{min-height:160px}
}

/* Lista de participantes: linhas mais compactas e ação de retirada sem contorno */
.names{display:block;list-style:decimal;padding-left:30px;margin:0}
.names li{padding:0;border:0}
.names li::marker{color:#b8f34a;font-weight:900}
.participant-row{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:34px;padding:3px 2px;background:transparent;border:0;border-radius:0}
/* Remove o realce azul de toque/seleção ao tocar no nome */
.participant-row,.participant-row *{-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
.participant-row:hover,.participant-row:active,.participant-row:focus,.participant-row:focus-within{background:transparent!important;outline:none!important;box-shadow:none!important}
.participant-row::before,.participant-row::after{background:transparent!important}
.participant-row *::selection,.participant-row::selection{background:transparent!important;color:inherit!important}
.participant-row,.participant-row *{-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none}
.participant-row:active,.participant-row:focus,.participant-row:focus-within{background:transparent;outline:none}
.participant-row ::selection{background:transparent;color:inherit}
.person-name{flex:1 1 auto;min-width:0;font-size:14px;font-weight:700;line-height:1.2}
.cancel-button{padding:5px 8px;font-size:11px;border:0;border-radius:6px;background:#ffffff12;color:#ffd2ca}
@media(max-width:600px){
  .participants-panel{padding:15px}
  .names{padding-left:26px}
  .participant-row{min-height:31px;padding:2px 2px;gap:6px}
  .person-name{font-size:13px}
}
@media (min-width:601px) and (max-height:850px){
  body{padding:10px}
  .hero{min-height:190px;padding:20px}
  .content{padding:17px 22px}
  .date{font-size:16px;margin-bottom:11px}
  .details{gap:9px;margin-bottom:9px}
  .detail{min-height:52px;padding:8px 10px}
  .event-status{margin-bottom:9px;padding:6px 9px;font-size:12px}
  .notice{padding:10px 12px;margin:11px 0 13px;line-height:1.35;font-size:13px}
  .participants{padding:10px 12px;margin-bottom:12px}
  .form-title{font-size:18px;margin-bottom:8px}
  .name-input{padding:12px}
  #submit-button{padding:12px 14px;margin-top:8px}
  .status{min-height:16px;margin-top:6px}
  .foot{margin-top:9px}
}

/* Rodapé fixado no final do painel em telas grandes e celulares */
main{min-height:calc(100svh - 48px);display:flex;flex-direction:column}
.content{flex:1;display:flex;flex-direction:column}
.foot{margin-top:auto;padding-top:22px;padding-bottom:2px}
@media(max-width:600px){
  main{min-height:100svh}
  .content{flex:1}
  .foot{padding-top:20px;padding-bottom:5px}
}

/* Encaixe compacto no desktop: mantém o aviso de confirmação sem criar rolagem */
@media (min-width:601px) and (max-height:900px){
  body{min-height:100svh;padding:0}
  main{height:100svh;min-height:0}
  .hero{min-height:145px;padding:16px 22px}
  .tag{margin-bottom:7px;padding:6px 10px}
  h1{font-size:42px}
  .weekly-schedule{margin-top:6px}
  .content{padding:9px 20px 7px}
  .date{font-size:15px;margin:0 0 6px}
  .details{gap:7px;margin-bottom:7px}
  .detail{min-height:44px;padding:6px 9px}
  .symbol{width:30px;height:30px;border-radius:9px;font-size:16px}
  .event-status{font-size:11px;padding:5px 8px;margin:0 0 7px}
  .notice{font-size:12px;line-height:1.25;padding:7px 10px;margin:7px 0 8px}
  .participants{padding:7px 10px;margin-bottom:8px}
  .count{font-size:13px}
  .participants-toggle{padding:8px 11px;font-size:11px}
  .form-title{font-size:16px;margin:0 0 6px}
  .name-input{font-size:15px;padding:9px 12px}
  #submit-button{font-size:13px;padding:9px 12px;margin-top:6px}
  .status{font-size:11px;min-height:13px;margin-top:4px}
  .foot{font-size:10px;padding-top:8px;padding-bottom:0}
}

.edit-time{border:0;background:transparent;color:#b7c6d8;box-shadow:none}
.edit-time:hover,.edit-time:focus{border:0;background:#ffffff0a;outline:none;box-shadow:none}
/* Ajuste fino: aproveita o espaço sob o status de confirmação no desktop */
@media (min-width:601px){
  body{min-height:100dvh;height:100dvh;padding:0;overflow-y:hidden}
  main{height:100dvh;min-height:0;max-height:100dvh}
  .content{min-height:0;padding-bottom:4px}
  .event-status{margin-bottom:2px;padding-top:4px;padding-bottom:4px}
  .notice{margin-top:3px;margin-bottom:5px;padding-top:6px;padding-bottom:6px}
  .participants{margin-bottom:5px;padding-top:6px;padding-bottom:6px}
  .form-title{margin-bottom:4px}
  .name-input{padding-top:8px;padding-bottom:8px}
  #submit-button{padding-top:8px;padding-bottom:8px;margin-top:5px}
  .status{min-height:10px;margin-top:2px}
  .foot{padding-top:4px;padding-bottom:0}
}
@media (min-width:601px) and (max-height:900px){
  .hero{min-height:135px;padding-top:12px;padding-bottom:12px}
  .content{padding-top:6px}
  .date{margin-bottom:4px}
  .details{gap:5px;margin-bottom:5px}
  .detail{min-height:40px;padding:5px 8px}
}

/* Confirmação personalizada para exclusão de jogador */

.teams-draw{margin:16px 0 0;background:#b8f34a;color:#102b13}\n
.teams-draw-new{margin:9px 0 0;background:#7dd3fc;color:#082f49;width:100%}.teams-draw-new[hidden]{display:none}.draw-batch-heading{margin:14px 0 4px;padding-top:10px;border-top:1px solid #ffffff25;color:#d7e6f6;font-size:13px;letter-spacing:.5px}
.teams-result{margin-top:14px;padding:14px;background:#0b2340;border:1px solid #ffffff26;border-radius:12px}
.teams-result[hidden]{display:none}
.teams-result h3{margin:0 0 9px;color:#b8f34a;font-size:16px}
.team-group{padding:10px 0;border-bottom:1px solid #ffffff20}
.team-group:last-child{border-bottom:0}
.team-group strong{display:block;margin-bottom:7px;color:#b8f34a}
.team-members{margin:0;padding-left:22px;display:grid;gap:5px}
.team-reserves strong{color:#ffd27a}

.remove-confirm-overlay{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;padding:20px;background:#020b18d9;backdrop-filter:blur(5px)}
.remove-confirm-card{width:min(100%,390px);padding:25px 22px 20px;border:1px solid #7890aa;border-radius:20px;background:linear-gradient(155deg,#17385e,#0b1f39);box-shadow:0 24px 70px #000b;text-align:center;color:#fff}
.remove-confirm-icon{width:54px;height:54px;margin:0 auto 14px;display:grid;place-items:center;border-radius:16px;background:#ffb4a81c;border:1px solid #ffb4a855;font-size:27px}
.remove-confirm-card h3{margin:0 0 9px;font-size:21px;font-weight:900}
.remove-confirm-card p{margin:0;color:#d7e6f6;font-size:14px;line-height:1.5;overflow-wrap:anywhere}
.remove-confirm-name{display:block;margin:8px 0 0;color:#b8f34a;font-weight:900}
.remove-confirm-actions{display:flex;gap:10px;margin-top:22px}
.remove-confirm-actions button{flex:1;width:auto;margin:0;padding:13px 10px;border-radius:10px;font-size:13px}
.remove-confirm-keep{background:#ffffff16;color:#fff;border:1px solid #7890aa}
.remove-confirm-delete{background:#d95b55;color:#fff;border:1px solid #ffb4a8}

/* Espaçamento vertical uniforme do status entre detalhes e aviso */
.details{margin-bottom:10px!important}
.event-status{margin:0 0 10px!important}
.notice{margin:0 0 26px!important}

.arrival-control{display:flex;align-items:center;gap:6px;flex:0 0 auto;color:#d7e6f6;font-size:11px;font-weight:800;white-space:nowrap}
.arrival-control input{width:17px;height:17px;accent-color:#b8f34a;margin:0}
.arrival-control.arrived{color:#b8f34a}
.arrival-control span{cursor:pointer}
.arrival-count{color:#b8f34a;font-size:12px;font-weight:800;margin:0 0 10px}
@media(max-width:600px){.arrival-control{font-size:10px;gap:4px}.arrival-control input{width:16px;height:16px}}
/* Botão próximo à borda inferior, com respiro visual */
.participants-panel{display:block;min-height:0;padding-bottom:14px!important}
.participants-panel .cancel-status{min-height:0;margin:8px 0 0}
.participants-panel .cancel-status:empty{display:none}
.participants-panel .teams-draw{display:block;margin:28px 0 0!important}

/* Abertura animada do Convite Futebol */
#football-intro{position:fixed;inset:0;z-index:10000;display:grid;place-items:center;overflow:hidden;background:radial-gradient(ellipse at 50% 62%,#17436b 0%,#0b2748 42%,#06152b 100%);opacity:1;visibility:visible}
#football-intro::before,#football-intro::after{content:"";position:absolute;top:-28%;width:22%;height:85%;background:linear-gradient(180deg,#d9f3ff00,#b8f34a20 48%,#d9f3ff00);filter:blur(15px);transform:rotate(28deg);animation:intro-beam 1.9s ease-in-out both}
#football-intro::before{left:12%;animation-delay:.08s}
#football-intro::after{right:12%;transform:rotate(-28deg);animation-delay:.2s}
#football-intro .intro-lights{position:absolute;inset:0;background:radial-gradient(ellipse at 12% 12%,#e6f8ff55 0,transparent 19%),radial-gradient(ellipse at 88% 12%,#e6f8ff44 0,transparent 19%);opacity:.8}
#football-intro .intro-pitch{position:absolute;left:-15%;right:-15%;bottom:-32%;height:62%;border:2px solid #b8f34a35;border-radius:50% 50% 0 0/28% 28% 0 0;transform:perspective(260px) rotateX(24deg);background:repeating-linear-gradient(90deg,#b8f34a08 0 2px,transparent 2px 78px);box-shadow:0 -12px 65px #b8f34a12}
#football-intro .intro-center{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;gap:20px;padding:24px;text-align:center}
#football-intro .intro-ball{font-size:clamp(76px,17vw,112px);line-height:1;filter:drop-shadow(0 12px 18px #0008);animation:intro-ball 1.45s cubic-bezier(.18,.78,.25,1) both}
#football-intro .intro-title{margin:0;color:#fff;font-size:clamp(25px,6vw,39px);font-weight:1000;letter-spacing:clamp(2px,1vw,6px);text-shadow:0 4px 22px #0009;opacity:0;transform:translateY(18px) scale(.94);animation:intro-title .72s .68s cubic-bezier(.2,.8,.2,1) forwards}
#football-intro .intro-subtitle{margin:-12px 0 0;color:#b8f34a;font-size:11px;font-weight:900;letter-spacing:4px;opacity:0;animation:intro-subtitle .5s 1.12s ease forwards}
#football-intro .intro-line{width:130px;height:3px;margin-top:4px;overflow:hidden;border-radius:9px;background:#ffffff25}
#football-intro .intro-line::after{content:"";display:block;width:45%;height:100%;border-radius:9px;background:#b8f34a;animation:intro-progress 1.55s .1s ease-in-out both}
#football-intro.intro-leave{opacity:0;visibility:hidden;transition:opacity .38s ease,visibility .38s}
@keyframes intro-ball{0%{opacity:0;transform:translateX(-115vw) translateY(35px) rotate(-540deg) scale(.55)}65%{opacity:1;transform:translateX(12px) translateY(-10px) rotate(35deg) scale(1.08)}82%{transform:translateX(-5px) translateY(3px) rotate(-8deg) scale(.98)}100%{opacity:1;transform:translateX(0) translateY(0) rotate(0) scale(1)}}
@keyframes intro-title{to{opacity:1;transform:translateY(0) scale(1)}}
@keyframes intro-subtitle{to{opacity:1}}
@keyframes intro-beam{0%{opacity:0;transform:translateY(-20%) rotate(28deg)}45%{opacity:.9}100%{opacity:.28;transform:translateY(15%) rotate(28deg)}}
@keyframes intro-progress{0%{transform:translateX(-120%)}100%{transform:translateX(240%)}}
@media(prefers-reduced-motion:reduce){#football-intro *{animation-duration:.01ms!important;animation-delay:0ms!important}}

/* X de fechar sem contorno, borda, fundo ou realce do navegador */
button.participants-close,
button.participants-close:hover,
button.participants-close:active,
button.participants-close:focus,
button.participants-close:focus-visible{
  appearance:none;-webkit-appearance:none;
  width:32px;height:32px;min-width:32px;display:grid;place-items:center;
  flex:none;margin:0;padding:0;
  background:transparent!important;background-image:none!important;
  color:#d7e6f6;border:0!important;border-width:0!important;
  border-radius:0;outline:0!important;outline-offset:0;
  box-shadow:none!important;text-shadow:none;
  font-size:24px;line-height:1;
}
button.participants-close:hover,button.participants-close:active{color:#b8f34a}

/* Acesso ao canal integrado à imagem principal */
.hero{min-height:245px}
.hero-content{position:relative;z-index:1;display:flex;flex-direction:column;align-items:flex-start;gap:0}
#games-button{width:auto;min-width:164px;margin:14px 0 0;padding:9px 15px;background:linear-gradient(135deg,#b8f34a,#d7ff80);color:#102b13;border:1px solid #efffc7;border-radius:11px;box-shadow:0 5px 18px #0007;display:flex;flex-direction:column;align-items:center;gap:2px;font-size:13px;font-weight:900;line-height:1.1;letter-spacing:.45px}
#games-button small{font-size:10px;font-weight:800;letter-spacing:1.4px}
#games-button:hover{filter:brightness(1.08);transform:translateY(-1px)}
@media(max-width:600px){
 .hero{min-height:clamp(225px,31svh,270px);padding:18px}
 #games-button{margin-top:12px;padding:9px 14px;min-width:154px}
}
@media(max-width:600px) and (max-height:720px){
 .hero{min-height:220px}
}
@media(min-width:601px) and (max-height:900px){
 .hero{min-height:215px;padding:16px 22px}
}


</style></head><body><div id="football-intro" role="status" aria-label="Carregando Convite Futebol"><div class="intro-lights"></div><div class="intro-pitch"></div><div class="intro-center"><div class="intro-ball" aria-hidden="true">⚽</div><h1 class="intro-title">SEU MELHOR EM CAMPO</h1><div class="intro-line" aria-hidden="true"></div></div></div><main>
<section class="hero"><img class="hero-photo" src="${OG_IMAGE}" alt="" onerror="this.onerror=null;this.src=&#39;https://images.unsplash.com/photo-1522778119026-d647f0596c20?auto=format&amp;fit=crop&amp;w=1200&amp;h=630&amp;q=85&#39;"><div class="hero-content"><span class="tag" id="event-tag">${esc(event.label)}</span><h1>FUTEBOL</h1><button id="games-button" type="button"><span>⚽ JOGOS DO DIA</span><small>CLIQUE AQUI</small></button></div></section>
<section class="content">${scheduleEvents.length > 1 ? `<div class="event-picker" id="event-picker" aria-label="Escolher programação">${scheduleEvents.map(item => `<button type="button" class="event-choice${item.eventDate===event.eventDate?" active":""}" data-event-date="${item.eventDate}" data-event-label="${item.short}" data-event-time="${item.time}">${item.short}<small>${item.date.split(",").slice(0,2).join(",")}</small></button>`).join("")}</div>` : ""}<div class="date-line"><p class="date" id="event-date-label">${esc(date)}</p><button class="edit-time" id="edit-date" type="button" aria-label="Editar data do futebol" title="Editar data">✎</button></div><section class="schedule-editor" id="date-editor" hidden><div class="schedule-editor-header"><p class="schedule-title">Alterar data do futebol</p><button class="schedule-close" id="date-close" type="button" aria-label="Fechar edição da data" title="Fechar">✕</button></div><div class="schedule-controls"><input id="date-input" type="date" aria-label="Data do futebol"><button id="date-save" type="button">SALVAR</button></div><button id="date-reset" type="button" class="date-reset">VOLTAR À AGENDA AUTOMÁTICA</button><p class="schedule-status" id="date-status" role="status"></p></section>
<div class="details"><div class="detail"><span class="symbol">⏰</span><span class="time-line"><strong>Horário:</strong><span class="detail-value"><span id="event-time">${esc(event.time)}</span><button class="edit-time" id="edit-time" type="button" aria-label="Editar horário" title="Editar horário">✎</button></span></span></div>
<div class="detail"><span class="symbol">📍</span><span class="time-line"><strong>Local:</strong><span class="detail-value"><span id="event-location">Campo do Corujão</span><button class="edit-time" id="edit-location" type="button" aria-label="Editar local" title="Editar local">✎</button></span></span></div></div>
<p class="event-status" id="event-status" role="status" aria-live="polite" hidden></p>
<section class="schedule-editor" id="location-editor" hidden><p class="schedule-title">Editar local</p><div class="schedule-controls"><input id="location-input" type="text" maxlength="100" placeholder="Informe o local" aria-label="Novo local"><button id="location-save" type="button">SALVAR</button></div><p class="schedule-status" id="location-status" role="status"></p></section>
<section class="schedule-editor" id="schedule-editor" hidden><p class="schedule-title">Editar horário</p><div class="schedule-controls"><input id="schedule-input" type="time" step="60" value="19:00" aria-label="Novo horário"><button id="schedule-save" type="button">SALVAR</button></div><p class="schedule-status" id="schedule-status" role="status"></p></section>
<div class="notice"><strong>ATENÇÃO!</strong><span class="notice-message">Obrigatório o uso do colete ou de camisas nas cores do colete.</span></div>
<section class="participants" aria-live="polite">
<p class="count" id="participant-count">Carregando confirmações...</p>
<button class="participants-toggle" id="participants-toggle" type="button" aria-expanded="false" aria-controls="participants-screen">VER NOMES</button>
</section>
<div class="participants-screen" id="participants-screen" hidden>
<div class="participants-panel" role="dialog" aria-modal="true" aria-labelledby="participants-title">
<div class="participants-header"><h2 id="participants-title">Jogadores confirmados</h2><button class="participants-close" id="participants-close" type="button" aria-label="Fechar">✕</button></div>
<ol class="names" id="participant-list"></ol><p class="cancel-status" id="cancel-status" role="status" aria-live="polite"></p><button class="teams-draw" id="teams-draw" type="button">⚽ SORTEAR TIMES</button>
</div>
</div>
<div class="draw-screen" id="draw-screen" hidden>
  <div class="draw-panel" role="dialog" aria-modal="true" aria-labelledby="draw-title">
    <div class="participants-header"><h2 id="draw-title">Times sorteados</h2><button class="participants-close" id="draw-close" type="button" aria-label="Voltar">✕</button></div>
    <section class="teams-result" id="teams-result" hidden aria-live="polite"></section>
    <button class="teams-draw-new" id="teams-draw-new" type="button" hidden>⚽ SORTEAR NOVOS JOGADORES</button>
    <button class="draw-back" id="draw-back" type="button">← VOLTAR À LISTA DE JOGADORES</button>
  </div>
</div>
<form id="confirm-form">
<h2 class="form-title">Confirme sua participação</h2>
<input class="name-input" id="participant-name" name="name" type="text" minlength="2" maxlength="70" autocomplete="name" placeholder="Digite seu nome" required>
<button id="submit-button" type="submit">CONFIRMAR MINHA PARTICIPAÇÃO</button>
<p class="status" id="form-status" role="status" aria-live="polite"></p>
</form>

<button id="enable-push" type="button">🔔 ATIVAR ALERTAS</button><p id="push-help" role="status" aria-live="polite">Receba avisos de novas confirmações e quando o futebol for confirmado.</p>
<p class="foot">Sua confirmação ficará visível para os demais participantes.</p></section></main>
<script>

const gamesButton = document.getElementById("games-button");
const gamesStreamUrl = "/api/canal-direto";
function openGamesPlayer() {
  // Abre a transmissão diretamente no navegador, como na versão que funcionava.
  // O navegador usa seu próprio reprodutor e os controles nativos do sistema.
  window.location.assign(gamesStreamUrl);
}
gamesButton.addEventListener("click", openGamesPlayer);

const footballIntro = document.getElementById("football-intro");
if (footballIntro) {
  window.setTimeout(() => {
    footballIntro.classList.add("intro-leave");
    window.setTimeout(() => footballIntro.remove(), 420);
  }, 2050);
}
window.NEXT_EVENT_DATE = "${event.eventDate}";
window.SCHEDULE_EVENTS = ${JSON.stringify(scheduleEvents)};
const form = document.getElementById("confirm-form");
const input = document.getElementById("participant-name");
const button = document.getElementById("submit-button");
const status = document.getElementById("form-status");
const count = document.getElementById("participant-count");
const eventStatus = document.getElementById("event-status");
const list = document.getElementById("participant-list");
const cancelStatus = document.getElementById("cancel-status");
const teamsDraw = document.getElementById("teams-draw");
const teamsDrawNew = document.getElementById("teams-draw-new");
const teamsResult = document.getElementById("teams-result");
const drawScreen = document.getElementById("draw-screen");
const drawBack = document.getElementById("draw-back");
const drawClose = document.getElementById("draw-close");
let currentParticipants = [];
let arrivedNames = new Set();
const participantsToggle = document.getElementById("participants-toggle");
const participantsScreen = document.getElementById("participants-screen");
const participantsClose = document.getElementById("participants-close");
const eventTime = document.getElementById("event-time");
const eventDateLabel = document.getElementById("event-date-label");
const eventTag = document.getElementById("event-tag");
const eventPicker = document.getElementById("event-picker");
const editDate = document.getElementById("edit-date");
const dateEditor = document.getElementById("date-editor");
const dateInput = document.getElementById("date-input");
const dateSave = document.getElementById("date-save");
const dateReset = document.getElementById("date-reset");
const dateStatus = document.getElementById("date-status");
const dateClose = document.getElementById("date-close");
const scheduleEditor = document.getElementById("schedule-editor");
const editTime = document.getElementById("edit-time");
const scheduleInput = document.getElementById("schedule-input");
const scheduleSave = document.getElementById("schedule-save");
const scheduleStatus = document.getElementById("schedule-status");
const eventLocation = document.getElementById("event-location");
const locationEditor = document.getElementById("location-editor");
const editLocation = document.getElementById("edit-location");
const locationInput = document.getElementById("location-input");
const locationSave = document.getElementById("location-save");
const locationStatus = document.getElementById("location-status");
const pushButton = document.getElementById("enable-push");
const pushHelp = document.getElementById("push-help");
const VAPID_PUBLIC_KEY = "BJoCs45XKiJk9UpIMQl0TYloUh-own_uOdR9VaMGc6672N2ruiv6zpYZhZRQHJ3ejF3pJlPGadJnSwyGxoAW8I4";
function closeParticipants() {
  participantsScreen.hidden = true;
  participantsToggle.setAttribute("aria-expanded", "false");
}
participantsToggle.addEventListener("click", () => {
  participantsScreen.hidden = false;
  participantsToggle.setAttribute("aria-expanded", "true");
});
participantsClose.addEventListener("click", closeParticipants);
function closeDrawScreen() {
  drawScreen.hidden = true;
  participantsScreen.hidden = false;
  participantsToggle.setAttribute("aria-expanded", "true");
}
function openDrawScreen() {
  if (!savedDraw) return;
  drawScreen.hidden = false;
  participantsScreen.hidden = true;
}
drawBack.addEventListener("click", closeDrawScreen);
drawClose.addEventListener("click", closeDrawScreen);
drawScreen.addEventListener("click", event => { if (event.target === drawScreen) closeDrawScreen(); });
participantsScreen.addEventListener("click", event => {
  if (event.target === participantsScreen) closeParticipants();
});
document.addEventListener("keydown", event => {
  if (event.key !== "Escape") return;
  if (!drawScreen.hidden) closeDrawScreen();
  else if (!participantsScreen.hidden) closeParticipants();
});

if (eventPicker) {
  eventPicker.addEventListener("click", async event => {
    const choice = event.target.closest(".event-choice");
    if (!choice || choice.dataset.eventDate === window.NEXT_EVENT_DATE) return;
    window.NEXT_EVENT_DATE = choice.dataset.eventDate;
    eventPicker.querySelectorAll(".event-choice").forEach(button => button.classList.toggle("active", button === choice));
    const selected = window.SCHEDULE_EVENTS.find(item => item.eventDate === window.NEXT_EVENT_DATE);
    if (selected) {
      eventDateLabel.textContent = selected.date;
      eventTag.textContent = selected.short === "SEGUNDA" ? "JOGO DE SEGUNDA" : "JOGO DE QUINTA";
    }
    dateEditor.hidden = true;
    scheduleEditor.hidden = true;
    locationEditor.hidden = true;
    closeParticipants();
    closeDrawScreen();
    savedDraw = null;
    stagedDraw = null;
    teamAdjustMode = false;
    arrivedNames = new Set();
    count.textContent = "Carregando confirmações...";
    status.textContent = "";
    await Promise.all([loadSchedule(), loadParticipants()]);
  });
}
editDate.addEventListener("click", () => { dateInput.value = window.NEXT_EVENT_DATE; dateStatus.textContent = ""; dateEditor.hidden = false; });
dateClose.addEventListener("click", () => { dateEditor.hidden = true; dateStatus.textContent = ""; dateSave.disabled = false; });
async function saveEventDate(eventDate) {
  dateSave.disabled = true; dateStatus.textContent = "Salvando data...";
  try {
    const response = await fetch("/api/evento", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({eventDate})});
    const data = await response.json(); if (!response.ok) throw new Error(data.error || "Não foi possível salvar a data.");
    window.location.reload();
  } catch(error) { dateStatus.textContent = error.message; dateSave.disabled = false; }
}
dateSave.addEventListener("click", () => {
  const selected = dateInput.value;
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(selected)) { dateStatus.textContent = "Selecione uma data válida."; return; }
  if (selected < new Date().toLocaleDateString("en-CA",{timeZone:"America/Sao_Paulo"})) { dateStatus.textContent = "A data precisa ser hoje ou futura."; return; }
  saveEventDate(selected);
});
dateReset.addEventListener("click", async () => {
  dateSave.disabled = true; dateStatus.textContent = "Restaurando agenda automática...";
  try {
    const response = await fetch("/api/evento",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({eventDate:null})});
    const data = await response.json(); if (!response.ok) throw new Error(data.error || "Não foi possível restaurar.");
    try { sessionStorage.setItem("restore-automatic-schedule", "1"); } catch {}
    window.location.reload();
  } catch(error) { dateStatus.textContent = error.message; dateSave.disabled = false; }
});
editLocation.addEventListener("click", () => {
  locationInput.value = eventLocation.textContent.trim();
  locationStatus.textContent = "";
  locationEditor.hidden = false;
  locationInput.focus();
  locationInput.select();
});
async function loadLocation() {
  try {
    const response = await fetch("/api/local", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Não foi possível carregar o local.");
    eventLocation.textContent = data.location;
    locationInput.value = data.location;
  } catch (error) { locationStatus.textContent = error.message; }
}
locationSave.addEventListener("click", async () => {
  const location = locationInput.value.trim();
  if (location.length < 2) { locationStatus.textContent = "Informe um local válido."; return; }
  locationSave.disabled = true;
  locationStatus.textContent = "Salvando local...";
  try {
    const response = await fetch("/api/local", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ location }) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Não foi possível salvar o local.");
    eventLocation.textContent = data.location;
    locationInput.value = data.location;
    locationEditor.hidden = true;
    locationStatus.textContent = "";
  } catch (error) { locationStatus.textContent = error.message; }
  finally { locationSave.disabled = false; }
});
editTime.addEventListener("click", () => {
  scheduleInput.value = eventTime.textContent.trim() || "19:00";
  scheduleStatus.textContent = "Escolha o horário desejado e toque em SALVAR.";
  scheduleEditor.hidden = false;
  scheduleInput.focus();
});
async function loadSchedule() {
  try {
    let response;
    let resetAutomatic = false;
    try {
      resetAutomatic = sessionStorage.getItem("restore-automatic-schedule") === "1";
      if (resetAutomatic) sessionStorage.removeItem("restore-automatic-schedule");
    } catch {}
    if (resetAutomatic) {
      response = await fetch("/api/horario", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventDate: window.NEXT_EVENT_DATE, resetAutomatic: true })
      });
    } else {
      response = await fetch("/api/horario?eventDate=" + encodeURIComponent(window.NEXT_EVENT_DATE), { cache: "no-store" });
    }
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Não foi possível carregar o horário.");
    eventTime.textContent = data.time;
    scheduleInput.value = data.time;
  } catch (error) { scheduleStatus.textContent = error.message; }
}
scheduleSave.addEventListener("click", async () => {
  const time = scheduleInput.value.trim();
  if (!/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(time)) {
    scheduleStatus.textContent = "Informe um horário válido.";
    return;
  }
  scheduleSave.disabled = true;
  scheduleStatus.textContent = "Salvando horário...";
  try {
    const response = await fetch("/api/horario", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ time, eventDate: window.NEXT_EVENT_DATE })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Não foi possível salvar.");
    eventTime.textContent = data.time;
    scheduleInput.value = data.time;
    scheduleEditor.hidden = true;
    scheduleStatus.textContent = "";
  } catch (error) { scheduleStatus.textContent = error.message; }
  finally { scheduleSave.disabled = false; }
});

let savedDraw = null;

let teamAdjustMode = false;
let stagedDraw = null;
let selectedPlayerForMove = null;
function swapStagedPlayers(first, second) {
  if (!teamAdjustMode || !stagedDraw || !first || !second) return false;
  const batches = Array.isArray(stagedDraw.batches) ? stagedDraw.batches : [];
  const firstBatch = batches[first.batchIndex];
  const secondBatch = batches[second.batchIndex];
  const firstTeam = firstBatch?.teams?.find(team => team.name === first.teamName);
  const secondTeam = secondBatch?.teams?.find(team => team.name === second.teamName);
  if (!firstTeam || !secondTeam || (first.batchIndex === second.batchIndex && firstTeam === secondTeam)) return false;
  const firstIndex = firstTeam.players.findIndex(name => normalizeName(name) === normalizeName(first.name));
  const secondIndex = secondTeam.players.findIndex(name => normalizeName(name) === normalizeName(second.name));
  if (firstIndex < 0 || secondIndex < 0) return false;

  const firstActual = firstTeam.players[firstIndex];
  const secondActual = secondTeam.players[secondIndex];
  firstTeam.players[firstIndex] = secondActual;
  secondTeam.players[secondIndex] = firstActual;

  // A tela é organizada por etapas; reconstrói a lista geral a partir delas.
  stagedDraw.teams = batches.flatMap(batch => batch.teams || []);
  stagedDraw.reserves = batches.flatMap(batch => batch.reserves || []);
  selectedPlayerForMove = null;
  renderDraw(stagedDraw);
  return true;
}
function clearSelectedPlayer() {
  selectedPlayerForMove = null;
  teamsResult.querySelectorAll(".player-selected").forEach(el => el.classList.remove("player-selected"));
}
// Selecione um jogador de cada time; o segundo toque troca os dois de posição.
teamsResult.addEventListener("click", event => {
  if (!teamAdjustMode) return;
  const playerItem = event.target.closest("li[data-player]");
  if (!playerItem) {
    clearSelectedPlayer();
    return;
  }
  const clicked = {
    name: playerItem.dataset.player,
    batchIndex: Number(playerItem.closest(".team-group")?.dataset.batchIndex),
    teamName: playerItem.closest(".team-group")?.dataset.team
  };
  if (!Number.isInteger(clicked.batchIndex) || !clicked.teamName) return;
  if (!selectedPlayerForMove) {
    selectedPlayerForMove = clicked;
    playerItem.classList.add("player-selected");
    return;
  }
  if (normalizeName(clicked.name) === normalizeName(selectedPlayerForMove.name) &&
      clicked.batchIndex === selectedPlayerForMove.batchIndex &&
      clicked.teamName === selectedPlayerForMove.teamName) {
    clearSelectedPlayer();
    return;
  }
  if (clicked.batchIndex === selectedPlayerForMove.batchIndex && clicked.teamName === selectedPlayerForMove.teamName) {
    clearSelectedPlayer();
    selectedPlayerForMove = clicked;
    playerItem.classList.add("player-selected");
    return;
  }
  if (!swapStagedPlayers(selectedPlayerForMove, clicked)) clearSelectedPlayer();
});
async function saveTeamAdjustments() {
  const confirm = [...teamsResult.querySelectorAll("button")].find(button => button.textContent.includes("CONFIRMAR"));
  if (confirm) { confirm.disabled = true; confirm.textContent = "SALVANDO AJUSTES..."; }
  try {
    const response = await fetch("/api/sorteio", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "adjustTeams", eventDate: window.NEXT_EVENT_DATE, teams: stagedDraw.teams, reserves: stagedDraw.reserves })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Não foi possível salvar as mudanças.");
    savedDraw = data.result; stagedDraw = null; teamAdjustMode = false;
    renderDraw(savedDraw);
    cancelStatus.textContent = "Mudanças nos times confirmadas e salvas.";
  } catch (error) {
    cancelStatus.textContent = error.message;
    if (confirm) { confirm.disabled = false; confirm.textContent = "✓ CONFIRMAR MUDANÇAS"; }
  }
}
\nfunction drawnNames(result) {
  return new Set([...(result?.teams || []).flatMap(team => team.players), ...(result?.reserves || [])].map(normalizeName));
}
function pendingParticipants(result = savedDraw) {
  const drawn = drawnNames(result);
  return currentParticipants.filter(person => arrivedNames.has(normalizeName(person.name)) && !drawn.has(normalizeName(person.name)));
}
function updateDrawControls() {
  if (savedDraw) {
    teamsDraw.disabled = false;
    const pending = pendingParticipants().length;
    teamsDraw.textContent = pending ? "👥 VER SORTEIO • " + pending + " NOVOS" : "👥 VER SORTEIO";
    teamsDrawNew.hidden = pending === 0;
    teamsDrawNew.disabled = pending === 0;
    teamsDrawNew.textContent = "⚽ SORTEAR NOVOS JOGADORES (" + pending + ")";
  } else {
    teamsDraw.disabled = pendingParticipants(null).length === 0;
    teamsDraw.textContent = "⚽ SORTEAR TIMES";
    teamsDrawNew.hidden = true;
    teamsDrawNew.disabled = true;
  }
}
function renderTeamGroup(team, parent, batchIndex) {
  const section = document.createElement("section");
  section.className = "team-group";
  section.dataset.team = team.name;
  section.dataset.batchIndex = String(batchIndex);
  const title = document.createElement("strong");
  title.textContent = team.name + (team.players.length < 5 ? " (" + team.players.length + " jogadores)" : "");
  const members = document.createElement("ol");
  members.className = "team-members";
  team.players.forEach(name => { const item = document.createElement("li"); item.textContent = name; item.dataset.player = name; item.draggable = false; members.appendChild(item); });
  section.append(title, members);
  parent.appendChild(section);
}
function renderDraw(result) {
  teamsResult.replaceChildren();
  teamsResult.classList.toggle("team-adjust-active", teamAdjustMode);
  const heading = document.createElement("h3");
  heading.textContent = "RESULTADO DO SORTEIO";
  teamsResult.appendChild(heading);
  const batches = Array.isArray(result.batches) && result.batches.length
    ? result.batches
    : [{ number: 1, teams: result.teams, reserves: result.reserves, playerCount: result.teams.reduce((sum, team) => sum + team.players.length, 0) + result.reserves.length }];
  batches.forEach(batch => {
    const batchHeading = document.createElement("h4");
    batchHeading.className = "draw-batch-heading";
    batchHeading.textContent = "SORTEIO " + batch.number + " • " + batch.playerCount + (batch.playerCount === 1 ? " JOGADOR" : " JOGADORES");
    teamsResult.appendChild(batchHeading);
    (batch.teams || []).forEach(team => renderTeamGroup(team, teamsResult, batches.indexOf(batch)));
    if (batch.reserves?.length) {
      const section = document.createElement("section");
      section.className = "team-group team-reserves";
      const title = document.createElement("strong");
      title.textContent = "RESERVAS (" + batch.reserves.length + ")";
      const members = document.createElement("ol");
      members.className = "team-members";
      batch.reserves.forEach(name => { const item = document.createElement("li"); item.textContent = name; members.appendChild(item); });
      section.append(title, members);
      teamsResult.appendChild(section);
    }
  });
  if (!result.teams.length && !result.reserves.length) {
    const note = document.createElement("p");
    note.className = "empty";
    note.textContent = "Ainda não há jogadores confirmados para sortear.";
    teamsResult.appendChild(note);
  }
  if (savedDraw && savedDraw.reserves?.length) {
    const rotationSection = document.createElement("section");
    rotationSection.className = "team-group";
    const rotationTitle = document.createElement("strong");
    rotationTitle.textContent = savedDraw.revezamento ? "REVEZAMENTO SORTEADO" : "REVEZAMENTO DOS RESERVAS";
    rotationSection.appendChild(rotationTitle);
    if (savedDraw.revezamento?.length) {
      const rotationList = document.createElement("ol");
      rotationList.className = "team-members";
      savedDraw.revezamento.forEach((item, index) => {
        const line = document.createElement("li");
        line.textContent = (index + 1) + ". Reserva " + item.reserve + " entra no " + item.team + " no lugar de " + item.player;
        rotationList.appendChild(line);
      });
      rotationSection.appendChild(rotationList);
      const savedNote = document.createElement("p");
      savedNote.className = "team-adjust-note";
      savedNote.textContent = "Sorteio único desta partida. O resultado fica salvo para consulta.";
      rotationSection.appendChild(savedNote);
    } else {
      const rotationNote = document.createElement("p");
      rotationNote.className = "team-adjust-note";
      rotationNote.textContent = "O sistema sorteia titulares para revezar com cada reserva, sem repetir jogador.";
      rotationSection.appendChild(rotationNote);
      const rotationButton = document.createElement("button");
      rotationButton.type = "button";
      rotationButton.className = "team-adjust-btn";
      rotationButton.textContent = "🎲 SORTEAR REVEZAMENTO";
      rotationButton.addEventListener("click", async () => {
        rotationButton.disabled = true;
        rotationButton.textContent = "SORTEANDO REVEZAMENTO...";
        try {
          const response = await fetch("/api/sorteio", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ eventDate: window.NEXT_EVENT_DATE, action: "drawRotation" })
          });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || "Não foi possível sortear o revezamento.");
          savedDraw = data.result;
          renderDraw(savedDraw);
        } catch (error) {
          rotationNote.textContent = error.message;
          rotationButton.disabled = false;
          rotationButton.textContent = "🎲 SORTEAR REVEZAMENTO";
        }
      });
      rotationSection.appendChild(rotationButton);
    }
    teamsResult.appendChild(rotationSection);
  }
  if (savedDraw) {
    const undo = document.createElement("button");
    undo.type = "button";
    undo.className = "teams-undo-icon";
    undo.textContent = "↶";
    undo.title = "Desfazer sorteio";
    undo.setAttribute("aria-label", "Desfazer sorteio");
    undo.addEventListener("click", async () => {
      if (!window.confirm("Desfazer o sorteio desta partida? Os times atuais serão apagados e você poderá sortear novamente.")) return;
      undo.disabled = true;
      undo.textContent = "…";
      try {
        const response = await fetch("/api/sorteio", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ eventDate: window.NEXT_EVENT_DATE })
        });
        const data = await response.json();
        if (!response.ok || !data.undone) throw new Error(data.error || "Não foi possível desfazer o sorteio.");
        savedDraw = null;
        stagedDraw = null;
        teamAdjustMode = false;
        teamsResult.replaceChildren();
        teamsResult.hidden = true;
        drawScreen.hidden = true;
        participantsScreen.hidden = false;
        participantsToggle.setAttribute("aria-expanded", "true");
        updateDrawControls();
        cancelStatus.textContent = "Sorteio desfeito. Você já pode sortear novamente.";
      } catch (error) {
        cancelStatus.textContent = error.message;
        undo.disabled = false;
        undo.textContent = "↶";
      }
    });
    teamsResult.appendChild(undo);
  }
  if (savedDraw) {
    const adjust = document.createElement("button");
    adjust.type = "button"; adjust.className = "team-adjust-btn";
    adjust.textContent = teamAdjustMode ? "CANCELAR AJUSTE" : "⚖️ AJUSTAR TIMES";
    adjust.addEventListener("click", () => {
      teamAdjustMode = !teamAdjustMode;
      stagedDraw = teamAdjustMode ? JSON.parse(JSON.stringify(savedDraw)) : null;
      renderDraw(teamAdjustMode ? stagedDraw : savedDraw);
    });
    teamsResult.appendChild(adjust);
    if (teamAdjustMode) {
      const note = document.createElement("p"); note.className = "team-adjust-note";
      note.textContent = "Toque em um jogador e depois em outro jogador de um time diferente. Os dois serão trocados; confirme para salvar."
      teamsResult.appendChild(note);
      const confirm = document.createElement("button");
      confirm.type = "button"; confirm.className = "team-adjust-btn"; confirm.textContent = "✓ CONFIRMAR MUDANÇAS";
      confirm.addEventListener("click", saveTeamAdjustments);
      teamsResult.appendChild(confirm);
    }
  }
  teamsResult.hidden = false;
  updateDrawControls();
}
async function loadSavedDraw() {
  try {
    const response = await fetch("/api/sorteio?eventDate=" + encodeURIComponent(window.NEXT_EVENT_DATE), { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Não foi possível verificar o sorteio.");
    savedDraw = data.result || null;
    updateDrawControls();
    // Durante o ajuste, não substitui a cópia editável pela versão antiga do servidor.
    if (savedDraw && !teamAdjustMode) renderDraw(savedDraw);
  } catch (error) {
    teamsDraw.disabled = true;
    teamsDrawNew.disabled = true;
    teamsDraw.textContent = "VERIFICANDO SORTEIO...";
    console.error(error);
  }
}
async function performNewDraw() {
  teamsDrawNew.disabled = true;
  teamsDrawNew.textContent = "SORTEANDO NOVOS JOGADORES...";
  try {
    const response = await fetch("/api/sorteio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventDate: window.NEXT_EVENT_DATE })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Não foi possível realizar o sorteio.");
    savedDraw = data.result;
    renderDraw(savedDraw);
    cancelStatus.textContent = "Novos jogadores sorteados. Os times anteriores foram mantidos.";
  } catch (error) {
    cancelStatus.textContent = error.message;
    await loadSavedDraw();
  }
}
teamsDrawNew.addEventListener("click", performNewDraw);
teamsDraw.addEventListener("click", async () => {
  if (savedDraw) { openDrawScreen(); return; }
  if (!pendingParticipants(null).length || teamsDraw.disabled) return;
  teamsDraw.disabled = true;
  teamsDraw.textContent = "REALIZANDO SORTEIO...";
  try {
    const response = await fetch("/api/sorteio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventDate: window.NEXT_EVENT_DATE })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Não foi possível realizar o sorteio.");
    savedDraw = data.result;
    renderDraw(savedDraw);
    openDrawScreen();
  } catch (error) {
    teamsDraw.disabled = false;
    teamsDraw.textContent = "⚽ SORTEAR TIMES";
    cancelStatus.textContent = error.message;
  }
});

function normalizeName(name) {
  return name.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLocaleLowerCase("pt-BR");
}
function cancellationKey(name, eventDate) {
  return "futebol-cancel:" + eventDate + ":" + normalizeName(name);
}

function confirmPlayerRemoval(playerName) {
  return new Promise(resolve => {
    const overlay = document.createElement("div");
    overlay.className = "remove-confirm-overlay";
    const dialog = document.createElement("section");
    dialog.className = "remove-confirm-card";
    dialog.setAttribute("role", "alertdialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "remove-confirm-title");
    const icon = document.createElement("div");
    icon.className = "remove-confirm-icon";
    icon.textContent = "⚠️";
    const title = document.createElement("h3");
    title.id = "remove-confirm-title";
    title.textContent = "Excluir jogador?";
    const message = document.createElement("p");
    message.append("Tem certeza de que deseja retirar este jogador da lista de confirmados?");
    const name = document.createElement("span");
    name.className = "remove-confirm-name";
    name.textContent = playerName;
    message.appendChild(name);
    const actions = document.createElement("div");
    actions.className = "remove-confirm-actions";
    const keep = document.createElement("button");
    keep.type = "button";
    keep.className = "remove-confirm-keep";
    keep.textContent = "MANTER NA LISTA";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-confirm-delete";
    remove.textContent = "SIM, EXCLUIR";
    actions.append(keep, remove);
    dialog.append(icon, title, message, actions);
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);
    const finish = value => { overlay.remove(); document.removeEventListener("keydown", onKey); resolve(value); };
    const onKey = event => { if(event.key === "Escape") finish(false); };
    keep.addEventListener("click", () => finish(false));
    remove.addEventListener("click", () => finish(true));
    overlay.addEventListener("click", event => { if(event.target === overlay) finish(false); });
    document.addEventListener("keydown", onKey);
    keep.focus();
  });
}

async function cancelParticipation(name, eventDate, key, cancelButton) {
  if (!(await confirmPlayerRemoval(name))) return;
  cancelButton.disabled = true;
  cancelStatus.textContent = "Cancelando sua participação...";
  status.textContent = "";
  try {
    const response = await fetch("/api/confirmacoes", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, eventDate })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Não foi possível cancelar.");
    localStorage.removeItem(key);
    status.textContent = "Sua confirmação foi retirada com sucesso.";
    closeParticipants();
    await loadParticipants();
  } catch (error) {
    cancelStatus.textContent = error.message;
    cancelButton.disabled = false;
  }
}
function showParticipants(data) {
  currentParticipants = data.participants || [];
  teamsDraw.disabled = !!savedDraw || pendingParticipants(null).length === 0;
  if (savedDraw) renderDraw(teamAdjustMode && stagedDraw ? stagedDraw : savedDraw);
  list.replaceChildren();
  cancelStatus.textContent = "";
  count.textContent = data.total + (data.total === 1 ? " pessoa confirmou presença" : " pessoas confirmaram presença");
  const confirmed = data.total >= 10;
  eventStatus.hidden = data.total === 0;
  eventStatus.textContent = confirmed ? "FUTEBOL CONFIRMADO!" : "FUTEBOL NÃO CONFIRMADO";
  eventStatus.classList.toggle("confirmed", confirmed);
  if (!data.total) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "Ainda não há confirmações. Seja o primeiro!";
    list.appendChild(li);
    return;
  }
  const alreadyDrawn = drawnNames(savedDraw);
  const availableParticipants = data.participants.filter(person => !alreadyDrawn.has(normalizeName(person.name)));
  if (!availableParticipants.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "Todos os jogadores confirmados já foram sorteados.";
    list.appendChild(li);
    return;
  }
  availableParticipants.forEach(person => {
    const li = document.createElement("li");
    const row = document.createElement("div");
    row.className = "participant-row";
    const name = document.createElement("span");
    name.className = "person-name";
    name.textContent = person.name;
    row.appendChild(name);

    const arrivalLabel = document.createElement("label");
    arrivalLabel.className = "arrival-control" + (arrivedNames.has(normalizeName(person.name)) ? " arrived" : "");
    const arrivalCheck = document.createElement("input");
    arrivalCheck.type = "checkbox";
    arrivalCheck.checked = arrivedNames.has(normalizeName(person.name));
    arrivalCheck.setAttribute("aria-label", "Marcar " + person.name + " como chegado ao campo");
    const arrivalText = document.createElement("span");
    arrivalText.textContent = "Chegou";
    arrivalLabel.append(arrivalCheck, arrivalText);
    arrivalCheck.addEventListener("change", async () => {
      arrivalCheck.disabled = true;
      try {
        const response = await fetch("/api/chegadas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ eventDate: data.eventDate, name: person.name, arrived: arrivalCheck.checked })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Não foi possível atualizar a chegada.");
        arrivedNames = new Set((result.arrivals || []).map(normalizeName));
        arrivalLabel.classList.toggle("arrived", arrivalCheck.checked);
        updateDrawControls();
      } catch (error) {
        arrivalCheck.checked = !arrivalCheck.checked;
        cancelStatus.textContent = error.message;
      } finally { arrivalCheck.disabled = false; }
    });
    row.appendChild(arrivalLabel);

    const key = cancellationKey(person.name, data.eventDate);
    let token = null;
    try { token = localStorage.getItem(key); } catch {}
    {
      const cancelButton = document.createElement("button");
      cancelButton.type = "button";
      cancelButton.className = "cancel-button";
      cancelButton.textContent = "Retirar";
      cancelButton.title = token ? "Retirar sua confirmação neste navegador" : "Retirar confirmação antiga";
      cancelButton.addEventListener("click", () => cancelParticipation(person.name, data.eventDate, key, cancelButton));
      row.appendChild(cancelButton);
    }

    li.appendChild(row);
    list.appendChild(li);
  });
}
let participantsRefreshInProgress = false;
async function loadParticipants() {
  if (participantsRefreshInProgress) return;
  participantsRefreshInProgress = true;
  try {
    const response = await fetch("/api/confirmacoes?eventDate=" + encodeURIComponent(window.NEXT_EVENT_DATE), {
      cache: "no-store",
      headers: { "Cache-Control": "no-cache" }
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Não foi possível carregar a lista.");
    if (data.eventDate && data.eventDate !== window.NEXT_EVENT_DATE) { window.location.reload(); return; }
    const arrivalsResponse = await fetch("/api/chegadas?eventDate=" + encodeURIComponent(window.NEXT_EVENT_DATE), { cache: "no-store" });
    const arrivalsData = await arrivalsResponse.json();
    if (!arrivalsResponse.ok) throw new Error(arrivalsData.error || "Não foi possível carregar as chegadas.");
    arrivedNames = new Set((arrivalsData.arrivals || []).map(normalizeName));
    await loadSavedDraw();
    showParticipants(data);
  } catch (error) {
    count.textContent = "Não foi possível carregar as confirmações.";
    status.textContent = error.message;
  } finally {
    participantsRefreshInProgress = false;
  }
}

// Sincroniza automaticamente todas as telas abertas, mesmo se a conexão
// de atualização em tempo real do navegador não estiver disponível.
loadParticipants();
setInterval(loadParticipants, 2500);
window.addEventListener("focus", loadParticipants);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) loadParticipants();
});
form.addEventListener("submit", async event => {
  event.preventDefault();
  button.disabled = true;
  status.textContent = "Registrando sua confirmação...";
  try {
    const response = await fetch("/api/confirmacoes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: input.value, eventDate: window.NEXT_EVENT_DATE })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Não foi possível confirmar.");
    try {
      localStorage.setItem(cancellationKey(data.participant.name, data.eventDate), data.cancellationToken);
    } catch {}
    status.textContent = "Presença confirmada!";
    input.value = "";
    await loadParticipants();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});
async function enablePushAlerts() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) { pushHelp.textContent = "Este navegador não oferece suporte a notificações push."; return; }
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (isIOS && !(navigator.standalone === true || window.matchMedia("(display-mode: standalone)").matches)) { pushHelp.textContent = "No iPhone, adicione este site à Tela de Início e abra pelo ícone. Depois volte aqui e ative os alertas."; return; }
  pushButton.disabled = true; pushHelp.textContent = "Ativando alertas...";
  try {
    let permission = Notification.permission;
    if (permission !== "granted") permission = await Notification.requestPermission();
    if (permission !== "granted") throw new Error("Permissão de notificações não concedida.");
    const registration = await navigator.serviceWorker.register("/sw.js"); await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      let encoded = VAPID_PUBLIC_KEY.replace(/-/g, "+").replace(/_/g, "/"); encoded += "=".repeat((4 - encoded.length % 4) % 4);
      const key = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
      subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    }
    const response = await fetch("/api/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(subscription) });
    const data = await response.json(); if (!response.ok) throw new Error(data.error || "Não foi possível registrar este aparelho.");
    pushButton.textContent = "✓ ALERTAS ATIVADOS"; pushHelp.textContent = "";
  } catch (error) { pushHelp.textContent = error.message || "Não foi possível ativar os alertas. Tente novamente."; pushButton.disabled = false; }
}
pushButton.addEventListener("click", enablePushAlerts);
async function checkPushStatus() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return;
  if (Notification.permission !== "granted") {
    pushButton.textContent = "🔔 ATIVAR ALERTAS";
    return;
  }
  try {
    const registration = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      pushButton.textContent = "✓ ALERTAS ATIVADOS";
      pushHelp.textContent = "";
    } else {
      pushButton.textContent = "🔔 ATIVAR ALERTAS";
    }
  } catch {
    pushButton.textContent = "🔔 ATIVAR ALERTAS";
  }
}
checkPushStatus();
loadSchedule();
loadLocation();
</script></body></html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=UTF-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}

// Rebuild trigger: republica a versão atualizada do convite.
