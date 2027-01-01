import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import SEOHead from '@/components/SEOHead';
import BizShell from '@/components/biz/BizShell';
import AiBusinessHero from '@/components/biz/AiBusinessHero';
import { COACH_ONE_URL } from '@/components/biz/CoachOneBanner';
import { resolveMarket } from '@/markets/config';

const BASE = 'https://www.capitaldistrictnest.com';

/** Editorial examples only: nothing on this page runs a model, sends a message or publishes anything. */
export const AI_READS = [
  {
    id: 'inquiries', title: 'Never miss a customer inquiry',
    intro: 'A missed call or late-night message does not have to go cold. Capture it, draft a reply, and send it once you have read it.',
    steps: [
      'Capture the missed inquiry: who asked, what they asked for and how to reach them.',
      'Ask AI to draft a helpful reply using your actual hours, services and prices.',
      'Read the draft, correct anything that is off, and approve it before it is sent.',
    ],
    prompt: 'Draft a short, friendly reply to this customer. Use only the business details I pasted below, and ask one question if something is unclear.',
    note: 'A person approves every reply. Nothing is answered automatically.',
  },
  {
    id: 'specials', title: 'Weekly specials, ready in a minute',
    intro: 'Start from what you already have: a quick voice note or a photo of the specials board. AI turns it into a draft you can review.',
    steps: [
      'Record a voice note or take a photo of this week’s special.',
      'Ask AI for a promotion and a matching website update, as drafts.',
      'Verify the price, dates and availability, then post it yourself.',
    ],
    prompt: 'Turn this note into a two-sentence special and a short website update. Keep my price and dates exactly as written and flag anything missing.',
    note: 'The draft takes about a minute. Reviewing and posting it stays with you.',
  },
  {
    id: 'receipts', title: 'Receipts and to‑dos, in one place',
    intro: 'Loose receipts and scribbled notes are easier to act on when they sit together. Capture them once and decide what comes next.',
    steps: [
      'Snap the receipt or jot the note as soon as it happens.',
      'Organize them in your client hub, grouped by vendor, date or job.',
      'Check the details that were read from each one, then choose your next actions.',
    ],
    prompt: 'List the vendor, date and total from this receipt, then suggest a to-do if something needs a follow-up. Mark anything you could not read.',
    note: 'An organizing aid only. It is not tax or accounting advice.',
  },
] as const;

const COACH_LINKS = [
  { label: 'Practical AI learning', href: 'https://coachonemedia.com/learn', note: 'Topics and live training from Coach One Media. Some topics are planned and not yet available.' },
  { label: 'Four short introductions and business basics', href: 'https://coachonemedia.com/locations/capital-district#lessons', note: 'Silent, captioned videos of about half a minute each: Meet Coach One Media, Grants and SBA Support, New York LLC and Business Insurance.' },
  { label: 'Client hub · Sign in', href: 'https://coachonemedia.com/portal', note: 'For existing Coach One Media clients whose workspace is already set up.' },
];

const NewTab = () => <><ArrowUpRight aria-hidden /><span className="bz-sr"> (opens coachonemedia.com in a new tab)</span></>;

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

  return (
    <BizShell market={market}>
      <SEOHead
        title={`AI for Business — Practical Examples for Local Owners | ${market.brand.siteName}`}
        description="Three short, practical reads on using AI in a local business: reply to missed inquiries, draft weekly specials, and keep receipts and to-dos in one place. A person reviews everything first."
        canonical={`${BASE}/ai-for-business`}
      />
      <AiBusinessHero page />

      <section id="examples" tabIndex={-1} className="bz-ai" aria-labelledby="bz-ai-reads-h">
        <div className="bz-center">
          <h2 id="bz-ai-reads-h">Practical AI for Business</h2>
          <p>Three one-minute reads. Each is an example to try yourself, with a person checking the result.</p>
        </div>
        <ol className="bz-ai-grid">
          {AI_READS.map(r => (
            <li key={r.id} id={r.id} tabIndex={-1} className="bz-ai-card">
              <p className="bz-ai-time bz-caps">1 min read</p>
              <h3>{r.title}</h3>
              <p className="bz-ai-intro">{r.intro}</p>
              <ol className="bz-ai-steps">{r.steps.map(s => <li key={s}>{s}</li>)}</ol>
              <div className="bz-ai-prompt"><p className="bz-caps">Example prompt</p><p>“{r.prompt}”</p></div>
              <p className="bz-hint">{r.note}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="bz-ai-more" aria-labelledby="bz-ai-more-h">
        <div className="bz-wrap">
          <h2 id="bz-ai-more-h">More from Coach One Media</h2>
          <ul>
            {COACH_LINKS.map(l => (
              <li key={l.href}>
                <a href={l.href} target="_blank" rel="noopener noreferrer"><span>{l.label}</span><NewTab /></a>
                <p>{l.note}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bz-ai-close" aria-labelledby="bz-ai-close-h">
        <h2 id="bz-ai-close-h">Don’t want to build it yourself?<span>Let Coach One Media clear your plate.</span></h2>
        <a className="bz-pill" href={COACH_ONE_URL} target="_blank" rel="noopener noreferrer">Visit Coach One Media <NewTab /></a>
      </section>
    </BizShell>
  );
}
