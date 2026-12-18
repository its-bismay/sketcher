import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { Logo } from '@/components/layout/logo';
import { ThemeToggle } from '@/components/layout/theme-toggle';

export default async function AuthLayout({ children }) {
  if (await getSession()) redirect('/dashboard');
  return <div className="flex min-h-svh flex-col"><header className="flex items-center justify-between border-b px-5 py-4 sm:px-10"><Logo/><ThemeToggle/></header><main className="flex flex-1 items-center justify-center p-6 py-14">{children}</main></div>;
}
