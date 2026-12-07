import { cronJobs } from "convex/server";

// PAUSADO TEMPORARIAMENTE: a rotina de limpeza estava apagando confirmações
// que deveriam permanecer disponíveis. Reativar somente após corrigir e validar
// a seleção/paginação dos registros e o cálculo do prazo de cada evento.
const crons = cronJobs();

export default crons;
