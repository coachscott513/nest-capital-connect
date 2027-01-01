import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { canRunScrollStages, stageIndex, stageProgress } from '@/lib/scrollStages';
import followUp from '@/assets/biz/coach-ai-follow-up.jpg.asset.json';
import website from '@/assets/biz/coach-ai-website-updates.jpg.asset.json';
import receipts from '@/assets/biz/coach-ai-receipts.jpg.asset.json';
import tasks from '@/assets/biz/coach-ai-daily-tasks.jpg.asset.json';
import training from '@/assets/biz/coach-ai-team-training.jpg.asset.json';

export const AI_PATH = '/ai-for-business';

/** Workflows Coach One Media can help set up. Editorial only: nothing here runs, sends or publishes anything. Photos are the original Coach One illustrations. */
export const AI_STAGES = [
  { no: '01', title: 'Customer follow-up', line: 'A missed call or message becomes a drafted reply, ready for you to read and approve.', photo: followUp.url, w: 1600, h: 900, focus: '40% center', focusSm: '22% center' },
  { no: '02', title: 'Website updates & promotions', line: 'A quick note or photo becomes a draft update or special. You check the details, then post it.', photo: website.url, w: 800, h: 450, focus: '40% center', focusSm: '43% center' },
  { no: '03', title: 'Receipts & admin', line: 'Snap a receipt and keep it with your notes, organized for you to review.', photo: receipts.url, w: 1600, h: 900, focus: '60% center', focusSm: '62% center' },
  { no: '04', title: 'Daily tasks', line: 'One short list of what needs doing today, drawn from your own notes and reminders.', photo: tasks.url, w: 1600, h: 900, focus: '80% center', focusSm: '90% center' },
  { no: '05', title: 'Team training', line: 'Hands-on sessions so you and your team can use these tools with confidence.', photo: training.url, w: 1600, h: 900, focus: '50% center', focusSm: '56% center' },
] as const;

/**
 * "AI for Business": one pinned photo scene whose five topics change as the visitor scrolls the page normally.
 * Nothing intercepts the wheel or moves focus. Without motion, on short screens, in print and at build time,
 * every topic is shown as plain text in one static scene.
 */
export default function AiBusinessHero({ page = false }: { page?: boolean }) {
  const Heading = page ? 'h1' : 'h2';
  const Topic = page ? 'h2' : 'h3';
  const ref = useRef<HTMLElement>(null);
  const [live, setLive] = useState(false);
  const [active, setActive] = useState(0);

  useLayoutEffect(() => {
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    // Pinning needs overflow-x:clip on the page body (see biz.css); browsers without it get the static scene.
    const canPin = typeof CSS !== 'undefined' && !!CSS.supports?.('overflow-x', 'clip');
    const evaluate = () => setLive(canPin && canRunScrollStages({ reducedMotion: !!motion?.matches, viewportHeight: window.innerHeight, automated: navigator.webdriver === true }));
    evaluate();
    motion?.addEventListener?.('change', evaluate);
    window.addEventListener('resize', evaluate);
    return () => { motion?.removeEventListener?.('change', evaluate); window.removeEventListener('resize', evaluate); };
  }, []);

  useLayoutEffect(() => {
    if (!live) return;
    document.documentElement.classList.add('bz-seq-live');
    return () => document.documentElement.classList.remove('bz-seq-live');
  }, [live]);

  useEffect(() => {
    if (!live) { setActive(0); return; }
    let frame = 0;
    const measure = () => {
      frame = 0;
      const el = ref.current;
      const scene = el?.querySelector<HTMLElement>('.bz-seq-scene');
      if (!el || !scene) return;
      const rect = el.getBoundingClientRect();
      const pin = parseFloat(getComputedStyle(scene).top) || 0;
      setActive(stageIndex(stageProgress(rect.top, rect.height, scene.offsetHeight, pin), AI_STAGES.length));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(measure); };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); };
  }, [live]);

  const toExamples = (e: MouseEvent) => {
    const el = document.getElementById('examples');
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    el.focus({ preventScroll: true });
  };

  return (
    <section ref={ref} className="bz-seq bz-on-dark" data-live={live || undefined} aria-labelledby="bz-ai-h" style={{ '--seq-n': AI_STAGES.length } as CSSProperties}>
      <div className="bz-seq-scene">
        <div className="bz-seq-photos" aria-hidden="true">
          {AI_STAGES.map((s, i) => (
            <img key={s.no} className="bz-seq-photo" data-active={i === active || undefined} src={s.photo} alt="" width={s.w} height={s.h} decoding="async"
              loading={page && i === 0 ? 'eager' : 'lazy'} style={{ '--focus': s.focus, '--focus-sm': s.focusSm } as CSSProperties} />
          ))}
        </div>
        <Heading id="bz-ai-h" className="bz-seq-title">AI for Business.</Heading>
        <p className="bz-seq-lede">Simple ways to follow up, share updates and clear everyday admin.</p>
        <ol className="bz-seq-list">
          {AI_STAGES.map((s, i) => (
            <li key={s.no} data-active={i === active || undefined} data-past={i < active || undefined}>
              <p className="bz-seq-no bz-num">{s.no}<span aria-hidden="true"> / 05</span></p>
              <Topic className="bz-seq-name">{s.title}</Topic>
              <p className="bz-seq-line">{s.line}</p>
            </li>
          ))}
        </ol>
        <p className="bz-seq-note">Workflows Coach One Media can help set up. A person reviews every result. Photography is illustrative.</p>
        {page
          ? <a className="bz-pill" href="#examples" onClick={toExamples}>Explore practical AI</a>
          : <Link className="bz-pill" to={AI_PATH}>Explore practical AI</Link>}
        <ol className="bz-seq-progress bz-num" aria-hidden="true">
          {AI_STAGES.map((s, i) => <li key={s.no} data-active={i === active || undefined}>{s.no}</li>)}
        </ol>
      </div>
    </section>
  );
}
