import { AuthForm } from '@/components/auth/auth-form';
export const metadata = { title: 'Sign in — Sketcher' };
export default async function Login({ searchParams }) {
  const failed = (await searchParams).oauth === 'failed';
  return <div className="w-full max-w-sm">{failed && <p role="alert" className="mb-5 rounded-lg border p-3 text-sm text-destructive">Google sign-in could not be completed. Please try again.</p>}<AuthForm/></div>;
}
