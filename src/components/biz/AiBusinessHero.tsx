import type { MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import learnPhoto from '@/assets/biz/coach-gateway-learn.jpg.asset.json';

export const AI_PATH = '/ai-for-business';

/** "AI for Business" photo stage: the Coach One banner treatment with the original Coach One training photo (illustrative). */
export default function AiBusinessHero({ page = false }: { page?: boolean }) {
  const Heading = page ? 'h1' : 'h2';
  const toExamples = (e: MouseEvent) => {
    const el = document.getElementById('examples');
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    el.focus({ preventScroll: true });
  };
  return (
    <section className="bz-coach bz-on-dark bz-coach-photo bz-ai-photo" aria-labelledby="bz-ai-h">
      <img className="bz-coach-image" src={learnPhoto.url} width={1536} height={1024} decoding="async" {...(page ? { fetchpriority: 'high' } : { loading: 'lazy' as const })}
        alt="Illustrative training scene: an instructor helps an adult learner at a laptop while others take notes." />
      <p className="bz-coach-eyebrow bz-caps">Practical AI</p>
      <Heading id="bz-ai-h">AI for Business.</Heading>
      <p className="bz-coach-body">Simple ways to follow up, share updates and clear everyday admin.</p>
      {page
        ? <a className="bz-pill" href="#examples" onClick={toExamples}>Explore practical AI</a>
        : <Link className="bz-pill" to={AI_PATH}>Explore practical AI</Link>}
    </section>
  );
}
