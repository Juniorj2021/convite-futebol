import {v} from "convex/values";
import {internalMutation,internalQuery,query} from "./_generated/server";
import {internal} from "./_generated/api";
export const publicListForEvent=query({args:{eventDate:v.string()},returns:v.array(v.object({name:v.string(),createdAt:v.number()})),handler:async(ctx,args)=>(await ctx.db.query("confirmacoes").withIndex("by_eventDate",q=>q.eq("eventDate",args.eventDate)).order("asc").take(500)).map(({name,createdAt})=>({name,createdAt})).sort((a,b)=>a.name.localeCompare(b.name,"pt-BR"))});
export const listForEvent=internalQuery({args:{eventDate:v.string()},returns:v.array(v.object({_id:v.id("confirmacoes"),name:v.string(),createdAt:v.number()})),handler:async(ctx,args)=>(await ctx.db.query("confirmacoes").withIndex("by_eventDate",q=>q.eq("eventDate",args.eventDate)).order("asc").take(500)).map(({_id,name,createdAt})=>({_id,name,createdAt})).sort((a,b)=>a.name.localeCompare(b.name,"pt-BR"))});
export const addForEvent=internalMutation({args:{eventDate:v.string(),name:v.string(),normalizedName:v.string(),cancellationToken:v.string(),notify:v.optional(v.boolean())},returns:v.object({duplicate:v.boolean(),participant:v.object({name:v.string(),createdAt:v.number()}),cancellationToken:v.string()}),handler:async(ctx,args)=>{
 const existing=await ctx.db.query("confirmacoes").withIndex("by_eventDate_and_normalizedName",q=>q.eq("eventDate",args.eventDate).eq("normalizedName",args.normalizedName)).first();
 if(existing)return{duplicate:true,participant:{name:existing.name,createdAt:existing.createdAt},cancellationToken:""};
 const createdAt=Date.now();await ctx.db.insert("confirmacoes",{eventDate:args.eventDate,name:args.name,normalizedName:args.normalizedName,createdAt,cancellationToken:args.cancellationToken});
 const rows=await ctx.db.query("confirmacoes").withIndex("by_eventDate",q=>q.eq("eventDate",args.eventDate)).take(500);
 if(args.notify!==false){
  await ctx.scheduler.runAfter(0,internal.push.sendNotification,{title:"⚽ Novo jogador confirmado!",body:args.name+" confirmou presença para o próximo futebol.",kind:"new-player",url:"/"});
  if(rows.length===10)await ctx.scheduler.runAfter(0,internal.push.sendNotification,{title:"🎉⚽ É OFICIAL: VAI TER FUTEBOL!",body:"Batemos 10 jogadores confirmados! Prepare o colete: nosso futebol está confirmado. Bora pro campo!",kind:"confirmed",url:"/"});
 }
 return{duplicate:false,participant:{name:args.name,createdAt},cancellationToken:args.cancellationToken};
}});
export const cancelForEvent=internalMutation({args:{eventDate:v.string(),normalizedName:v.string(),name:v.string(),cancellationToken:v.optional(v.string())},returns:v.boolean(),handler:async(ctx,args)=>{const row=await ctx.db.query("confirmacoes").withIndex("by_eventDate_and_normalizedName",q=>q.eq("eventDate",args.eventDate).eq("normalizedName",args.normalizedName)).first();if(!row)return false;await ctx.db.delete(row._id);const arrivalKey="chegadas:"+args.eventDate;const arrivalRow=await ctx.db.query("configuracoes").withIndex("by_key",q=>q.eq("key",arrivalKey)).first();if(arrivalRow){let arrivals=[];try{const parsed=JSON.parse(arrivalRow.value);if(Array.isArray(parsed))arrivals=parsed.filter(name=>typeof name==="string"&&name.normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLocaleLowerCase("pt-BR")!==args.normalizedName);}catch{}await ctx.db.patch(arrivalRow._id,{value:JSON.stringify(arrivals)});}await ctx.scheduler.runAfter(0,internal.push.sendNotification,{title:"↩️ Jogador saiu da lista",body:args.name+" retirou seu nome da lista de confirmados.",kind:"player-removed",url:"/"});return true;}});
export const removeExpired=internalMutation({args:{},returns:v.number(),handler:async ctx=>{
 const now=Date.now();
 const validDate=eventDate=>{
  if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(eventDate))return false;
  const parsed=new Date(eventDate+"T12:00:00Z");
  return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===eventDate;
 };
 const timeFor=async eventDate=>{
  if(!validDate(eventDate))return null;
  const day=new Date(eventDate+"T12:00:00Z").getUTCDay();
  const setting=await ctx.db.query("configuracoes").withIndex("by_key",q=>q.eq("key","horario:"+eventDate)).first();
  // Dias oficiais: segunda e quinta às 19h. Outros dias só usam horário
  // explicitamente configurado; nunca presumir 06h e apagar presença por engano.
  const time=setting?.value??(day===1||day===4?"19:00":null);
  return typeof time==="string"&&/^([01]\\d|2[0-3]):[0-5]\\d$/.test(time)?time:null;
 };
 const expired=async eventDate=>{
  const time=await timeFor(eventDate);
  if(!time)return false;
  const start=new Date(eventDate+"T"+time+":00-03:00").getTime();
  return Number.isFinite(start)&&now>=start+5*60*60*1000;
 };
 let removed=0;
 // Paginação: não limitar a leitura aos 500 registros mais antigos.
 // A cada página, apagar somente os eventos cujo prazo real já terminou.
 let cursor=null;
 let done=false;
 while(!done){
  const page=await ctx.db.query("confirmacoes").withIndex("by_eventDate").order("asc").paginate({numItems:200,cursor});
  for(const row of page.page){
   if(await expired(row.eventDate)){
    await ctx.db.delete(row._id);
    removed++;
   }
  }
  cursor=page.continueCursor;
  done=page.isDone;
 }
 // Metadados de chegada/sorteio são removidos somente depois do mesmo prazo
 // de cinco horas, também com paginação para não deixar eventos presos.
 for(const prefix of ["chegadas:","sorteio:"]){
  let configCursor=null;
  let configDone=false;
  while(!configDone){
   const page=await ctx.db.query("configuracoes").withIndex("by_key",q=>q.gte("key",prefix).lt("key",prefix+"~")).paginate({numItems:200,cursor:configCursor});
   for(const row of page.page){
    const eventDate=row.key.slice(prefix.length);
    if(await expired(eventDate))await ctx.db.delete(row._id);
   }
   configCursor=page.continueCursor;
   configDone=page.isDone;
  }
 }
 return removed;
}});

export const restoreFromDevelopment=internalMutation({args:{eventDate:v.string(),participants:v.array(v.object({name:v.string(),createdAt:v.number()}))},returns:v.number(),handler:async(ctx,args)=>{let inserted=0;for(const participant of args.participants){const normalizedName=normalizeName(participant.name);const existing=await ctx.db.query("confirmacoes").withIndex("by_eventDate_and_normalizedName",q=>q.eq("eventDate",args.eventDate).eq("normalizedName",normalizedName)).first();if(existing)continue;await ctx.db.insert("confirmacoes",{eventDate:args.eventDate,name:participant.name,normalizedName,createdAt:participant.createdAt,cancellationToken:crypto.randomUUID()});inserted++;}return inserted;}});

export const moveConfirmedParticipants=internalMutation({args:{fromEventDate:v.string(),toEventDate:v.string()},returns:v.object({moved:v.number(),names:v.array(v.string())}),handler:async(ctx,args)=>{
 const expected=["Danilo","J Junior","Tavares","Vinicios"];
 const source=await ctx.db.query("confirmacoes").withIndex("by_eventDate",q=>q.eq("eventDate",args.fromEventDate)).collect();
 const target=await ctx.db.query("confirmacoes").withIndex("by_eventDate",q=>q.eq("eventDate",args.toEventDate)).collect();
 if(source.length!==expected.length||expected.some(name=>!source.some(row=>row.name===name)))throw new Error("A lista de origem não corresponde às quatro confirmações verificadas; nenhuma alteração foi feita.");
 if(target.length!==0)throw new Error("A data de destino não está vazia; nenhuma alteração foi feita.");
 for(const row of source)await ctx.db.patch(row._id,{eventDate:args.toEventDate});
 return{moved:source.length,names:source.map(row=>row.name).sort()};
}});
