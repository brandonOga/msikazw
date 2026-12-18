import { Link } from 'react-router';
import { ArrowRight, Plus } from 'lucide-react';
import { Awning, ContactBand, PageTitle } from '../components/page';
import { useStore } from '../context/StoreContext';
import { feeLabel, useSiteSettings, type SiteSettings } from '../../lib/siteSettings';

// The promises on this page repeat the Terms (sections 4 to 7). Change both together.

const steps = (s: SiteSettings) => [
  { title: 'You pay', text: `Pay with mobile money at checkout. The ${feeLabel(s.platformFeePct)} platform fee is shown before you pay.` },
  { title: 'We hold it', text: 'Your money stays with Msika while the seller packs and sends your order.' },
  { title: 'You check it', text: 'Open your parcel. If it is what you ordered, tap Confirm Delivery in My orders.' },
  { title: 'They get paid', text: 'We release the money to the seller within 24 hours of you confirming.' },
];

const PROBLEM_STEPS = [
  { title: "Don't confirm delivery", text: 'Confirming releases the money to the seller, so wait until the problem is sorted out.' },
  { title: 'Message us within 48 hours', text: 'Count from the day your order was due. Send your order number, what went wrong, and photos if you have them.' },
  { title: 'We look into it', text: 'We hear from you and the seller, then give you a decision within 3 to 5 business days.' },
];

const SAFETY = [
  { title: 'Pay on Msika only', text: 'If a seller asks you to pay them directly, we are not holding that money and cannot protect it.' },
  { title: 'Keep your PIN private', text: 'Nobody from Msika will ever ask for your mobile money PIN, your password or a login code.' },
  { title: 'Report anything odd', text: 'A price that looks too good, or a seller rushing you? Message us before you pay.' },
];

const questions = (s: SiteSettings) => [
  { q: 'What if I forget to confirm delivery?', a: `The money may be released to the seller automatically ${s.autoReleaseDays} ${s.autoReleaseDays === 1 ? 'day' : 'days'} after your order is sent. Check your order as soon as it arrives, and tell us quickly if something is wrong.` },
  { q: 'Am I covered if I pay cash on delivery?', a: 'With cash on delivery, we never hold your money. Open the parcel and check it before you hand over the cash.' },
  { q: 'Who can sell on Msika?', a: s.autoApproveSellers
    ? 'Every seller applies first with their contact and business details. We can close any shop that breaks our rules.'
    : 'Every seller applies first. Someone on our team reviews the application, and the shop only opens once it is approved.' },
  { q: 'What does it cost?', a: `There is a ${feeLabel(s.platformFeePct)} platform fee on your order, plus delivery. You see both in your total before you pay.` },
];

export function TrustCenterPage() {
  const { user } = useStore();
  const settings = useSiteSettings();
  const STEPS = steps(settings);
  const QUESTIONS = questions(settings);

  return (
    <div className="pg">
      <PageTitle
        tone="green"
        crumbs={[{ label: 'Trust and safety' }]}
        title="Shop safely"
        sub="When you pay with mobile money, we hold it until your order arrives. And our team reviews every seller before their shop opens."
      />

      <div className="pg-wrap pg-section pg-shelves">
        <section className="pg-shelf">
          <h2 className="pg-h2">How your money is protected</h2>
          <ol className="pg-shelf-content pg-steps">
            {STEPS.map((step, i) => (
              <li key={step.title} className="pg-card p-6">
                <span className="pg-h2 text-brand-green-dark" aria-hidden="true">{i + 1}</span>
                <h3 className="pg-h3">{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="pg-split">
          <h2 className="pg-h2">If something goes wrong</h2>
          <ol className="pg-lines">
            {PROBLEM_STEPS.map(step => (
              <li key={step.title}><h3 className="pg-h3">{step.title}</h3><p>{step.text}</p></li>
            ))}
          </ol>
        </section>

        <section className="pg-split">
          <h2 className="pg-h2">Three ways to stay safe</h2>
          <ul className="pg-lines">
            {SAFETY.map(tip => (
              <li key={tip.title}><h3 className="pg-h3">{tip.title}</h3><p>{tip.text}</p></li>
            ))}
          </ul>
        </section>

        <section className="pg-split">
          <h2 className="pg-h2">Good to know</h2>
          <div className="pg-faq">
            {QUESTIONS.map(({ q, a }) => (
              <details key={q}>
                <summary>{q}<Plus aria-hidden="true" /></summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
      </div>

      <section className="bg-brand-yellow">
        <Awning />
        <div className="pg-wrap py-16 md:py-24 flex flex-wrap items-end justify-between gap-8">
          <div>
            <h2 className="pg-h2">Want to sell?</h2>
            <p className="mt-5 max-w-xl text-lg">Apply to open your stall. Once a buyer confirms delivery, you are paid to your EcoCash within 24 hours.</p>
          </div>
          <Link to={user ? '/seller-onboarding' : '/signup?role=seller'} className="pg-btn pg-btn-arrow max-sm:w-full">
            Open your stall <ArrowRight aria-hidden="true" />
          </Link>
        </div>
      </section>

      <ContactBand>Problem with an order, or not sure about a seller? Send us a message and a person from our team will help.</ContactBand>
    </div>
  );
}
