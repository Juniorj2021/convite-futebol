import { v } from "convex/values";
import { internalQuery, internalMutation } from "./_generated/server";

export const get = internalQuery({
  args: {},
  returns: v.union(v.string(), v.null()),
  handler: async (ctx) => {
    const row = await ctx.db.query("configuracoes")
      .withIndex("by_key", q => q.eq("key", "evento:manual"))
      .first();
    return row?.value || null;
  },
});

export const set = internalMutation({
  args: { eventDate: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const key = "evento:manual";
    const row = await ctx.db.query("configuracoes")
      .withIndex("by_key", q => q.eq("key", key))
      .first();
    if (!args.eventDate) {
      if (row) await ctx.db.delete(row._id);
    } else if (row) {
      await ctx.db.patch(row._id, { value: args.eventDate });
    } else {
      await ctx.db.insert("configuracoes", { key, value: args.eventDate });
    }
    return null;
  },
});
