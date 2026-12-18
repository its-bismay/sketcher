import { requireSession } from '@/lib/auth/session';
export default async function AppLayout({ children }) {
  await requireSession();
  return children;
}
