import coachPhoto from '@/assets/biz/coach-gateway-home.jpg.asset.json';

/** Coach One Media promotion. A separate service: it never implies a claim was approved or that anything was sent. */
export const COACH_ONE_URL = 'https://coachonemedia.com/';

export default function CoachOneBanner({ compact = false, id = 'bz-coach-h' }: { compact?: boolean; id?: string }) {
  const Tag = compact ? 'aside' : 'section';
  return (
    <Tag className={`bz-coach bz-on-dark${compact ? ' bz-coach-compact' : ' bz-coach-photo'}`} aria-labelledby={id}>
      {!compact && <img className="bz-coach-image" src={coachPhoto.url} width={1792} height={1008} alt="Illustrative Coach One studio scene: a woman with a laptop and colleagues at a table." loading="lazy" decoding="async" />}
      <p className="bz-coach-eyebrow bz-caps">Coach One Media</p>
      <h2 id={id}>{compact ? 'You run the business. We take care of the technology.' : <>You run the business.<span>We take care of the technology.</span></>}</h2>
      <p className="bz-coach-body">{compact ? 'Websites, content and customer follow-up. Let us clear your plate.' : 'Manage your website, customer follow-up, receipts, and promotions with practical AI in one private hub.'}</p>
      <a className="bz-pill" href={COACH_ONE_URL} target="_blank" rel="noopener noreferrer">
        See how it works <span aria-hidden="true">→</span><span className="bz-sr"> (opens coachonemedia.com in a new tab)</span>
      </a>
    </Tag>
  );
}
