import type { SyntheticEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import type { CompanyRow } from '@/markets/useMarketData';
import { assignCategoryArt, CATEGORY_ART_FALLBACK } from '@/lib/categoryArt';

const safeUrl = (v?: string | null) => (v && /^https?:\/\//i.test(v) ? v : v && /^[\w.-]+\.[a-z]{2,}/i.test(v) ? `https://${v}` : null);
/** Swap to the neutral local image once if a category image fails to load. */
const onArtError = (e: SyntheticEvent<HTMLImageElement>) => {
  const img = e.currentTarget;
  if (img.dataset.fallback) return;
  img.dataset.fallback = '1';
  img.src = CATEGORY_ART_FALLBACK.src;
};
export const ART_NOTE = 'Images illustrate business categories.';

/**
 * Company listings with category photography (art for the category, never a photo of the business, so alt is empty).
 * `panels` are the large homepage picture panels; `rows` is the compact browsing layout for /companies.
 * The business name is the profile link; the "View profile" pill repeats it for pointer users only, so keyboard and
 * screen-reader users meet one profile link per company. Nothing is ranked or badged.
 */
export default function CompanyList({ rows, variant = 'rows' }: { rows: CompanyRow[]; variant?: 'panels' | 'rows' }) {
  const art = assignCategoryArt(rows);
  if (variant === 'panels') {
    return (
      <ul className="bz-tiles">
        {rows.map((b, i) => {
          const site = safeUrl(b.website);
          const place = [b.address, b.city || b.town_name].filter(Boolean).join(', ');
          const a = art[i];
          return (
            <li key={b.id} className={`bz-tile${a.tone === 'dark' ? ' bz-on-dark' : ''}`} data-tone={a.tone} style={{ ['--stage' as string]: a.stage }}>
              <div className="bz-tile-copy">
                <p className="bz-tile-eyebrow">{b.subcategory || b.category || 'Local business'}</p>
                <h3 data-long={b.name.length > 26 || undefined}><Link to={`/biz/${b.slug}`}>{b.name}</Link></h3>
                {place && <p className="bz-tile-sub">{place}</p>}
                <div className="bz-tile-actions">
                  <Link className="bz-pill" to={`/biz/${b.slug}`} tabIndex={-1} aria-hidden="true">View profile</Link>
                  {site && <a className="bz-link" href={site} target="_blank" rel="noopener noreferrer" aria-label={`${b.name} website (opens in a new tab)`}>Website <ArrowUpRight aria-hidden /></a>}
                </div>
                {b.is_claimable !== false && <Link className="bz-tile-claim" to={`/claim-business?slug=${encodeURIComponent(b.slug)}`} aria-label={`${b.is_claimed ? 'Request access to' : 'Claim your free profile for'} ${b.name}`}>{b.is_claimed ? 'Request access' : 'Claim your free profile'}</Link>}
              </div>
              <div className="bz-tile-media"><img src={a.src} alt="" width={1200} height={675} loading="lazy" decoding="async" style={{ objectPosition: a.focus }} onError={onArtError} /></div>
            </li>
          );
        })}
      </ul>
    );
  }
  return (
    <ul className="bz-rows">
      {rows.map((b, i) => {
        const site = safeUrl(b.website);
        const place = [b.address, b.city || b.town_name].filter(Boolean).join(', ');
        const a = art[i];
        return (
          <li key={b.id} className="bz-row">
            <div className="bz-row-media"><img src={a.src} alt="" width={1200} height={675} loading="lazy" decoding="async" style={{ objectPosition: a.focus }} onError={onArtError} /></div>
            <div className="bz-row-copy">
              <p className="bz-row-eyebrow">{b.subcategory || b.category || 'Local business'}</p>
              <h3><Link to={`/biz/${b.slug}`}>{b.name}</Link></h3>
              {place && <p className="bz-row-sub">{place}</p>}
              <div className="bz-row-actions">
                {site && <a href={site} target="_blank" rel="noopener noreferrer" aria-label={`${b.name} website (opens in a new tab)`}>Website <ArrowUpRight aria-hidden /></a>}
                {b.is_claimable !== false && <Link to={`/claim-business?slug=${encodeURIComponent(b.slug)}`} aria-label={`${b.is_claimed ? 'Request access to' : 'Claim your free profile for'} ${b.name}`}>{b.is_claimed ? 'Request access' : 'Claim your free profile'}</Link>}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
