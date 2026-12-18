import { endpoint,json } from '@/lib/db/http';
import { ownedFile } from '@/lib/db/files';
import { publicChat } from '@/lib/db/chats';
export const GET=endpoint(async({db,ownerId,params})=>{
  const file=await ownedFile(db,ownerId,params.id);
  const chats=await db.collection('chats').find({ownerId,fileId:file._id},{projection:{messages:0}}).sort({updatedAt:-1}).limit(100).toArray();
  return json(chats.map(c=>publicChat(c,{messages:false})));
});
export const POST=endpoint(async({db,ownerId,params})=>{
  const file=await ownedFile(db,ownerId,params.id),now=new Date();
  const chat={ownerId,fileId:file._id,title:'New chat',messages:[],createdAt:now,updatedAt:now};
  const {insertedId}=await db.collection('chats').insertOne(chat);
  return json(publicChat({...chat,_id:insertedId}),201);
});
