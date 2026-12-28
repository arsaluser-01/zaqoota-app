import logoOnDark from '../assets/daavaro-y2h-dark.svg';
import logoOnLight from '../assets/daavaro-y2h-print.svg';

/** Daavaro bowl mark. Its own dark tile keeps it readable on every background. */
export function DaavaroMark({ className = 'size-9' }: { className?: string }) {
  return <img src="/favicon.svg" alt="" width={64} height={64} className={`shrink-0 ${className}`} />;
}

/** Full Daavaro logo. The light and dark artwork follow the app theme; the name is read out once. */
export function DaavaroLogo({ className = 'h-8' }: { className?: string }) {
  return (
    <span role="img" aria-label="Daavaro" className="inline-flex shrink-0">
      <img src={logoOnLight} alt="" width={449} height={96} className={`w-auto dark:hidden ${className}`} />
      <img src={logoOnDark} alt="" width={449} height={96} className={`hidden w-auto dark:block ${className}`} />
    </span>
  );
}
