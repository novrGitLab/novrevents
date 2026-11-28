import { Faq } from '@/components/marketing/faq'
import { EditorialPhoto } from '@/components/marketing/photo'
import { TicketMascot } from '@/components/marketing/ticket-mascot'
import { PlannerForm } from './planner-form'
export const metadata = {
  title: 'Event planning enquiries',
  description:
    'Request help planning a wedding, anniversary, conference or community event. Send the NovrEvents planning team a private event brief.',
  alternates: { canonical: '/planning' },
}
const questions = [
  ['What if the date or guest count changes?', 'Choose the date you are working towards and give your best headcount, including anyone arriving later. Mention alternative dates or a likely range in the brief. You can refine both when the planning team follows up.'],
  ['Do I need to have a venue booked?', 'A city or neighbourhood is enough. If you have shortlisted venues, include their names and any limits on access, catering or closing times.'],
  ['What can I include in the brief?', 'Describe the occasion and the parts you want help coordinating, such as guest arrivals, seating, suppliers or the running order. Include any access needs the team should account for when considering venues.'],
  ['Does sending a brief reserve a date?', 'The brief starts a conversation. Before making commitments, you and the planning team can agree on the scope, costs and availability of any venue or suppliers.'],
  ['Who receives my enquiry?', 'The NovrEvents planning team reviews your brief privately and follows up using the email address you provide. Your contact details do not appear in the event directory.'],
] as const

export default function PlanningPage() {
  return (
    <article className="spread guide-article">
      <header className="guide-lead">
        <div>
          <h1 className="spread-heading">
            Plan the <em>occasion.</em>
          </h1>
          <p>
            Whether it’s a conference for two hundred or an anniversary lunch for twenty, tell the planning
            team who’s coming, where you’re gathering and what you need a hand with.
          </p>
          <a className="ink-link" href="#planning-brief">
            Send an event brief ↓
          </a>
        </div>
        <EditorialPhoto
          name="anniversary"
          alt="A couple at their anniversary lunch, surrounded by family"
          priority
          sizes="(max-width: 720px) 100vw, 55vw"
        />
      </header>
      <section className="planning-spread" id="planning-brief">
        <div className="brief-layout">
          <div>
            <h2 className="spread-heading">Your <em>event brief.</em></h2>
            <p>
              Choose your proposed date and estimate your guest count. Include access needs and the parts
              you want to coordinate yourself.
            </p>
            <p>
              Only the planning team receives your contact details. Sending a brief does not reserve a venue
              or commit you to a fee.
            </p>
            <TicketMascot small className="brief-host" />
          </div>
          <PlannerForm />
        </div>
      </section>
      <Faq group="planning-questions" title="Planning" accent="questions." answers={questions} />
    </article>
  )
}
