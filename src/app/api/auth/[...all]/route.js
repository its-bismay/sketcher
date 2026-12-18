import { toNextJsHandler } from 'better-auth/next-js';
import { getAuth } from '@/lib/auth/server';

export function GET(request) { return toNextJsHandler(getAuth()).GET(request); }
export function POST(request) { return toNextJsHandler(getAuth()).POST(request); }
