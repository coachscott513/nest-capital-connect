import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import type { CompanyRow } from '@/markets/useMarketData';

const safeUrl = (v?: string | null) => (v && /^https?:\/\//i.test(v) ? v : v && /^[\w.-]+\.[a-z]{2,}/i.test(v) ? `https://${v}` : null);

/** Compact, hairline company rows. Profile and claim are separate links; nothing is ranked or badged. */
export default function CompanyList({ rows }: { rows: CompanyRow[] }) {
  return (
    <ul className="bz-companies">
      {rows.map(b => {
        const site = safeUrl(b.website);
        const place = [b.address, b.city || b.town_name].filter(Boolean).join(', ');
        return (
          <li key={b.id} className="bz-company">
            <h3><Link to={`/biz/${b.slug}`}>{b.name}</Link></h3>
            <p>{b.subcategory || b.category || 'Local business'}</p>
            {place && <p>{place}</p>}
            <div className="bz-company-act">
              {site && <a href={site} target="_blank" rel="noopener noreferrer" aria-label={`${b.name} website (opens in a new tab)`}>Website <ArrowUpRight aria-hidden /></a>}
              <Link to={`/claim-business?slug=${encodeURIComponent(b.slug)}`} aria-label={`${b.is_claimed ? 'Request access to' : 'Claim'} the ${b.name} profile`}>{b.is_claimed ? 'Request access' : 'Claim free'}</Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
