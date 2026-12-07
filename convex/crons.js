import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Executa a verificação a cada 15 minutos; remove cada evento somente
// depois de completar 5 horas do horário agendado.
crons.interval("cleanup-expired-attendance", { minutes: 15 }, internal.confirmacoes.removeExpired, {});

export default crons;
