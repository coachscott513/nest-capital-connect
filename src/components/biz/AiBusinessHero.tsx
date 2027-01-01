import { Link } from 'react-router-dom';
import AiGateway from './AiGateway';
import AiTextReveal from './AiTextReveal';
import learn from '@/assets/biz/coach-gateway-learn.jpg.asset.json';
import followUp from '@/assets/biz/coach-ai-follow-up.jpg.asset.json';
import website from '@/assets/biz/coach-ai-website-updates.jpg.asset.json';
import receipts from '@/assets/biz/coach-ai-receipts.jpg.asset.json';
import tasks from '@/assets/biz/coach-ai-daily-tasks.jpg.asset.json';
import training from '@/assets/biz/coach-ai-team-training.jpg.asset.json';

export const AI_PATH = '/ai-for-business';

export const AI_LEARN = { title: 'Learn practical AI.', line: 'Lessons built on real work, taught by a coach.', photo: learn.url, w: 1536, h: 1024, focus: '40% 22%', focusSm: '45% center' } as const;

/** Workflows Coach One Media can help set up. Editorial only: nothing here runs, sends or publishes anything. Photos are the original Coach One illustrations. */
export const AI_STAGES = [
  { no: '01', title: 'Customer follow-up', line: 'A missed call or message becomes a drafted reply for you to approve.', photo: followUp.url, w: 1600, h: 900, focus: '40% center', focusSm: '22% center' },
  { no: '02', title: 'Website updates & promotions', line: 'A quick note or photo becomes a draft update or special.', photo: website.url, w: 800, h: 450, focus: '40% center', focusSm: '43% center' },
  { no: '03', title: 'Receipts & admin', line: 'Snap a receipt and keep it with your notes, ready to review.', photo: receipts.url, w: 1600, h: 900, focus: '60% center', focusSm: '62% center' },
  { no: '04', title: 'Daily tasks', line: 'One short list of what needs doing today.', photo: tasks.url, w: 1600, h: 900, focus: '80% center', focusSm: '90% center' },
  { no: '05', title: 'Team training', line: 'Hands-on sessions for you and your team.', photo: training.url, w: 1600, h: 900, focus: '50% center', focusSm: '56% center' },
] as const;

/** The approved photo entry stays recognizable; five editorial topics unfold below it. */
export default function AiBusinessHero() {
  return (
    <section className="bz-seq" aria-labelledby="bz-ai-h">
      <div className="bz-seq-entry">
        <AiGateway {...AI_LEARN} heading={AI_LEARN.title} level="h2" id="bz-ai-h" eyebrow="AI for Business"
          alt="Illustration: a coach helps an adult learner at a laptop while others take notes."
          action={<Link className="bz-gw-go" to={AI_PATH}>Explore learning <span aria-hidden="true">→</span></Link>} />
        <p className="bz-seq-note">Photography is illustrative.</p>
      </div>
      <div className="bz-seq-editorial">
        {AI_STAGES.map(s => (
          <article key={s.no} className="bz-seq-topic" tabIndex={-1}>
            <AiTextReveal><h3>{s.title}</h3><p>{s.line}</p></AiTextReveal>
          </article>
        ))}
      </div>
    </section>
  );
}
