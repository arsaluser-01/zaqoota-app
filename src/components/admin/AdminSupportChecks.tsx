import { useId, useState, type ReactNode } from 'react';

type SupportSection = { id: string; title: string; content: ReactNode };

function SupportCheck({ title, content }: SupportSection) {
  const [opened, setOpened] = useState(false);
  return <details className="rounded-xl border border-current/15"
    onToggle={event => { if (event.currentTarget.open) setOpened(true); }}>
    <summary className="min-h-11 cursor-pointer rounded-xl px-3 py-2.5 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">{title}</summary>
    {opened && <div className="px-2 pb-2">{content}</div>}
  </details>;
}

export default function AdminSupportChecks({ sections }: { sections: readonly SupportSection[] }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="rounded-2xl border border-paper-border bg-white dark:border-night-border dark:bg-night-panel">
      <h3 id={id} className="p-5 font-bold">Restaurant support checks</h3>
      <div className="space-y-2 px-5 pb-5">
        <p className="pb-2 text-sm">Open a topic to find its read-only checks. You can keep more than one topic open.</p>
        {sections.map(section => <SupportCheck key={section.id} {...section} />)}
      </div>
    </section>
  );
}
