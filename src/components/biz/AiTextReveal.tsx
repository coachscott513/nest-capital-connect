import { useEffect, useRef, type ReactNode } from 'react';

/** Readable by default. Only the text moves; native scrolling controls both directions. */
export default function AiTextReveal({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    const measure = () => {
      frame = 0;
      if (motion.matches) {
        el.removeAttribute('data-text-enhanced');
        el.style.removeProperty('--ai-text-progress');
        return;
      }
      const top = el.getBoundingClientRect().top;
      const height = window.innerHeight;
      const focused = el.contains(document.activeElement) || !!el.closest('article')?.matches(':focus-within');
      const progress = focused ? 1 : Math.min(1, Math.max(0, (height * .94 - top) / (height * .46)));
      el.style.setProperty('--ai-text-progress', String(progress));
      el.setAttribute('data-text-enhanced', 'true');
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    document.addEventListener('focusin', schedule);
    document.addEventListener('focusout', schedule);
    motion.addEventListener('change', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      document.removeEventListener('focusin', schedule);
      document.removeEventListener('focusout', schedule);
      motion.removeEventListener('change', schedule);
      el.removeAttribute('data-text-enhanced');
      el.style.removeProperty('--ai-text-progress');
    };
  }, []);
  return <div ref={ref} className={`bz-text-reveal ${className}`}>{children}</div>;
}
