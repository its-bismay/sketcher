'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { siGoogle } from 'simple-icons';
import { toast } from 'sonner';
import { authClient } from '@/lib/auth/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';

export function AuthForm({ signup = false }) {
  const router = useRouter();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [show, setShow] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const values = { email: String(data.get('email')).trim(), password: String(data.get('password')) };
    setBusy('email'); setError('');
    try {
      const result = signup
        ? await authClient.signUp.email({ ...values, name: String(data.get('name')).trim(), callbackURL: '/dashboard' })
        : await authClient.signIn.email({ ...values, callbackURL: '/dashboard' });
      if (result.error) throw new Error(result.error.message || 'Unable to sign in.');
      router.replace('/dashboard'); router.refresh();
    } catch (err) { setError(err.message); toast.error(err.message); }
    finally { setBusy(''); }
  }

  async function google() {
    if (busy) return;
    setBusy('google'); setError('');
    try {
      const result = await authClient.signIn.social({ provider: 'google', callbackURL: '/dashboard', errorCallbackURL: '/login?oauth=failed' });
      if (result.error) throw new Error(result.error.message || 'Google sign-in failed.');
    } catch (err) { setError(err.message); toast.error(err.message); setBusy(''); }
  }

  return <div className="w-full max-w-sm">
    <h1 className="text-3xl font-semibold tracking-tight">{signup ? 'Create your account' : 'Welcome back'}</h1>
    <p className="mt-2 text-sm text-muted-foreground">{signup ? 'Start your own design workspace.' : 'Sign in to your Sketcher workspace.'}</p>
    <Button variant="outline" className="mt-7 h-11 w-full" onClick={google} disabled={!!busy}>{busy === 'google' ? <Loader2 className="animate-spin" /> : <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 fill-current"><path d={siGoogle.path}/></svg>} Continue with Google</Button>
    <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground"><div className="h-px flex-1 bg-border"/>or use email<div className="h-px flex-1 bg-border"/></div>
    <form method="post" onSubmit={submit} className="space-y-4" onInput={() => setError('')}>
      {signup && <Field className="gap-2"><FieldLabel htmlFor="name">Full name</FieldLabel><Input className="h-11" id="name" name="name" autoComplete="name" maxLength={100} required /></Field>}
      <Field className="gap-2"><FieldLabel htmlFor="email">Email</FieldLabel><Input className="h-11" id="email" name="email" type="email" autoComplete="username" spellCheck={false} required /></Field>
      <Field className="gap-2"><FieldLabel htmlFor="password">Password</FieldLabel><div className="relative"><Input className="h-11 pr-12" id="password" name="password" type={show ? 'text' : 'password'} autoComplete={signup ? 'new-password' : 'current-password'} minLength={signup ? 8 : undefined} maxLength={128} required aria-describedby={signup ? 'password-help' : undefined}/><Button type="button" variant="ghost" size="icon" className="absolute right-1 top-1" aria-label="Show password" aria-pressed={show} onClick={() => setShow(!show)}>{show ? <EyeOff/> : <Eye/>}</Button></div>{signup && <p id="password-help" className="text-xs text-muted-foreground">At least 8 characters.</p>}</Field>
      {error && <FieldError>{error}</FieldError>}
      <Button type="submit" className="h-11 w-full" disabled={!!busy}>{busy === 'email' && <Loader2 className="animate-spin"/>}{signup ? 'Create account' : 'Sign in'}</Button>
    </form>
    <p className="mt-6 text-center text-sm text-muted-foreground">{signup ? 'Already have an account?' : 'New to Sketcher?'} <Link href={signup ? '/login' : '/signup'} className="font-medium text-foreground underline underline-offset-4">{signup ? 'Sign in' : 'Create account'}</Link></p>
  </div>;
}
