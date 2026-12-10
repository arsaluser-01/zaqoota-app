import React, { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowRight, ClipboardList, Flag, Gift, ReceiptText, Store, Wrench } from 'lucide-react';

const tools = {
  catalog: { label:'Catalog', hint:'Published dishes and linked media', icon:Store },
  orders: { label:'Order value', hint:'In-app amounts and order status', icon:ClipboardList },
  reports: { label:'Listing reports', hint:'Review reports and listing holds', icon:Flag },
  guest: { label:'Rewards & feedback', hint:'Guest program and review setup', icon:Gift },
  support: { label:'Support checks', hint:'Menu, QR, staff and AR', icon:Wrench },
  billing: { label:'Billing', hint:'Agreements, charges and history', icon:ReceiptText },
} as const;
type SectionKey = keyof typeof tools;
const keys = Object.keys(tools) as SectionKey[];

export function AdminRestaurantSections({ sections }: { sections: Record<SectionKey, ReactNode> }) {
  const id = useId();
  const [current,setCurrent] = useState<SectionKey>('catalog');
  const [visited,setVisited] = useState<ReadonlySet<SectionKey>>(()=>new Set(['catalog']));
  const tabs=useRef<Partial<Record<SectionKey,HTMLButtonElement>>>({});
  function activate(key: SectionKey) {
    setCurrent(key);
    setVisited(previous=>previous.has(key)?previous:new Set([...previous,key]));
  }
  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, key: SectionKey) {
    const index = keys.indexOf(key);
    const next = event.key==='Home' ? keys[0] : event.key==='End' ? keys[keys.length-1]
      : event.key==='ArrowLeft' ? keys[(index+keys.length-1)%keys.length]
      : event.key==='ArrowRight' ? keys[(index+1)%keys.length] : null;
    if (!next) return;
    event.preventDefault();
    activate(next);
    tabs.current[next]?.focus();
  }
  return <div className="admin-tools min-w-0">
    <div className="admin-surface admin-tool-index">
      <div className="admin-section-lead">
        <h3>Restaurant tools</h3>
        <p>Choose one area to work in. Switching tools keeps your place in the others.</p>
      </div>
      <div role="tablist" aria-label="Restaurant tools" className="admin-tool-grid">
        {keys.map(key=>{
          const {label,hint,icon:Icon}=tools[key];
          const tab = id + '-tab-' + key;
          const region = id + '-panel-' + key;
          return <button ref={node=>{if(node)tabs.current[key]=node;else delete tabs.current[key];}} key={key}
            type="button" role="tab" id={tab} aria-label={label} aria-selected={current===key}
            aria-controls={region} tabIndex={current===key?0:-1} className="admin-tool-choice"
            onClick={()=>activate(key)} onKeyDown={event=>onKeyDown(event,key)}>
            <span className="admin-tool-icon"><Icon aria-hidden="true" size={18}/></span>
            <span className="min-w-0"><strong>{label}</strong><small>{hint}</small></span>
            <ArrowRight aria-hidden="true" size={15} className="admin-tool-arrow"/>
          </button>;
        })}
      </div>
    </div>
    {keys.map(key => <section key={key} id={id + '-panel-' + key} role="tabpanel"
      aria-labelledby={id + '-tab-' + key} tabIndex={0} hidden={current!==key} className="admin-tool-panel">
      {visited.has(key) ? sections[key] : null}
    </section>)}
  </div>;
}
