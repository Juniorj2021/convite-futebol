import { v } from "convex/values";
import { internalQuery, internalMutation } from "./_generated/server";

const teamValidator = v.object({ name: v.string(), players: v.array(v.string()) });
const batchValidator = v.object({
  number: v.number(),
  teams: v.array(teamValidator),
  reserves: v.array(v.string()),
  drawnAt: v.number(),
  playerCount: v.number(),
});
const rotationValidator = v.array(v.object({ reserve: v.string(), player: v.string(), team: v.string() }));
const resultValidator = v.object({
  eventDate: v.string(),
  teams: v.array(teamValidator),
  reserves: v.array(v.string()),
  batches: v.array(batchValidator),
  drawnAt: v.number(),
  revezamento: v.optional(rotationValidator),
});

function keyFor(eventDate) { return "sorteio:" + eventDate; }
function arrivalsKey(eventDate) { return "chegadas:" + eventDate; }
function normalizeName(name) {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
}
function teamName(index) {
  let n = index + 1, label = "";
  while (n > 0) { n--; label = String.fromCharCode(65 + (n % 26)) + label; n = Math.floor(n / 26); }
  return "TIME " + label;
}
function parseResult(value) {
  try {
    const data = JSON.parse(value);
    if (!data || typeof data.eventDate !== "string" || !Array.isArray(data.teams) || !Array.isArray(data.reserves) || typeof data.drawnAt !== "number") return null;
    // Migra automaticamente sorteios antigos para o formato por etapas, sem alterar os times já sorteados.
    const batches = Array.isArray(data.batches) ? data.batches : (data.teams.length || data.reserves.length ? [{
      number: 1,
      teams: data.teams,
      reserves: data.reserves,
      drawnAt: data.drawnAt,
      playerCount: data.teams.reduce((sum, team) => sum + team.players.length, 0) + data.reserves.length,
    }] : []);
    return { ...data, batches, revezamento: Array.isArray(data.revezamento) ? data.revezamento : undefined };
  } catch {}
  return null;
}

export const getForEvent = internalQuery({
  args: { eventDate: v.string() },
  returns: v.union(resultValidator, v.null()),
  handler: async (ctx, args) => {
    const row = await ctx.db.query("configuracoes").withIndex("by_key", q => q.eq("key", keyFor(args.eventDate))).first();
    return row ? parseResult(row.value) : null;
  },
});


export const getArrivalsForEvent = internalQuery({
  args: { eventDate: v.string() },
  returns: v.array(v.string()),
  handler: async (ctx, args) => {
    const row = await ctx.db.query("configuracoes").withIndex("by_key", q => q.eq("key", arrivalsKey(args.eventDate))).first();
    try { const value = JSON.parse(row?.value || "[]"); return Array.isArray(value) ? value.filter(x => typeof x === "string") : []; } catch { return []; }
  },
});

export const setArrivalForEvent = internalMutation({
  args: { eventDate: v.string(), name: v.string(), arrived: v.boolean() },
  returns: v.object({ arrived: v.boolean(), arrivals: v.array(v.string()) }),
  handler: async (ctx, args) => {
    const normalized = normalizeName(args.name);
    const participant = await ctx.db.query("confirmacoes")
      .withIndex("by_eventDate_and_normalizedName", q => q.eq("eventDate", args.eventDate).eq("normalizedName", normalized)).first();
    if (!participant) throw new Error("Este jogador não está mais na lista de confirmados.");
    const key = arrivalsKey(args.eventDate);
    const row = await ctx.db.query("configuracoes").withIndex("by_key", q => q.eq("key", key)).first();
    let arrivals = [];
    try { const value = JSON.parse(row?.value || "[]"); if (Array.isArray(value)) arrivals = value.filter(x => typeof x === "string"); } catch {}
    const byName = new Map(arrivals.map(name => [normalizeName(name), name]));
    if (args.arrived) byName.set(normalized, participant.name);
    else byName.delete(normalized);
    arrivals = [...byName.values()];
    if (row) await ctx.db.patch(row._id, { value: JSON.stringify(arrivals) });
    else await ctx.db.insert("configuracoes", { key, value: JSON.stringify(arrivals) });
    return { arrived: args.arrived, arrivals };
  },
});

export const drawForEvent = internalMutation({
  args: { eventDate: v.string() },
  returns: v.object({ created: v.boolean(), result: resultValidator }),
  handler: async (ctx, args) => {
    const key = keyFor(args.eventDate);
    const existing = await ctx.db.query("configuracoes").withIndex("by_key", q => q.eq("key", key)).first();
    let saved = existing ? parseResult(existing.value) : null;
    if (existing && !saved) throw new Error("Já existe um sorteio registrado para este jogo, mas não foi possível validá-lo.");
    if (!saved) saved = { eventDate: args.eventDate, teams: [], reserves: [], batches: [], drawnAt: 0 };

    const participants = await ctx.db.query("confirmacoes")
      .withIndex("by_eventDate", q => q.eq("eventDate", args.eventDate))
      .take(500);
    const arrivalRow = await ctx.db.query("configuracoes").withIndex("by_key", q => q.eq("key", arrivalsKey(args.eventDate))).first();
    let arrivalNames = [];
    try { const value = JSON.parse(arrivalRow?.value || "[]"); if (Array.isArray(value)) arrivalNames = value; } catch {}
    const arrived = new Set(arrivalNames.filter(name => typeof name === "string").map(normalizeName));
    const alreadyDrawn = new Set([
      ...saved.teams.flatMap(team => team.players),
      ...saved.reserves,
    ].map(normalizeName));
    const names = participants
      .filter(person => arrived.has(normalizeName(person.name)) && !alreadyDrawn.has(normalizeName(person.name)))
      .map(person => person.name);

    if (!names.length) {
      if (saved.batches.length) throw new Error("Ainda não há novos jogadores marcados como chegados ao campo.");
      throw new Error("Marque quem já chegou ao campo antes de realizar o sorteio.");
    }

    for (let i = names.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [names[i], names[j]] = [names[j], names[i]];
    }

    // Primeiro completa os times anteriores que ficaram com menos de 5 jogadores.
    // Só depois cria novos times, sempre com 5 jogadores cada.
    let nextNames = [...names];
    const completedTeams = saved.teams.map(team => {
      const players = [...team.players];
      while (players.length < 5 && nextNames.length) players.push(nextNames.shift());
      return { ...team, players };
    });

    const firstTeamIndex = completedTeams.length;
    const newTeams = [];
    // Só forma times completos: cada time precisa ter exatamente 5 jogadores.
    while (nextNames.length >= 5) {
      newTeams.push({
        name: teamName(firstTeamIndex + newTeams.length),
        players: nextNames.splice(0, 5),
      });
    }

    // Qualquer sobra (1 a 4 jogadores) fica como reserva.
    const newReserves = nextNames;
    const drawnAt = Date.now();

    // Atualiza a visualização histórica dos times existentes para mostrar as vagas preenchidas.
    const updatedTeamsByName = new Map(completedTeams.map(team => [team.name, team]));
    const updatedBatches = saved.batches.map(batch => ({
      ...batch,
      teams: batch.teams.map(team => updatedTeamsByName.get(team.name) || team),
    }));

    // Só registra uma nova etapa quando houver novos times; completar um time antigo
    // não deve gerar uma etapa vazia na tela.
    if (newTeams.length || newReserves.length) {
      updatedBatches.push({
        number: updatedBatches.length + 1,
        teams: newTeams,
        reserves: newReserves,
        drawnAt,
        playerCount: newTeams.reduce((sum, team) => sum + team.players.length, 0) + newReserves.length,
      });
    }

    const result = {
      eventDate: args.eventDate,
      teams: [...completedTeams, ...newTeams],
      reserves: [...saved.reserves, ...newReserves],
      batches: updatedBatches,
      drawnAt,
    };

    if (existing) await ctx.db.patch(existing._id, { value: JSON.stringify(result) });
    else await ctx.db.insert("configuracoes", { key, value: JSON.stringify(result) });
    return { created: true, result };
  },
});


// Permite transferir jogadores entre equipes mantendo o sorteio e a confirmação salvos.
export const adjustTeamsForEvent = internalMutation({
  args: { eventDate: v.string(), teams: v.array(teamValidator), reserves: v.array(v.string()) },
  returns: v.object({ updated: v.boolean(), result: resultValidator }),
  handler: async (ctx, args) => {
    const key = keyFor(args.eventDate);
    const row = await ctx.db.query("configuracoes").withIndex("by_key", q => q.eq("key", key)).first();
    if (!row) throw new Error("Não existe sorteio salvo para este jogo.");
    const saved = parseResult(row.value);
    if (!saved) throw new Error("Não foi possível validar o sorteio salvo.");
    const allNames = [...args.teams.flatMap(team => team.players), ...args.reserves];
    const unique = new Set(allNames.map(normalizeName));
    const original = [...saved.teams.flatMap(team => team.players), ...saved.reserves];
    if (unique.size !== allNames.length || allNames.length !== original.length ||
        original.some(name => !unique.has(normalizeName(name)))) {
      throw new Error("Ajuste inválido: cada jogador deve permanecer em apenas um time ou nas reservas.");
    }
    const assignment = new Map();
    args.teams.forEach(team => team.players.forEach(name => assignment.set(normalizeName(name), team.name)));
    const teams = saved.teams.map(team => ({
      ...team,
      players: allNames.filter(name => assignment.get(normalizeName(name)) === team.name)
    }));
    const reserves = args.reserves;
    const batches = [{
      number: 1, teams, reserves, drawnAt: Date.now(),
      playerCount: teams.reduce((sum, team) => sum + team.players.length, 0) + reserves.length
    }];
    const result = { ...saved, teams, reserves, batches, revezamento: undefined };
    await ctx.db.patch(row._id, { value: JSON.stringify(result) });
    return { updated: true, result };
  },
});

export const drawRotationForEvent = internalMutation({
  args: { eventDate: v.string() },
  returns: v.object({ created: v.boolean(), result: resultValidator }),
  handler: async (ctx, args) => {
    const key = keyFor(args.eventDate);
    const row = await ctx.db.query("configuracoes").withIndex("by_key", q => q.eq("key", key)).first();
    if (!row) throw new Error("Realize o sorteio dos times primeiro.");
    const saved = parseResult(row.value);
    if (!saved) throw new Error("Não foi possível validar o sorteio salvo.");
    if (saved.revezamento) return { created: false, result: saved };
    const reserves = [...saved.reserves];
    if (!reserves.length) throw new Error("Não há reservas para sortear o revezamento.");
    const available = saved.teams.flatMap(team => team.players.map(player => ({ player, team: team.name })));
    if (!available.length) throw new Error("Não há titulares disponíveis para revezar.");

    // Histórico global: prioriza titulares que nunca foram escolhidos ou que
    // participaram menos vezes. Em caso de empate, prioriza quem está há mais
    // jogos sem sair. O sorteio continua aleatório entre candidatos equivalentes.
    const historyKey = "historico_revezamento";
    const historyRow = await ctx.db.query("configuracoes").withIndex("by_key", q => q.eq("key", historyKey)).first();
    let history = [];
    try {
      const parsed = JSON.parse(historyRow?.value || "[]");
      if (Array.isArray(parsed)) history = parsed.filter(item =>
        item && typeof item.eventDate === "string" && Array.isArray(item.players)
      );
    } catch {}
    // Substitui eventual registro da mesma partida (ex.: sorteio desfeito e refeito).
    history = history.filter(item => item.eventDate !== args.eventDate);

    const usage = new Map();
    const lastSelected = new Map();
    history.forEach((entry, index) => {
      entry.players.forEach(name => {
        if (typeof name !== "string") return;
        const normalized = normalizeName(name);
        usage.set(normalized, (usage.get(normalized) || 0) + 1);
        lastSelected.set(normalized, index);
      });
    });

    const rotation = [];
    for (const reserve of reserves) {
      if (!available.length) break;
      const teamCounts = new Map();
      rotation.forEach(item => teamCounts.set(item.team, (teamCounts.get(item.team) || 0) + 1));
      const leastUsedInMatch = Math.min(...available.map(item => teamCounts.get(item.team) || 0));
      const teamCandidates = available.filter(item => (teamCounts.get(item.team) || 0) === leastUsedInMatch);
      const leastHistoricalUse = Math.min(...teamCandidates.map(item => usage.get(normalizeName(item.player)) || 0));
      const fairCandidates = teamCandidates.filter(item => (usage.get(normalizeName(item.player)) || 0) === leastHistoricalUse);
      const oldestLastSelection = Math.min(...fairCandidates.map(item => lastSelected.get(normalizeName(item.player)) ?? -1));
      const candidates = fairCandidates.filter(item => (lastSelected.get(normalizeName(item.player)) ?? -1) === oldestLastSelection);
      const chosen = candidates[Math.floor(Math.random() * candidates.length)];
      rotation.push({ reserve, player: chosen.player, team: chosen.team });
      available.splice(available.findIndex(item => normalizeName(item.player) === normalizeName(chosen.player)), 1);
    }

    history.push({ eventDate: args.eventDate, players: rotation.map(item => item.player) });
    // Mantém os últimos 100 jogos para limitar o tamanho do registro.
    history = history.slice(-100);
    const historyValue = JSON.stringify(history);
    if (historyRow) await ctx.db.patch(historyRow._id, { value: historyValue });
    else await ctx.db.insert("configuracoes", { key: historyKey, value: historyValue });

    const result = { ...saved, revezamento: rotation };
    await ctx.db.patch(row._id, { value: JSON.stringify(result) });
    return { created: true, result };
  },
});

export const undoForNewParticipant = internalMutation({
  args: { eventDate: v.string() },
  returns: v.object({ undone: v.boolean() }),
  handler: async (ctx, args) => {
    const key = keyFor(args.eventDate);
    const row = await ctx.db.query("configuracoes").withIndex("by_key", q => q.eq("key", key)).first();
    if (!row) return { undone: false };
    const saved = parseResult(row.value);
    if (!saved) throw new Error("Não foi possível validar o sorteio salvo.");
    await ctx.db.delete(row._id);
    return { undone: true };
  },
});
