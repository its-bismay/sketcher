'use client';
import { useTheme } from 'next-themes';
import { Sun, Moon } from 'lucide-react';
import { Button } from '@/components/ui/button';
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  function toggle() {
    const target = resolvedTheme === 'dark' ? 'light' : 'dark';
    const system = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    setTheme(target === system ? 'system' : target);
  }
  return <Button variant="ghost" size="icon-lg" onClick={toggle} aria-label="Toggle light and dark theme" title="Toggle theme"><Moon className="dark:hidden"/><Sun className="hidden dark:block"/></Button>;
}
