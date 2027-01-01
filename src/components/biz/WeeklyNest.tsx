import { Link, useSearchParams } from 'react-router-dom';
import * as Tabs from '@radix-ui/react-tabs';
import type { MarketConfig } from '@/markets/config';
import { useWeeklyNest } from '@/markets/useMarketData';
import { WEEKLY_TABS, type WeeklyItem, type WeeklyTab } from '@/lib/weeklyNest';

const isTab = (v: string | null): v is WeeklyTab => WEEKLY_TABS.some(t => t.id === v);

function Item({ item }: { item: WeeklyItem }) {
  return (
    <li className="bz-week-item">
      {item.image && <img src={item.image} alt="" width={640} height={360} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={e => { e.currentTarget.hidden = true; }} />}
      <p className="bz-meta">{item.meta.join(' · ')}</p>
      <h3>{item.headline}</h3>
      {item.detail && <p className="bz-week-detail">{item.detail}</p>}
      {item.link && (item.link.external
        ? <a className="bz-text-link" href={item.link.href} target="_blank" rel="noopener noreferrer">{item.link.label}<span className="bz-sr"> (opens in a new tab)</span></a>
        : <Link className="bz-text-link" to={item.link.href}>{item.link.label}</Link>)}
    </li>
  );
}

/** Current, published items for the featured edition. Empty tabs say so; nothing is sampled or back-filled. */
export default function WeeklyNest({ market }: { market: MarketConfig }) {
  const [params, setParams] = useSearchParams();
  const tab = isTab(params.get('week')) ? (params.get('week') as WeeklyTab) : 'specials';
  const week = useWeeklyNest(market);
  const select = (value: string) => setParams(prev => { const next = new URLSearchParams(prev); if (value === 'specials') next.delete('week'); else next.set('week', value); return next; }, { replace: true, preventScrollReset: true });

  return (
    <section id="this-week" className="bz-week" tabIndex={-1} aria-labelledby="bz-week-h">
      <p className="bz-stage-eyebrow bz-caps">{market.name} edition</p>
      <h2 id="bz-week-h">This Week on the Nest</h2>
      <Tabs.Root value={tab} onValueChange={select} className="bz-week-tabs">
        <Tabs.List className="bz-week-list" aria-label={`This week in ${market.name}`}>
          {WEEKLY_TABS.map(t => (
            <Tabs.Trigger key={t.id} value={t.id} className="bz-week-tab">
              {t.label}{week.data && week.data[t.id].length > 0 && <span className="bz-week-n" aria-label={`${week.data[t.id].length} current`}>{week.data[t.id].length}</span>}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        {WEEKLY_TABS.map(t => {
          const items = week.data?.[t.id] ?? [];
          return (
            <Tabs.Content key={t.id} value={t.id} forceMount className="bz-week-panel">
              {week.isLoading && <p className="bz-status" role="status">Loading this week’s items…</p>}
              {week.isError && <p className="bz-week-note" role="alert">This week’s items could not be loaded. <button type="button" className="bz-linkbtn" onClick={() => week.refetch()}>Try again</button></p>}
              {week.data && items.length > 0 && <ul className="bz-week-items">{items.map(i => <Item key={i.id} item={i} />)}</ul>}
              {week.data && items.length === 0 && (
                <p className="bz-week-note">{t.empty(market.name)} <span>Run a {market.name} business? <Link to="/claim-business" className="bz-text-link">Claim your free profile</Link></span></p>
              )}
            </Tabs.Content>
          );
        })}
      </Tabs.Root>
    </section>
  );
}
