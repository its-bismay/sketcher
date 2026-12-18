import { convertToModelMessages,createUIMessageStream,createUIMessageStreamResponse,streamText,toUIMessageStream,isStepCount } from 'ai';
import { endpoint,body,ApiError } from '@/lib/db/http';
import { ownedChat,chatRequest,consumeCredit } from '@/lib/db/chats';
import { ownedFile } from '@/lib/db/files';
import { reserveGeminiRequest } from '@/lib/ai/rate-limit.mjs';
import { createSketcherGemini } from '@/lib/ai/gemini';
import { createAgentTools,summarizeCanvas,summarizeDocument } from '@/lib/ai/agent-tools';
import { agentInstructions } from '@/lib/ai/prompt';
import { parseMarkdown } from '@/lib/ai/document';

export const maxDuration=120;
function safeError(error){
  const message=String(error?.message||'');
  if(error?.statusCode===429||/RESOURCE_EXHAUSTED|rate limit|request limit|429/i.test(message))return 'Gemini request limit reached. Wait up to one minute and try again. Completed changes are saved.';
  if(error?.statusCode===503||/high demand|UNAVAILABLE/i.test(message))return 'Gemini is temporarily overloaded. Try again shortly. Completed changes are saved.';
  return 'Generation interrupted. Completed changes are saved. Please try again.';
}

export const POST=endpoint(async({request,db,ownerId})=>{
  const {id,message}=await body(request,chatRequest);
  const chat=await ownedChat(db,ownerId,id);
  if(chat.messages.some(m=>m.id===message.id))throw new ApiError(409,'This message was already submitted.');
  if(chat.messages.length>=100||Buffer.byteLength(JSON.stringify(chat.messages))>1_000_000)throw new ApiError(400,'Chat is full. Start a new chat to continue.');
  const file=await ownedFile(db,ownerId,chat.fileId.toString());
  const reservation=await reserveGeminiRequest(db.collection('rate_limits'),{key:'chat:'+ownerId,limit:10});
  if(!reservation.allowed)return Response.json({error:'Too many prompts. Wait briefly and try again.'},{status:429,headers:{'Retry-After':String(Math.ceil(reservation.retryAfterMs/1000)),'Cache-Control':'no-store'}});
  const collection=db.collection('chats'),token=crypto.randomUUID();
  const filter={_id:chat._id,ownerId,runToken:token};
  const lease=await collection.updateOne({_id:chat._id,ownerId,updatedAt:chat.updatedAt,$or:[{runningUntil:{$exists:false}},{runningUntil:{$lt:new Date()}}]},{$set:{runToken:token,runningUntil:new Date(Date.now()+180000)}});
  if(!lease.modifiedCount)throw new ApiError(409,'This chat is already generating or has changed. Reload it and retry.');
  const original=[...chat.messages,message];
  const title=chat.messages.length?chat.title:message.parts[0].text.slice(0,75);
  let usage;
  try{usage=await consumeCredit(db,ownerId);}
  catch(error){await collection.updateOne(filter,{$unset:{runToken:'',runningUntil:''}});throw error;}
  let revision=file.updatedAt;
  const stream=createUIMessageStream({
    originalMessages:original,
    onError:safeError,
    async execute({writer}) {
      writer.write({type:'start'});
      writer.write({type:'data-usage',data:usage,transient:true});
      const tools=createAgentTools({initialCanvas:file.canvas,initialDocument:file.document,signal:request.signal,parseMarkdown,commit:async(changes,{fit})=>{
        // Never overwrite edits from another tab or a file trashed during generation.
        const now=new Date(Math.max(Date.now(),revision.getTime()+1));
        const result=await db.collection('files').updateOne({_id:file._id,ownerId,trashedAt:null,updatedAt:revision},{$set:{...changes,updatedAt:now}});
        if(!result.modifiedCount)throw new Error('File changed elsewhere. Stop and reload the file before continuing.');
        revision=now;
        writer.write({type:'data-workspace',data:{...changes,fit:!!fit},transient:true});
      }});
      const context=JSON.stringify({title:file.title,canvas:summarizeCanvas(file.canvas),document:summarizeDocument(file.document)});
      const result=streamText({model:createSketcherGemini(db),instructions:agentInstructions+'\nCurrent file context (JSON): '+context,
        messages:await convertToModelMessages(original,{ignoreIncompleteToolCalls:true}),tools,stopWhen:isStepCount(8),maxRetries:1,abortSignal:request.signal,onError:({error})=>console.warn('Gemini stream error:',error?.name,error?.statusCode||'unknown')});
      writer.merge(toUIMessageStream({stream:result.stream,sendStart:false,onError:safeError}));
    },
    async onEnd({messages}){
      // Incomplete streams may contain partial tools; keep only finished parts for reusable history.
      const cleaned=messages.map(m=>({...m,parts:m.parts.filter(p=>!p.type.startsWith('tool-')||['output-available','output-error','output-denied'].includes(p.state))})).filter(m=>m.parts.length);
      try{await collection.updateOne(filter,{$set:{messages:cleaned,title,updatedAt:new Date()},$unset:{runToken:'',runningUntil:''}});}
      catch(error){console.error('Chat persistence failed:',error.name);throw error;}
    },
  });
  return createUIMessageStreamResponse({stream,keepAliveMs:15000,consumeSseStream:async({stream:copy})=>{try{for await(const chunk of copy){void chunk;}}catch{/* The original stream reports errors. */}}});
});
