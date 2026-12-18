import { endpoint,json } from '@/lib/db/http';
import { getUsage } from '@/lib/db/chats';
export const GET=endpoint(async({db,ownerId})=>json(await getUsage(db,ownerId)));
