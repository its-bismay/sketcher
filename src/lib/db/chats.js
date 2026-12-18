import { ApiError, objectId } from './http.js';
import { ownedFile } from './files.js';
import { z } from 'zod';

export const chatRequest=z.strictObject({
  id:z.string().regex(/^[a-f0-9]{24}$/i),
  message:z.strictObject({id:z.string().min(1).max(160),role:z.literal('user'),parts:z.array(z.object({type:z.literal('text'),text:z.string().trim().min(1).max(48000)})).min(1).max(3)}),
});
export async function ownedChat(db,ownerId,id) {
  const chat=await db.collection('chats').findOne({_id:objectId(id),ownerId});
  if(!chat)throw new ApiError(404,'Chat not found.');
  await ownedFile(db,ownerId,chat.fileId.toString());
  return chat;
}
export function publicChat(chat,{messages=true}={}) {
  return {id:chat._id.toString(),fileId:chat.fileId.toString(),title:chat.title,createdAt:chat.createdAt,updatedAt:chat.updatedAt,...(messages?{messages:chat.messages}: {})};
}
export function creditConfig(now=new Date()){
  const limit=Number(process.env.AI_CREDITS_PER_MONTH||30);
  if(!Number.isInteger(limit)||limit<1||limit>100000)throw new Error('Invalid AI credit limit.');
  return {period:now.toISOString().slice(0,7),limit};
}
export async function getUsage(db,ownerId){
  const {period,limit}=creditConfig();
  const row=await db.collection('usage').findOne({ownerId,period});
  return {period,aiCreditsLimit:limit,aiCreditsUsed:row?.aiCreditsUsed||0};
}
export async function consumeCredit(db,ownerId){
  const {period,limit}=creditConfig(),collection=db.collection('usage');
  const query={ownerId,period};
  const pipeline=[{$set:{permitted:{$lt:[{$ifNull:['$aiCreditsUsed',0]},limit]},aiCreditsLimit:limit}},{$set:{aiCreditsUsed:{$add:[{$ifNull:['$aiCreditsUsed',0]},{$cond:['$permitted',1,0]}]},updatedAt:'$$NOW'}}];
  let row;
  try{row=await collection.findOneAndUpdate(query,pipeline,{upsert:true,returnDocument:'after'});}
  catch(e){if(e.code!==11000)throw e;row=await collection.findOneAndUpdate(query,pipeline,{returnDocument:'after'});}
  if(!row?.permitted)throw new ApiError(429,'Monthly AI credits exhausted.');
  return {period,aiCreditsLimit:limit,aiCreditsUsed:row.aiCreditsUsed};
}
