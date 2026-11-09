import React from 'react';
const technicalTerms = /supabase|\bbuckets?\b|\bdatabase\b|\bRPC\b|\brecords?\b|\btransactional\b/i;
export function ownerProgress(message: string | null): string {
  return !message ? 'Saving dish and media…' : technicalTerms.test(message) ? 'Saving dish and media…' : message;
}
export function OwnerMessage({ message, fallback }: { message: string; fallback: string }) {
  const technical = technicalTerms.test(message);
  return <div className="space-y-2 break-words">
    <p>{technical ? fallback : message}</p>
    {technical && <details><summary className="cursor-pointer font-semibold">Support details</summary><p className="mt-2 whitespace-pre-wrap break-words">{message}</p></details>}
  </div>;
}
