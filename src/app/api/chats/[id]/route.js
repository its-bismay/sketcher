import { endpoint,json,ApiError } from '@/lib/db/http';
import { ownedChat,publicChat } from '@/lib/db/chats';
export const GET=endpoint(async({db,ownerId,params})=>json(publicChat(await ownedChat(db,ownerId,params.id))));
export const DELETE=endpoint(async({db,ownerId,params})=>{
  const chat=await ownedChat(db,ownerId,params.id);
  const result=await db.collection('chats').deleteOne({_id:chat._id,ownerId,$or:[{runningUntil:{$exists:false}},{runningUntil:{$lt:new Date()}}]});
  if(!result.deletedCount)throw new ApiError(409,'Stop generation before deleting this chat.');
  return json({ok:true});
});
