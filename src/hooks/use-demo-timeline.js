'use client';
import { useEffect, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { DEMO_LENGTH } from '@/content/demo-scenarios';

export function useDemoTimeline(count, ref) {
  const [visible, setVisible] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [time, setTime] = useState(0);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.05 });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  useEffect(() => {
    if (!visible || !playing || reducedMotion) return;
    const timer = setInterval(() => {
      if (!document.hidden) setTime(t => t + 80);
    }, 80);
    return () => clearInterval(timer);
  }, [visible, playing, reducedMotion]);
  return { reducedMotion, sceneKey: Math.floor(time / DEMO_LENGTH), index: Math.floor(time / DEMO_LENGTH) % count, elapsed: reducedMotion ? 14500 : time % DEMO_LENGTH, playing: playing && !reducedMotion, toggle: () => setPlaying(p => !p), replay: () => { setTime(t => Math.floor(t / DEMO_LENGTH) * DEMO_LENGTH); setPlaying(true); }, select: index => setTime(index * DEMO_LENGTH) };
}
