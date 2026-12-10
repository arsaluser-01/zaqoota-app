import {useId,type ReactNode} from 'react';
import {attentionStyles,type AttentionTone} from './waiterAttention';
export default function AttentionLane({title,description,tone,count,children}:{
 title:string;description:string;tone:AttentionTone;count:number;children:ReactNode;
}){
 const heading=useId();
 const style=attentionStyles[tone];
 return <section aria-labelledby={heading} className="space-y-2">
  <header className={'flex min-w-0 items-center justify-between gap-3 rounded-xl border px-3 py-2 '+style.surface}>
   <div className="min-w-0">
    <h3 id={heading} className="break-words font-heading text-sm font-extrabold">{title}</h3>
    <p className="mt-0.5 text-xs">{description}</p>
   </div>
   <span className={'shrink-0 rounded-full px-2 py-1 text-xs font-bold tabular-nums '+style.badge} aria-label={count+' items'}>{count}</span>
  </header>
  <div className="space-y-2">{children}</div>
 </section>;
}
