import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { DEFAULT_MARKET } from '@/markets/config';
import BizShell, { PageIntro } from '@/components/biz/BizShell';
import SEOHead from '@/components/SEOHead';

const QUESTIONS = [
  { key: 'beginning', label: 'What made you start this business?' },
  { key: 'turning_point', label: 'What changed along the way?' },
  { key: 'local', label: 'What does being here mean to your business?' },
  { key: 'next', label: 'What are you working toward next?' },
] as const;

export default function ShareFounderStory() {
  const market = DEFAULT_MARKET;
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const [id, setId] = useState<string | null>(null);
  const [business, setBusiness] = useState('');
  const [founder, setFounder] = useState('');
  const [role, setRole] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [photoRights, setPhotoRights] = useState(false);
  const [photoNote, setPhotoNote] = useState('');
  const [note, setNote] = useState('');
  const [editStatus, setEditStatus] = useState('draft');
  const saved = useQuery({ queryKey: ['my-founder-submissions', user?.id], enabled: !!user,
    queryFn: async () => { const { data, error } = await supabase.from('founder_story_submissions').select('*').eq('user_id', user!.id).order('updated_at', { ascending: false }).limit(20); if (error) throw error; return data || []; } });
  const save = useMutation({ mutationFn: async (status: 'draft' | 'submitted') => {
    if (!user || !business.trim()) throw new Error('Enter your business name.');
    if (status === 'submitted' && (!founder.trim() || QUESTIONS.some(q => (answers[q.key] || '').trim().length < 10))) throw new Error('For editorial review, add your name and at least a short answer to each question.');
    const values = { business_name: business.trim(), founder_name: founder.trim(), founder_role: role.trim(), answers, photo_rights_confirmed: photoRights, photo_note: photoNote || null, status };
    const res = id ? await supabase.from('founder_story_submissions').update(values).eq('id', id).select('id').single() : await supabase.from('founder_story_submissions').insert({ ...values, user_id: user.id, region_slug: market.regionSlug, submarket_slug: market.marketId }).select('id').single();
    if (res.error) throw res.error; return { id: res.data.id, status };
  }, onSuccess: r => { setId(r.id); setEditStatus(r.status); setNote(r.status === 'submitted' ? 'Saved for editorial review. Nothing has been published or sent.' : 'Your private draft is saved.'); qc.invalidateQueries({ queryKey: ['my-founder-submissions'] }); }, onError: e => setNote(e.message) });
  const approve = useMutation({ mutationFn: async (submissionId: string) => { const { error } = await supabase.from('founder_story_submissions').update({ owner_final_approval: true }).eq('id', submissionId); if (error) throw error; }, onSuccess: () => { setNote('Your final approval is saved. An editor must still publish the story.'); qc.invalidateQueries({ queryKey: ['my-founder-submissions'] }); }, onError: () => setNote('Final approval could not be saved.') });
  const locked = !['draft', 'changes_requested'].includes(editStatus);

  return <BizShell market={market}><SEOHead title="Tell your founder story | Capital District Nest" description="Write a private draft, answer a few short questions and send it to the editors for review. Nothing is published without your final approval." canonical="https://www.capitaldistrictnest.com/founder-stories/share" />
    <PageIntro eyebrow="Founder Stories" title="Tell your founder story." lede="Start with a few short answers. Save a private draft, then choose when to request editorial review. You approve the final copy before anything is published." />
    <section className="bz-section" style={{ paddingTop: 12 }}><div className="bz-wrap">
      {loading ? <p role="status">Checking sign-in…</p> : !user ? <div className="bz-empty"><h3>A private draft needs your account.</h3><p>Sign in to keep your story private and return to it later. No draft or email is created by this link.</p><Link className="bz-pill" to="/auth?redirect=%2Ffounder-stories%2Fshare">Sign in to start a draft</Link></div> : <div className="bz-two">
        <form className="bz-form" onSubmit={e => { e.preventDefault(); save.mutate('draft'); }}>
          <div className="bz-field"><label htmlFor="story-business">Business name</label><input id="story-business" className="bz-input" value={business} onChange={e => setBusiness(e.target.value)} required maxLength={200} disabled={locked} /></div>
          <div className="bz-field"><label htmlFor="story-founder">Your name</label><input id="story-founder" className="bz-input" value={founder} onChange={e => setFounder(e.target.value)} maxLength={120} disabled={locked} /></div>
          <div className="bz-field"><label htmlFor="story-role">Your role</label><input id="story-role" className="bz-input" value={role} onChange={e => setRole(e.target.value)} maxLength={120} disabled={locked} /></div>
          {QUESTIONS.map(q => <div className="bz-field" key={q.key}><label htmlFor={`story-${q.key}`}>{q.label}</label><textarea id={`story-${q.key}`} className="bz-input" value={answers[q.key] || ''} onChange={e => setAnswers(p => ({ ...p, [q.key]: e.target.value }))} maxLength={2000} disabled={locked} /></div>)}
          <div className="bz-field"><label htmlFor="story-photo">Photo note <span className="bz-hint">(optional)</span></label><textarea id="story-photo" className="bz-input" style={{ minHeight: 80 }} value={photoNote} onChange={e => setPhotoNote(e.target.value)} maxLength={500} disabled={locked} /><p className="bz-hint">Describe photos you would be able to provide and who owns them. Please do not paste private photo links or upload documents here.</p></div>
          <label className="bz-check"><input type="checkbox" checked={photoRights} onChange={e => setPhotoRights(e.target.checked)} disabled={locked} /><span>If I provide photos for this story, I own them or have permission to let Capital District Nest publish them with credit.</span></label>
          <p className="bz-hint">No AI rewriting is enabled. An editor will review your answers. Your draft is private to you and authorized editors.</p>
          {locked ? <p className="bz-notice">This submission is {editStatus.replace(/_/g,' ')}. Choose another saved draft or start a new one.</p> : <div className="bz-actions"><button className="bz-pill" type="submit" disabled={save.isPending}>Save private draft</button><button className="bz-pill bz-pill-line" type="button" disabled={save.isPending} onClick={() => save.mutate('submitted')}>Request editorial review</button></div>}
          <button className="bz-text-link" type="button" style={{ justifySelf: 'start', background: 'none', borderTop: 0, borderInline: 0, cursor: 'pointer' }} onClick={() => { setId(null); setBusiness(''); setFounder(''); setRole(''); setAnswers({}); setPhotoNote(''); setPhotoRights(false); setEditStatus('draft'); setNote(''); }}>Start another draft</button>
          {note && <p className="bz-notice" role="status">{note}</p>}
        </form>
        <aside className="bz-panel"><h2>Your drafts &amp; submissions</h2>{saved.isLoading && <p role="status">Loading…</p>}{saved.isError && <p className="bz-error">Your drafts could not be loaded.</p>}{saved.data?.length === 0 && <p className="bz-status" style={{ marginTop: 14 }}>No saved drafts yet.</p>}
          {saved.data?.map(s => <section key={s.id} style={{ borderTop: '1px solid var(--bz-line)', marginTop: 20, paddingTop: 20 }}><h3>{s.business_name}</h3><p className="bz-hint" style={{ marginTop: 6 }}>{s.status.replace(/_/g,' ')}</p>{s.editor_notes && <p className="bz-notice">{s.editor_notes}</p>}
            {s.draft_for_owner && <><h3 style={{ marginTop: 18 }}>Editorial draft for your approval</h3><p style={{ whiteSpace: 'pre-wrap', marginTop: 10 }}>{s.draft_for_owner}</p></>}
            {s.status === 'approved_for_publication' && !s.owner_final_approval && <button className="bz-pill" type="button" disabled={approve.isPending} style={{ marginTop: 18 }} onClick={() => approve.mutate(s.id)}>Approve this final draft</button>}
            {s.owner_final_approval && <p className="bz-notice">You approved this final draft. Publication still requires an editor.</p>}
            <button className="bz-pill bz-pill-line" type="button" style={{ marginTop: 14 }} onClick={() => { setId(s.id); setBusiness(s.business_name); setFounder(s.founder_name); setRole(s.founder_role); setAnswers((s.answers as Record<string,string>) || {}); setPhotoRights(s.photo_rights_confirmed); setPhotoNote(s.photo_note || ''); setEditStatus(s.status); setNote(''); }}>Open draft</button>
          </section>)}
        </aside>
      </div>}
    </div></section>
  </BizShell>;
}
