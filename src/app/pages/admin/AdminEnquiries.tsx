import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Inbox, Mail, MessageCircle, Phone, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { deleteEnquiry, updateEnquiry, type Enquiry, type EnquiryStatus } from '../../../lib/db/enquiries';
import { SearchField } from '../../components/page';
import { Dialog, Empty, Pill, SectionHead, Tabs, fmtDate, type PillTone } from './ui';

export const ENQUIRY_LABEL: Record<EnquiryStatus, { label: string; tone: PillTone }> = {
  new:    { label: 'New',         tone: 'red' },
  open:   { label: 'In progress', tone: 'yellow' },
  closed: { label: 'Done',        tone: 'green' },
};

const whatsapp = (phone: string) => `https://wa.me/${phone.replace(/\D/g, '').replace(/^0/, '263')}`;

export function AdminEnquiries({ enquiries, setEnquiries, query }: {
  query?: string;
  enquiries: Enquiry[]; setEnquiries: (fn: (list: Enquiry[]) => Enquiry[]) => void;
}) {
  const [tab, setTab] = useState<EnquiryStatus | 'all'>(enquiries.some(e => e.status === 'new') ? 'new' : 'all');
  const [search, setSearch] = useState(query ?? '');
  useEffect(() => { if (query !== undefined) { setSearch(query); setTab('all'); } }, [query]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [deleting, setDeleting] = useState(false);

  // The open message stays in the list even after its status moves it to another tab
  const list = useMemo(() => enquiries.filter(e =>
    (tab === 'all' || e.status === tab || e.id === openId)
    && (!search || `${e.name} ${e.email} ${e.topic} ${e.message}`.toLowerCase().includes(search.toLowerCase()))), [enquiries, tab, search, openId]);
  const current = enquiries.find(e => e.id === openId) ?? null;

  const change = async (id: string, changes: Partial<Pick<Enquiry, 'status' | 'note'>>, done?: string) => {
    const err = await updateEnquiry(id, changes);
    if (err) { toast.error('Not saved', { description: err }); return; }
    setEnquiries(l => l.map(e => e.id === id ? { ...e, ...changes } : e));
    if (done) toast.success(done);
  };

  // Opening a new message moves it to In progress, like reading an email
  const open = (e: Enquiry) => {
    setOpenId(e.id);
    setNote(e.note);
    if (e.status === 'new') change(e.id, { status: 'open' });
  };

  useEffect(() => { if (openId && !current) setOpenId(null); }, [openId, current]);

  const remove = async () => {
    if (!current) return;
    const err = await deleteEnquiry(current.id);
    if (err) { toast.error('Not deleted', { description: err }); return; }
    setEnquiries(l => l.filter(e => e.id !== current.id));
    setDeleting(false);
    setOpenId(null);
    toast.success('Enquiry deleted');
  };

  const count = (s: EnquiryStatus) => enquiries.filter(e => e.status === s).length;

  return (
    <div>
      <SectionHead title="Enquiries"
        sub="Messages sent from the Contact page. Reply by email or WhatsApp, then mark them done." />

      <div className="ad-toolbar">
        <Tabs value={tab} onChange={v => { setTab(v); setOpenId(null); }} items={[
          { id: 'new', label: 'New', count: count('new') },
          { id: 'open', label: 'In progress', count: count('open') },
          { id: 'closed', label: 'Done', count: count('closed') },
          { id: 'all', label: 'All', count: enquiries.length },
        ]} />
        <div className="ad-toolbar-end">
          <div className="w-full sm:w-64"><SearchField small value={search} onChange={setSearch} placeholder="Search messages" /></div>
        </div>
      </div>

      <div className={`ad-inbox${current ? ' is-reading' : ''}`}>
        <div className="pg-card ad-table ad-inbox-list">
          {list.length === 0 ? (
            <Empty icon={Inbox} title={enquiries.length ? 'Nothing here' : 'No enquiries yet'}>
              {enquiries.length ? 'Try another tab or search.' : 'Messages sent from the Contact page will appear here.'}
            </Empty>
          ) : list.map(e => (
            <button key={e.id} className={`ad-msg${e.id === openId ? ' is-current' : ''}${e.status === 'new' ? ' is-new' : ''}`} onClick={() => open(e)}>
              <span className="ad-msg-top">
                <span className="ad-strong truncate">{e.name}</span>
                <span className="ad-muted shrink-0">{fmtDate(e.createdAt)}</span>
              </span>
              <span className="ad-msg-topic">{e.topic}</span>
              <span className="ad-muted ad-msg-snippet">{e.message}</span>
            </button>
          ))}
        </div>

        <div className="pg-card ad-inbox-read">
          {!current ? (
            <Empty icon={Mail} title="Pick a message">Choose one from the list to read it and reply.</Empty>
          ) : (
            <div className="ad-read">
              <button className="ad-back" onClick={() => setOpenId(null)}><ArrowLeft /> All messages</button>
              <div className="ad-read-head">
                <div className="min-w-0">
                  <h3 className="pg-h4">{current.topic}</h3>
                  <p className="ad-muted">From {current.name} · {fmtDate(current.createdAt)}</p>
                </div>
                <Pill tone={ENQUIRY_LABEL[current.status].tone}>{ENQUIRY_LABEL[current.status].label}</Pill>
              </div>

              <p className="ad-read-msg">{current.message}</p>

              <div className="ad-read-contact">
                <a className="pg-btn pg-btn-sm" href={`mailto:${current.email}?subject=${encodeURIComponent(`Re: ${current.topic} (Msika)`)}`}>
                  <Mail /> Reply to {current.email}
                </a>
                {current.phone && <>
                  <a className="pg-btn pg-btn-line pg-btn-sm" href={whatsapp(current.phone)} target="_blank" rel="noopener noreferrer"><MessageCircle /> WhatsApp</a>
                  <a className="pg-btn pg-btn-line pg-btn-sm" href={`tel:${current.phone}`}><Phone /> {current.phone}</a>
                </>}
              </div>

              <label className="pg-form-row">
                <span>Team note <small>(only admins see this)</small></span>
                <textarea className="pg-input" rows={3} value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. Called her, refund sent on 12 Dec" />
              </label>

              <div className="ad-read-foot">
                {note !== current.note && <button className="pg-btn pg-btn-sm" onClick={() => change(current.id, { note }, 'Note saved')}>Save note</button>}
                {current.status !== 'closed'
                  ? <button className="pg-btn pg-btn-green pg-btn-sm" onClick={() => change(current.id, { status: 'closed', note }, 'Marked as done')}>Mark as done</button>
                  : <button className="pg-btn pg-btn-line pg-btn-sm" onClick={() => change(current.id, { status: 'open' }, 'Reopened')}>Reopen</button>}
                <button className="ad-link-danger" onClick={() => setDeleting(true)}><Trash2 /> Delete</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {deleting && current && (
        <Dialog title="Delete this enquiry?" onClose={() => setDeleting(false)}
          footer={<>
            <button className="pg-btn pg-btn-line" onClick={() => setDeleting(false)}>Cancel</button>
            <button className="pg-btn ad-btn-danger" onClick={remove}>Delete</button>
          </>}>
          <p>The message from {current.name} is removed for good. To keep a record, mark it as done instead.</p>
        </Dialog>
      )}
    </div>
  );
}
