import { useState } from 'react';
import { Link } from 'react-router';
import { CheckCircle, Clock, Loader2, MessageCircle } from 'lucide-react';
import { PageTitle } from '../components/page';
import { useStore } from '../context/StoreContext';
import { ENQUIRY_TOPICS, submitEnquiry } from '../../lib/db/enquiries';

const WHATSAPP = 'https://wa.me/263778108027';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ContactPage() {
  const { user } = useStore();
  const [form, setForm] = useState({
    name: user?.name ?? '', email: user?.email ?? '', phone: '', topic: ENQUIRY_TOPICS[0] as string, message: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [failed, setFailed] = useState('');

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm(f => ({ ...f, [k]: e.target.value }));
    setErrors(er => ({ ...er, [k]: '' }));
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!form.name.trim()) er.name = 'Enter your name';
    if (!EMAIL.test(form.email.trim())) er.email = 'Enter a valid email address';
    if (form.message.trim().length < 10) er.message = 'Tell us a little more (at least 10 characters)';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true); setFailed('');
    const err = await submitEnquiry({
      name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(), topic: form.topic, message: form.message.trim(),
    });
    setBusy(false);
    if (err) { setFailed('Your message could not be sent. Please try again, or message us on WhatsApp.'); return; }
    setSent(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="pg">
      <PageTitle tone="green" crumbs={[{ label: 'Contact us' }]} title="Contact us"
        sub="Questions about buying, selling or partnerships? Send us a message and the Msika team will reply by email." />

      <div className="pg-wrap pt-12 pb-24 max-[620px]:pt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        {sent ? (
          <div className="pg-card p-8 text-center">
            <CheckCircle className="w-10 h-10 text-brand-green mx-auto mb-4" aria-hidden="true" />
            <h2 className="pg-h3 mb-2">Message sent</h2>
            <p className="text-gray-600 mb-6">Thanks, {form.name.split(' ')[0]}. We'll reply to {form.email}, usually within one working day.</p>
            <Link to="/shop" className="pg-btn">Keep shopping</Link>
          </div>
        ) : (
          <form onSubmit={send} noValidate className="pg-card p-6 md:p-8 grid gap-5 sm:grid-cols-2">
            <label className="pg-form-row">
              <span>Your name</span>
              <input className="pg-input" value={form.name} onChange={set('name')} autoComplete="name" aria-invalid={!!errors.name} />
              {errors.name && <em>{errors.name}</em>}
            </label>
            <label className="pg-form-row">
              <span>Email</span>
              <input className="pg-input" type="email" value={form.email} onChange={set('email')} autoComplete="email" aria-invalid={!!errors.email} />
              {errors.email && <em>{errors.email}</em>}
            </label>
            <label className="pg-form-row">
              <span>Phone <small>(optional)</small></span>
              <input className="pg-input" type="tel" value={form.phone} onChange={set('phone')} autoComplete="tel" placeholder="+263 …" />
            </label>
            <label className="pg-form-row">
              <span>What is it about?</span>
              <select className="pg-input" value={form.topic} onChange={set('topic')}>
                {ENQUIRY_TOPICS.map(t => <option key={t}>{t}</option>)}
              </select>
            </label>
            <label className="pg-form-row sm:col-span-2">
              <span>Message</span>
              <textarea className="pg-input" rows={6} value={form.message} onChange={set('message')} aria-invalid={!!errors.message}
                placeholder="Include an order number if it's about an order." />
              {errors.message && <em>{errors.message}</em>}
            </label>
            {failed && <p className="sm:col-span-2 text-sm text-brand-red" role="alert" style={{ fontWeight: 600 }}>{failed}</p>}
            <div className="sm:col-span-2">
              <button type="submit" className="pg-btn" disabled={busy}>
                {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                {busy ? 'Sending…' : 'Send message'}
              </button>
            </div>
          </form>
        )}

        <aside className="pg-card p-6 self-start">
          <h2 className="pg-h4 mb-2">Need a faster answer?</h2>
          <p className="text-gray-600 mb-4">Message the team on WhatsApp at +263 77 810 8027.</p>
          <p className="flex items-center gap-2 text-sm text-gray-600 mb-5"><Clock className="w-4 h-4" aria-hidden="true" /> Monday to Saturday, 8 am to 8 pm</p>
          <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className="pg-btn w-full">
            <MessageCircle className="w-4 h-4" aria-hidden="true" /> Message us on WhatsApp
          </a>
        </aside>
      </div>
    </div>
  );
}
