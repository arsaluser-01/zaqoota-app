import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { DaavaroLogo } from './DaavaroLogo';

/** The address people write to about their data. The page leaves the sentence out until this is set. */
const contactEmail = '';

const sections: { title: string; body: ReactNode }[] = [
  { title: 'Who this is for', body: <p>Daavaro provides digital table menus to restaurants. This page explains what we keep when you read a menu, order, or manage a restaurant. The restaurant you visit also sees what you send it, and decides how it uses that information.</p> },
  { title: 'When you read a menu', body: <>
    <p>You do not need an account. We count menu, dish and 3D views so the restaurant can see what is popular.</p>
    <p>To stop misuse, we turn your network address into a scrambled code. Visit sessions and the limits based on that code are cleared within about a day. We do not use advertising trackers.</p>
  </> },
  { title: 'When you order or ask for service', body: <p>We keep the table, the dishes, sizes, quantities, prices, any note, and the time, so the restaurant can serve you and keep its records. A note is visible to staff, so please write only what they need to know.</p> },
  { title: 'Takeaway and delivery by WhatsApp', body: <p>The name, phone number and address you type are put into a WhatsApp message that you send to the restaurant yourself. We do not save them. WhatsApp and the restaurant handle the message from there.</p> },
  { title: 'Feedback, reports and rewards', body: <>
    <p>Feedback goes privately to the restaurant with your ratings, any comment, and your table if you opened the menu from a table. It does not ask for your name. A Google review, if you choose to leave one, is public and handled by Google.</p>
    <p>Reporting a dish needs a signed-in account; the report keeps your account and the reason you choose, and comes to Daavaro. A rewards card keeps your stamps and visits under a random key, not your name.</p>
  </> },
  { title: 'If you sign in', body: <p>Signing in is optional for guests. We keep your email address, saved dishes, and the orders you place while signed in. Restaurant owners and staff also have accounts with their email address, a protected password that we cannot read, and a record of important actions.</p> },
  { title: 'What stays on your device', body: <p>Your browser remembers your cart, favourites, language, colours, rewards key, and the access to your table’s order. Clearing this site’s data in your browser removes them. Keep your rewards recovery key before you do.</p> },
  { title: 'Who helps us run the service', body: <p>Supabase stores the data and photos and sends or checks sign-ins. Our hosting and email providers deliver the site and messages. If a page crashes, a short technical report with personal details removed may go to Sentry. If a restaurant uses menu import, the menu file it uploads is read by OpenAI. We do not sell your information.</p> },
  { title: 'How long we keep it', body: <p>Orders, feedback, rewards and accounts are kept while the restaurant uses Daavaro, because they are part of its records. They are not deleted automatically today.</p> },
  { title: 'Your choices', body: <p>You can ask to see, correct or delete information linked to you. {contactEmail
    ? <>Write to <a className="font-semibold underline" href={`mailto:${contactEmail}`}>{contactEmail}</a>, or speak to the restaurant.</>
    : 'Please speak to the restaurant, which will pass your request to us.'} For an order without an account, tell us the restaurant, table, date and time, because we do not have your name.</p> },
];

export function PrivacyPage() {
  return <main className="min-h-screen bg-paper-base px-4 py-8 text-ink dark:bg-night-base dark:text-cream sm:px-6">
    <article className="mx-auto max-w-2xl">
      <a href="/" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-olive-deep underline-offset-4 hover:underline dark:text-brass">
        <ArrowLeft className="size-4" aria-hidden="true" /> Daavaro home
      </a>
      <DaavaroLogo className="mt-4 h-9" />
      <h1 className="mt-6 font-heading text-3xl font-extrabold">Privacy</h1>
      <p className="mt-2 text-sm text-ink-muted dark:text-cream-muted">Last updated 1 January 2027</p>
      {sections.map(section => <section key={section.title} className="mt-7">
        <h2 className="font-heading text-lg font-bold">{section.title}</h2>
        <div className="mt-2 space-y-2 text-base leading-relaxed">{section.body}</div>
      </section>)}
    </article>
  </main>;
}
