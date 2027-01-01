import { Link } from 'react-router-dom';
import AiGateway from './AiGateway';
import learn from '@/assets/biz/coach-gateway-learn.jpg.asset.json';

export const AI_PATH = '/ai-for-business';

export const AI_LEARN = { title: 'Learn practical AI.', line: 'Lessons built on real work, taught by a coach.', photo: learn.url, w: 1536, h: 1024, focus: '40% 22%', focusSm: '45% center' } as const;

/** The approved photographic homepage gateway. */
export default function AiBusinessHero() {
  return (
    <section className="bz-seq" aria-labelledby="bz-ai-h">
      <div className="bz-seq-entry">
        <AiGateway {...AI_LEARN} heading={AI_LEARN.title} level="h2" id="bz-ai-h" eyebrow="AI for Business"
          alt="Illustration: a coach helps an adult learner at a laptop while others take notes."
          action={<Link className="bz-gw-go" to={AI_PATH}>Explore learning <span aria-hidden="true">→</span></Link>} />
        <p className="bz-seq-note">Photography is illustrative.</p>
      </div>
    </section>
  );
}
