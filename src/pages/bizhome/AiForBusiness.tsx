import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import SEOHead from '@/components/SEOHead';
import BizShell from '@/components/biz/BizShell';
import AiGateway from '@/components/biz/AiGateway';
import { AI_LEARN } from '@/components/biz/AiBusinessHero';
import { COACH_ONE_URL } from '@/components/biz/CoachOneBanner';
import { resolveMarket } from '@/markets/config';
import followUp from '@/assets/biz/coach-ai-follow-up.jpg.asset.json';
import website from '@/assets/biz/coach-ai-website-updates.jpg.asset.json';
import receipts from '@/assets/biz/coach-ai-receipts.jpg.asset.json';
import tasks from '@/assets/biz/coach-ai-daily-tasks.jpg.asset.json';
import training from '@/assets/biz/coach-ai-team-training.jpg.asset.json';
import workspace from '@/assets/biz/coach-gateway-home.jpg.asset.json';

const BASE = 'https://www.capitaldistrictnest.com';

/** Editorial examples only: nothing on this page runs a model, sends a message or publishes anything. */
export const AI_READS = [
  {
    id: 'inquiries', heading: 'Follow up with confidence.',
    body: 'When a call or message slips past on a busy day, AI can draft a helpful reply from your real hours, services and prices. You read it, adjust it and send it.',
    photo: followUp.url, w: 1600, h: 900, focus: '32% center', alt: 'Illustration: a shop window lit after closing on a rainy evening street.',
    steps: [
      'Capture the missed inquiry: who asked, what they asked for and how to reach them.',
      'Ask AI to draft a reply using your actual hours, services and prices.',
      'Read the draft, correct anything that is off, and approve it before it is sent.',
    ],
    prompt: 'Draft a short, friendly reply to this customer. Use only the business details I pasted below, and ask one question if something is unclear.',
  },
  {
    id: 'specials', heading: 'Turn a quick note into your next special.',
    body: 'A voice note or a photo of the specials board becomes a draft promotion and a matching website update, ready for you to check and post.',
    photo: website.url, w: 800, h: 450, focus: '38% center', small: true, alt: 'Illustration: a florist in an apron working at a laptop among flowers.',
    steps: [
      'Record a voice note or take a photo of this week’s special.',
      'Ask AI for a promotion and a matching website update, as drafts.',
      'Check the price, dates and availability, then post it yourself.',
    ],
    prompt: 'Turn this note into a two-sentence special and a short website update. Keep my price and dates exactly as written and flag anything missing.',
  },
  {
    id: 'receipts', heading: 'Keep the everyday details together.',
    body: 'Receipts and scribbled notes are easier to act on in one place. Capture them as they happen, then decide what comes next.',
    photo: receipts.url, w: 1600, h: 900, focus: '58% center', alt: 'Illustration: hands photographing a paper receipt on a wooden desk.',
    steps: [
      'Snap the receipt or jot the note as soon as it happens.',
      'Keep them together in your client hub, grouped by vendor, date or job.',
      'Check the details read from each one, then choose your next actions.',
    ],
    prompt: 'List the vendor, date and total from this receipt, then suggest a to-do if something needs a follow-up. Mark anything you could not read.',
    aside: 'This helps you stay organized. It is not tax or accounting advice.',
  },
] as const;

const COACH_LINKS = [
  { kicker: 'Learn', label: 'Practical AI learning', href: 'https://coachonemedia.com/learn', note: 'Topics and live training from Coach One Media. Some topics are planned and not yet available.', go: 'Explore learning' },
  { kicker: 'Watch', label: 'Four short business introductions', href: 'https://coachonemedia.com/locations/capital-district#lessons', note: 'Meet Coach One Media, Grants and SBA Support, New York LLC and Business Insurance. Silent, captioned, about half a minute each.', go: 'Watch the introductions' },
  { kicker: 'Clients', label: 'Client hub · Sign in', href: 'https://coachonemedia.com/portal', note: 'For existing Coach One Media clients whose workspace is already set up.', go: 'Sign in' },
];

const NewTab = () => <><span aria-hidden="true">→</span><span className="bz-sr"> (opens coachonemedia.com in a new tab)</span></>;

/** Gentle one-time reveal on ordinary scrolling. Content is fully visible without script, with reduced motion and at build time. */
function Rise({ children, className = '', as: Tag = 'div', ...rest }: { children: ReactNode; className?: string; as?: 'div' | 'article' | 'li'; id?: string; tabIndex?: number }) {
  const ref = useRef<HTMLElement>(null);
  const [state, setState] = useState<'plain' | 'hidden' | 'shown'>('plain');
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined' || navigator.webdriver === true || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.9) return;
    setState('hidden');
    const io = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) { setState('shown'); io.disconnect(); } }, { rootMargin: '0px 0px -8% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const Any = Tag as 'div';
  return <Any ref={ref as never} className={`bz-ai-rise ${className}`} data-rise={state === 'plain' ? undefined : state} {...rest}>{children}</Any>;
}

export default function AiForBusiness() {
  const { pathname, hash, key } = useLocation();
  const market = resolveMarket(pathname);

  useEffect(() => {
    if (!hash) return;
    const id = decodeURIComponent(hash.slice(1));
    let tries = 0, frame = 0;
    const go = () => {
      const el = document.getElementById(id);
      if (el) { el.scrollIntoView({ behavior: 'auto', block: 'start' }); el.focus({ preventScroll: true }); }
      else if (tries++ < 30) frame = requestAnimationFrame(go);
    };
    frame = requestAnimationFrame(go);
    // Second pass once the mobile menu has closed and released its scroll lock.
    const late = window.setTimeout(() => { tries = 30; go(); }, 450);
    return () => { cancelAnimationFrame(frame); window.clearTimeout(late); };
  }, [hash, key]);

  const toExamples = (e: MouseEvent) => {
    const el = document.getElementById('examples');
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    el.focus({ preventScroll: true });
  };

  return (
    <BizShell market={market}>
      <SEOHead
        title={`AI for Business — Learn Practical AI for Your Local Business | ${market.brand.siteName}`}
        description="Practical AI for local owners: follow up on missed inquiries, turn a quick note into your next special and keep receipts and to-dos together. Step-by-step workflows, sample prompts and learning from Coach One Media."
        canonical={`${BASE}/ai-for-business`}
      />

      <div className="bz-ai">
        <section className="bz-ai-frame bz-ai-hero" aria-labelledby="bz-ai-h">
          <AiGateway {...AI_LEARN} eager level="h1" id="bz-ai-h" eyebrow="AI for Business · Coach One Media" heading={AI_LEARN.title}
            alt="Illustration: a coach helps an adult learner at a laptop while others take notes."
            line="Simple ways to follow up, share updates and clear everyday admin."
            action={<a className="bz-gw-go" href="#examples" onClick={toExamples}>Explore the possibilities <span aria-hidden="true">→</span></a>} />
        </section>

        <section id="examples" tabIndex={-1} className="bz-ai-frame bz-ai-topics" aria-label="Practical AI examples">
          {AI_READS.map(r => (
            <Rise as="article" key={r.id} id={r.id} tabIndex={-1} className="bz-ai-topic">
              <div className={`bz-ai-media${'small' in r && r.small ? ' bz-ai-media-sm' : ''}`}>
                <img src={r.photo} alt={r.alt} width={r.w} height={r.h} loading="lazy" decoding="async" style={{ objectPosition: r.focus }} />
              </div>
              <div className="bz-ai-copy">
                <h2>{r.heading}</h2>
                <p>{r.body}</p>
                <details className="bz-ai-flow">
                  <summary>See the workflow and sample prompt</summary>
                  <div className="bz-ai-flow-in">
                    <ol>{r.steps.map(s => <li key={s}>{s}</li>)}</ol>
                    <p className="bz-ai-sample"><span>Sample prompt</span>“{r.prompt}”</p>
                    {'aside' in r && <p className="bz-ai-aside">{r.aside}</p>}
                  </div>
                </details>
              </div>
            </Rise>
          ))}
        </section>

        <section className="bz-ai-frame bz-ai-also" aria-labelledby="bz-ai-also-h">
          <h2 id="bz-ai-also-h">And for the rest of the day.</h2>
          <div className="bz-ai-also-grid">
            <Rise><AiGateway small photo={tasks.url} w={1600} h={900} focus="82% center" focusSm="88% center" level="h3" heading="Daily tasks"
              alt="Illustration: a shop owner reading a handwritten list." line="Your notes and reminders, gathered into one short list of what needs doing today." /></Rise>
            <Rise><AiGateway small photo={training.url} w={1600} h={900} focus="50% center" focusSm="56% center" level="h3" heading="Team training"
              alt="Illustration: four colleagues talking around a table with a laptop." line="Hands-on sessions so you and your team can use these tools with confidence." /></Rise>
          </div>
        </section>

        <section className="bz-ai-frame bz-ai-next" aria-labelledby="bz-ai-next-h">
          <h2 id="bz-ai-next-h">Keep going with Coach One Media.</h2>
          <ul>
            {COACH_LINKS.map(l => (
              <li key={l.href}>
                <a href={l.href} target="_blank" rel="noopener noreferrer">
                  <span className="bz-ai-kicker">{l.kicker}</span>
                  <strong>{l.label}</strong>
                  <span className="bz-ai-next-note">{l.note}</span>
                  <span className="bz-ai-next-go">{l.go} <NewTab /></span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="bz-ai-frame bz-ai-close" aria-labelledby="bz-ai-close-h">
          <AiGateway photo={workspace.url} w={1792} h={1008} focus="78% center" focusSm="74% center" id="bz-ai-close-h" heading="Let us clear your plate."
            alt="Illustration: a woman with a laptop in a bright studio, colleagues at a table behind her."
            line="Don’t want to build it yourself? Coach One Media can set these workflows up with you."
            action={<a className="bz-gw-go" href={COACH_ONE_URL} target="_blank" rel="noopener noreferrer">Explore Coach One Media <NewTab /></a>} />
          <p className="bz-seq-note">Photography on this page is illustrative.</p>
        </section>
      </div>
    </BizShell>
  );
}
