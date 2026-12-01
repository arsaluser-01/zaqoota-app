import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { runStagingAuthzProbe, type ProbeResult, type StagingAuthzClient } from '../../lib/stagingAuthzProbe';

export default function StagingAuthzDiagnostic() {
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<ProbeResult[] | null>(null);

  async function run() {
    if (!supabase || running) return;
    setRunning(true);
    setResults(null);
    try {
      setResults(await runStagingAuthzProbe(supabase as unknown as StagingAuthzClient));
    } catch {
      setResults([{ name: 'Staging authorization checks', status: 'blocked', code: 'NETWORK_OR_SERVER_ERROR' }]);
    } finally {
      setRunning(false);
    }
  }

  return <main className="min-h-screen bg-[#131714] px-4 py-8 text-[#F5F2EB] sm:px-8">
    <section className="mx-auto max-w-2xl rounded-2xl border border-[#39443B] bg-[#1A211C] p-5 sm:p-7">
      <p className="text-xs font-bold uppercase tracking-[.16em] text-[#D0AA62]">Temporary staging check</p>
      <h1 className="mt-2 text-2xl font-bold">Restaurant access verification</h1>
      <p className="mt-3 text-sm leading-6 text-[#C6CEC6]">Uses this browser’s existing signed-in account and fixed synthetic staging cases. It reads only authorization-scoped queues/catalog access. The Table 3 check submits no order lines and is rejected before order validation or writes.</p>
      <button type="button" onClick={() => void run()} disabled={running || !supabase}
        className="mt-5 min-h-12 rounded-xl bg-[#C8A458] px-5 font-bold text-[#151813] disabled:opacity-60">
        {running ? 'Checking access…' : 'Run fixed staging checks'}
      </button>
      {!supabase && <p role="status" className="mt-4 text-sm">Staging connection is unavailable in this build.</p>}
      {results && <ul aria-live="polite" className="mt-6 space-y-3">
        {results.map((result, index) => <li key={`${result.name}-${index}`} className="flex items-start justify-between gap-4 rounded-lg border border-[#39443B] p-3 text-sm">
          <span>{result.name}{result.code && <span className="ml-2 font-mono text-xs text-[#AEB8AF]">{result.code}</span>}</span>
          <strong className={result.status === 'pass' ? 'text-emerald-300' : result.status === 'fail' ? 'text-rose-300' : 'text-amber-200'}>{result.status.toUpperCase()}</strong>
        </li>)}
      </ul>}
      <p className="mt-6 text-xs text-[#9BA69D]">No response records, account identifiers, session data or credentials are displayed or logged.</p>
    </section>
  </main>;
}

