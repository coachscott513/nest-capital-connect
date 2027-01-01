import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { canRunScrollStages, stageIndex, stageProgress } from '@/lib/scrollStages';
import learn from '@/assets/biz/coach-gateway-learn.jpg.asset.json';
import followUp from '@/assets/biz/coach-ai-follow-up.jpg.asset.json';
import website from '@/assets/biz/coach-ai-website-updates.jpg.asset.json';
import receipts from '@/assets/biz/coach-ai-receipts.jpg.asset.json';
import tasks from '@/assets/biz/coach-ai-daily-tasks.jpg.asset.json';
import training from '@/assets/biz/coach-ai-team-training.jpg.asset.json';

export const AI_PATH = '/ai-for-business';

export const AI_LEARN = { title: 'Learn practical AI.', line: 'Lessons built on real work, taught by a coach.', photo: learn.url, w: 1536, h: 1024, focus: '40% 22%', focusSm: '45% center' } as const;

/** Workflows Coach One Media can help set up. Editorial only: nothing here runs, sends or publishes anything. Photos are the original Coach One illustrations. */
export const AI_STAGES = [
  { no: '01', title: 'Customer follow-up', line: 'A missed call or message becomes a drafted reply for you to approve.', photo: followUp.url, w: 1600, h: 900, focus: '40% center', focusSm: '22% center' },
  { no: '02', title: 'Website updates & promotions', line: 'A quick note or photo becomes a draft update or special.', photo: website.url, w: 800, h: 450, focus: '40% center', focusSm: '43% center' },
  { no: '03', title: 'Receipts & admin', line: 'Snap a receipt and keep it with your notes, ready to review.', photo: receipts.url, w: 1600, h: 900, focus: '60% center', focusSm: '62% center' },
  { no: '04', title: 'Daily tasks', line: 'One short list of what needs doing today.', photo: tasks.url, w: 1600, h: 900, focus: '80% center', focusSm: '90% center' },
  { no: '05', title: 'Team training', line: 'Hands-on sessions for you and your team.', photo: training.url, w: 1600, h: 900, focus: '50% center', focusSm: '56% center' },
] as const;

const SCENES = [AI_LEARN, ...AI_STAGES];

/**
 * Homepage "AI for Business" entry: the Learn practical AI photo panel, then five topics that change inside the same
 * panel as the visitor scrolls the page normally (no wheel interception, no autoplay, no moved focus).
 * Without motion, on short screens, in print and at build time it is the photo panel plus a plain list of the topics.
 */
export default function AiBusinessHero() {
  const ref = useRef<HTMLElement>(null);
  const [live, setLive] = useState(false);
  const [active, setActive] = useState(0);

  useLayoutEffect(() => {
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    // Pinning needs overflow-x:clip on the page body (see biz.css); browsers without it get the static panel.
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
      setActive(stageIndex(stageProgress(rect.top, rect.height, scene.offsetHeight, pin), SCENES.length));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(measure); };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); };
  }, [live]);

  const shown = live ? SCENES : [AI_LEARN];
  return (
    <section ref={ref} className="bz-seq" data-live={live || undefined} aria-labelledby="bz-ai-h" style={{ '--seq-n': SCENES.length } as CSSProperties}>
      <div className="bz-seq-scene">
        <div className="bz-gw bz-on-dark bz-seq-panel">
          <div className="bz-seq-photos" aria-hidden="true">
            {shown.map((s, i) => (
              <img key={s.title} className="bz-gw-img bz-seq-photo" data-active={i === active || undefined} src={s.photo} alt="" width={s.w} height={s.h} decoding="async" loading="lazy"
                style={{ '--focus': s.focus, '--focus-sm': s.focusSm } as CSSProperties} />
            ))}
          </div>
          <p className="bz-gw-eyebrow">AI for Business</p>
          <ol className="bz-seq-stack">
            {shown.map((s, i) => (
              <li key={s.title} data-active={i === active || undefined} data-past={i < active || undefined}>
                {i === 0 ? <h2 id="bz-ai-h" className="bz-gw-h">{s.title}</h2> : <h3 className="bz-gw-h">{s.title}</h3>}
                <p className="bz-gw-line">{s.line}</p>
              </li>
            ))}
          </ol>
          <Link className="bz-gw-go" to={AI_PATH}>Explore learning <span aria-hidden="true">→</span></Link>
          {live && <ol className="bz-seq-progress" aria-hidden="true">{SCENES.map((s, i) => <li key={s.title} data-active={i === active || undefined} />)}</ol>}
        </div>
        {!live && (
          <ol className="bz-seq-index">
            {AI_STAGES.map(s => <li key={s.no}><p className="bz-seq-no bz-num">{s.no}</p><h3>{s.title}</h3><p>{s.line}</p></li>)}
          </ol>
        )}
        <p className="bz-seq-note">Photography is illustrative.</p>
      </div>
    </section>
  );
}
