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
const resultValidator = v.object({
  eventDate: v.string(),
  teams: v.array(teamValidator),
  reserves: v.array(v.string()),
  batches: v.array(batchValidator),
  drawnAt: v.number(),
});

function keyFor(eventDate) { return "sorteio:" + eventDate; }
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
    return { ...data, batches };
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
    const alreadyDrawn = new Set([
      ...saved.teams.flatMap(team => team.players),
      ...saved.reserves,
    ].map(normalizeName));
    const names = participants
      .filter(person => !alreadyDrawn.has(normalizeName(person.name)))
      .map(person => person.name);

    if (!names.length) {
      if (saved.batches.length) throw new Error("Ainda não chegaram novos jogadores para realizar outro sorteio.");
      throw new Error("Não há participantes confirmados para sortear.");
    }

    for (let i = names.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [names[i], names[j]] = [names[j], names[i]];
    }

    const firstTeamIndex = saved.teams.length;
    const newTeams = [];
    for (let i = 0; i < names.length; i += 5) {
      newTeams.push({ name: teamName(firstTeamIndex + newTeams.length), players: names.slice(i, i + 5) });
    }
    const drawnAt = Date.now();
    const batch = {
      number: saved.batches.length + 1,
      teams: newTeams,
      reserves: [],
      drawnAt,
      playerCount: names.length,
    };
    const result = {
      eventDate: args.eventDate,
      teams: [...saved.teams, ...newTeams],
      reserves: saved.reserves,
      batches: [...saved.batches, batch],
      drawnAt,
    };

    if (existing) await ctx.db.patch(existing._id, { value: JSON.stringify(result) });
    else await ctx.db.insert("configuracoes", { key, value: JSON.stringify(result) });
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
