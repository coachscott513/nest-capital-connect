import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Briefcase,
  Building2,
  Car,
  ChevronRight,
  Gift,
  GraduationCap,
  HardHat,
  HeartPulse,
  Landmark,
  MapPin,
  Scale,
  Scissors,
  ShoppingBag,
  Store,
  Truck,
  Utensils,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { CompanyRow } from '@/markets/useMarketData';

const safeUrl = (v?: string | null) => (v && /^https?:\/\//i.test(v) ? v : v && /^[\w.-]+\.[a-z]{2,}/i.test(v) ? `https://${v}` : null);

/** Category-led symbols only: never infer an identity or logo from a business name. */
function categoryIcon(category: string | null, subcategory: string | null): LucideIcon {
  const text = `${subcategory || ''} ${category || ''}`.toLowerCase();
  if (/gift|gift shop/.test(text)) return Gift;
  if (/school|education|college|university|learning/.test(text)) return GraduationCap;
  if (/truck|trucking|transport|logistics|moving|freight/.test(text)) return Truck;
  if (/construction|contractor|builder|roofing|remodel/.test(text)) return HardHat;
  if (/plumb|electric|hvac|repair|maintenance|mechanic|wrench/.test(text)) return Wrench;
  if (/restaurant|food|cafe|coffee|bakery|dining|cater/.test(text)) return Utensils;
  if (/health|medical|dental|clinic|wellness|therapy/.test(text)) return HeartPulse;
  if (/legal|attorney|law firm|lawyer/.test(text)) return Scale;
  if (/salon|barber|beauty|hair|spa/.test(text)) return Scissors;
  if (/automotive|auto |car |vehicle|dealer/.test(text)) return Car;
  if (/real estate|property|housing|apartment/.test(text)) return Building2;
  if (/bank|financial|finance|insurance|accounting|credit union/.test(text)) return Landmark;
  if (/retail|shop|store|boutique|merchandise|market/.test(text)) return ShoppingBag;
  if (/government|municipal|public service|town office/.test(text)) return Landmark;
  if (/professional|consult|service|agency|office/.test(text)) return Briefcase;
  return Store;
}

/** Elevated directory cards on a stone backdrop. Profile and claim are separate links; nothing is ranked or badged. */
export default function CompanyList({ rows }: { rows: CompanyRow[] }) {
  return (
    <ul className="bz-directory-list">
      {rows.map(b => {
        const site = safeUrl(b.website);
        const place = [b.address, b.city || b.town_name].filter(Boolean).join(', ');
        const CategoryIcon = categoryIcon(b.category, b.subcategory);
        return (
          <li key={b.id} className="bz-directory-card">
            <div className="bz-directory-body">
              <div className="bz-directory-card-top">
                <span className="bz-directory-symbol" aria-hidden="true"><CategoryIcon strokeWidth={1.5} /></span>
                <div className="bz-directory-identity">
                  <h3><Link className="bz-directory-profile" to={`/biz/${b.slug}`}><span>{b.name}</span><ChevronRight aria-hidden /></Link></h3>
                  <p className="bz-directory-category">{b.subcategory || b.category || 'Local business'}</p>
                </div>
              </div>
              {place && <p className="bz-directory-address"><MapPin aria-hidden /><span>{place}</span></p>}
            </div>
            <div className="bz-directory-actions">
              {site && <a className="bz-directory-website" href={site} target="_blank" rel="noopener noreferrer" aria-label={`${b.name} website (opens in a new tab)`}>Website <ArrowUpRight aria-hidden /></a>}
              <Link className="bz-directory-claim" to={`/claim-business?slug=${encodeURIComponent(b.slug)}`} aria-label={`${b.is_claimed ? 'Request access to' : 'Claim'} the ${b.name} profile`}>{b.is_claimed ? 'Request access' : 'Claim free'}</Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
