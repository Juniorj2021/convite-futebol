import { v } from "convex/values";
import { internalQuery, internalMutation } from "./_generated/server";

const resultValidator = v.object({
  eventDate: v.string(),
  teams: v.array(v.object({ name: v.string(), players: v.array(v.string()) })),
  reserves: v.array(v.string()),
  drawnAt: v.number(),
});

function keyFor(eventDate) { return "sorteio:" + eventDate; }
function parseResult(value) {
  try {
    const data = JSON.parse(value);
    if (data && typeof data.eventDate === "string" && Array.isArray(data.teams) && Array.isArray(data.reserves) && typeof data.drawnAt === "number") return data;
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
    if (existing) {
      const saved = parseResult(existing.value);
      if (saved) return { created: false, result: saved };
      throw new Error("Já existe um sorteio registrado para este jogo.");
    }

    const participants = await ctx.db.query("confirmacoes")
      .withIndex("by_eventDate", q => q.eq("eventDate", args.eventDate))
      .take(500);
    if (!participants.length) throw new Error("Não há participantes confirmados para sortear.");

    const names = participants.map(person => person.name);
    for (let i = names.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [names[i], names[j]] = [names[j], names[i]];
    }
    const fullTeams = Math.floor(names.length / 5);
    const teams = Array.from({ length: fullTeams }, (_, i) => {
      let n = i + 1, label = "";
      while (n > 0) { n--; label = String.fromCharCode(65 + (n % 26)) + label; n = Math.floor(n / 26); }
      return { name: "TIME " + label, players: names.slice(i * 5, i * 5 + 5) };
    });
    const result = { eventDate: args.eventDate, teams, reserves: names.slice(fullTeams * 5), drawnAt: Date.now() };
    await ctx.db.insert("configuracoes", { key, value: JSON.stringify(result) });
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
    const drawnNames = [...saved.teams.flatMap(team => team.players), ...saved.reserves].map(n => n.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLocaleLowerCase("pt-BR"));
    const participants = await ctx.db.query("confirmacoes").withIndex("by_eventDate", q => q.eq("eventDate", args.eventDate)).take(500);
    const hasNewParticipant = participants.some(p => !drawnNames.includes(p.name.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLocaleLowerCase("pt-BR")));
    if (!hasNewParticipant) throw new Error("O sorteio só pode ser desfeito quando um novo jogador entrar na lista.");
    await ctx.db.delete(row._id);
    return { undone: true };
  },
});
