import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CATEGORY_ART, type CategoryArt } from '@/lib/categoryArt';
import type { MarketConfig } from '@/markets/config';

interface Slide { title: string; line: string; cta: string; to: string; art: CategoryArt }

/** Each slide opens an existing scoped directory search; the photographs are category art, not businesses. */
const slides = (market: MarketConfig): Slide[] => [
  { title: 'Food & drink', line: `Restaurants, cafés and caterers in ${market.name}.`, cta: 'Find a table', to: '/companies?q=restaurant', art: CATEGORY_ART.patioTable },
  { title: 'Home & trades', line: 'Contractors, electricians, plumbers and repair.', cta: 'Find a contractor', to: '/companies?q=contractor', art: CATEGORY_ART.workbenchTools },
  { title: 'Shops', line: 'Local stores and the people who run them.', cta: 'Browse shops', to: '/companies?q=store', art: CATEGORY_ART.shopWindow },
  { title: 'Health & care', line: 'Dentists, clinics and wellness studios.', cta: 'Find care', to: '/companies?q=dentist', art: CATEGORY_ART.brightLobby },
  { title: 'Professional services', line: 'Accountants, attorneys, insurance and advisers.', cta: 'Find a professional', to: '/companies?q=insurance', art: CATEGORY_ART.deskLamp },
  ...(market.submarkets[0] ? [{ title: `Around ${market.submarkets[0].name}`, line: `Every listed company in ${market.submarkets[0].name}.`, cta: `Explore ${market.submarkets[0].name}`, to: `/companies?area=${market.submarkets[0].slug}`, art: CATEGORY_ART.rooftopsAerial }] : []),
];

/** Wide swipe-snap gallery: native scrolling, arrows, dots and keyboard arrow keys. No autoplay. */
export default function CategoryGallery({ market }: { market: MarketConfig }) {
  const items = slides(market);
  const track = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let frame = 0;
    const read = () => {
      const mid = el.scrollLeft + el.clientWidth / 2;
      let best = 0, dist = Infinity;
      Array.from(el.children).forEach((c, i) => {
        const s = c as HTMLElement;
        const d = Math.abs(s.offsetLeft + s.offsetWidth / 2 - mid);
        if (d < dist) { dist = d; best = i; }
      });
      setIndex(best);
    };
    const onScroll = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(read); };
    el.addEventListener('scroll', onScroll, { passive: true });
    read();
    return () => { el.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame); };
  }, []);

  const go = (i: number) => {
    const el = track.current;
    const s = el?.children[Math.max(0, Math.min(items.length - 1, i))] as HTMLElement | undefined;
    if (!el || !s) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ left: s.offsetLeft - (el.clientWidth - s.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
  };

  return (
    <section className="bz-gallery" aria-labelledby="bz-gallery-h">
      <div className="bz-center">
        <h2 id="bz-gallery-h">Find what you need nearby.</h2>
        <p>Start with a kind of business, then narrow by hamlet.</p>
      </div>
      <ul className="bz-gallery-track" ref={track} tabIndex={0} aria-label="Business categories, scrollable"
        onKeyDown={e => { if (e.target !== e.currentTarget) return; if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1); } }}>
        {items.map((s, i) => (
          <li key={s.title} className="bz-slide" aria-label={`${i + 1} of ${items.length}`}>
            <img src={s.art.src} alt="" width={1200} height={675} loading="lazy" decoding="async" style={{ objectPosition: s.art.focus }} />
            <div className="bz-slide-copy">
              <div><h3>{s.title}</h3><p>{s.line}</p></div>
              <Link to={s.to} className="bz-pill">{s.cta}</Link>
            </div>
          </li>
        ))}
      </ul>
      <div className="bz-gallery-nav">
        <button type="button" className="bz-gallery-arrow" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous category"><ChevronLeft aria-hidden /></button>
        <div className="bz-gallery-dots">
          {items.map((s, i) => <button key={s.title} type="button" onClick={() => go(i)} aria-current={i === index ? 'true' : undefined} aria-label={`Show ${s.title}`} />)}
        </div>
        <button type="button" className="bz-gallery-arrow" onClick={() => go(index + 1)} disabled={index === items.length - 1} aria-label="Next category"><ChevronRight aria-hidden /></button>
      </div>
      <p className="bz-art-note">Images illustrate business categories.</p>
    </section>
  );
}
