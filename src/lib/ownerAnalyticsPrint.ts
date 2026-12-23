type PrintMetadata={restaurant:string;title:string;period:string;generated:string;comparison:boolean;partial:boolean};
const rootId='daavaro-analytics-print-document';

const printStyle= `
#${rootId}{display:none!important}
@media print{
  @page{size:A4 portrait;margin:13mm}
  html,body{height:auto!important;min-height:0!important;overflow:visible!important;background:white!important;color:#253B31!important}
  body[data-daavaro-analytics-print] > :not(#${rootId}){display:none!important}
  body[data-daavaro-analytics-print]{display:block!important;margin:0!important;padding:0!important}
  #${rootId}{display:block!important;background:white!important;color:#253B31;font:10pt/1.4 Arial,sans-serif;width:100%;min-width:0;print-color-adjust:exact;-webkit-print-color-adjust:exact}
  #${rootId} header{border-bottom:2px solid #4C7964;padding:0 0 12px;margin-bottom:12px;break-after:avoid}
  #${rootId} .report-brand{font-size:12pt;font-weight:800;letter-spacing:1px;color:#152E2B}
  #${rootId} h1{font-size:20pt;line-height:1.15;font-weight:800;margin:8px 0 4px}
  #${rootId} h4{font-size:12pt;break-after:avoid}
  #${rootId} .report-meta{margin:3px 0;font-size:9pt;color:#58685D;overflow-wrap:anywhere}
  #${rootId} .report-scope{margin:8px 0;font-size:9pt;padding:7px;border:1px solid #D9DFD2;background:#F7F9F3}
  #${rootId} .report-content{display:block}
  #${rootId} .report-content>div{margin-bottom:10px}
  #${rootId} .report-content>div.grid{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px}
  #${rootId} .report-content>div.grid:has(>section:only-child){grid-template-columns:minmax(0,1fr)!important}
  #${rootId} section,#${rootId} article{margin-bottom:8px;border-radius:6px!important;box-shadow:none!important;padding:8px!important;min-height:0!important}
  #${rootId} article,#${rootId} section[aria-labelledby]{break-inside:avoid}
  #${rootId} section:has(table){break-inside:auto}
  #${rootId} [class*="overflow-"]{overflow:visible!important}
  #${rootId} table{width:100%!important;min-width:0!important;table-layout:auto;border-collapse:collapse;font-size:8pt}
  #${rootId} thead{display:table-header-group}
  #${rootId} th,#${rootId} td{padding:5px 3px!important;max-width:none!important;white-space:normal!important;overflow-wrap:anywhere}
  #${rootId} tr{break-inside:avoid}
  #${rootId} th{background:#F2F5EE;text-align:left}
  #${rootId} svg{max-width:100%;min-width:0!important}
  #${rootId} .report-content>p{font-size:9pt;margin:10px 0}
  #${rootId} .report-static{cursor:default;box-shadow:none!important;pointer-events:none}
  #${rootId} .report-order-header{display:grid!important;grid-template-columns:1fr 1fr 1.3fr .7fr 1fr!important}
  #${rootId} .report-order-row{grid-template-columns:1fr 1fr 1.3fr .7fr 1fr!important}
  #${rootId} .report-order-row svg{display:none}
}
`;

function paragraph(doc:Document,container: HTMLElement,label:string,className:string){
  const p=doc.createElement('p');p.className=className;p.textContent=label;container.append(p);
}

// Snapshot only the already-authorized, currently visible report. No extra data request or new permission.
export function buildAnalyticsPrintDocument(content:HTMLElement,meta:PrintMetadata){
  const doc=content.ownerDocument;
  const root=doc.createElement('main');root.id=rootId;
  const style=doc.createElement('style');style.textContent=printStyle;root.append(style);
  const header=doc.createElement('header');root.append(header);
  paragraph(doc,header,'DAAVARO · OWNER REPORT','report-brand');
  const title=doc.createElement('h1');title.textContent=meta.title;header.append(title);
  paragraph(doc,header,meta.restaurant+' · '+meta.period+' (PKT)','report-meta');
  paragraph(doc,header,'Data generated: '+meta.generated+' (PKT) · '+(meta.comparison?'Prior-period comparison where available':'Selected period only')+(meta.partial?' · Today is partial':''),'report-meta');
  paragraph(doc,root,'Print snapshot: visible report totals and charts, displayed ranking groups and current detail page only. Detail filters and expanded rows reflect the selection at print time. Not an independent POS or payment record.','report-scope');
  if(content.querySelector('[role=alert]')||[...content.querySelectorAll('[role=status]')].some(n=>/^Loading /i.test(n.textContent?.trim()||'')))paragraph(doc,root,'Some report details have not loaded or could not be verified; this snapshot is incomplete.','report-scope');
  const snapshot=content.cloneNode(true) as HTMLElement;snapshot.className='report-content';root.append(snapshot);
  // Keep selected filters as plain metadata, not interactive widgets.
  snapshot.querySelectorAll<HTMLElement>('[class~="print:hidden"]').forEach((node,sourceIndex)=>{
    const liveNode=content.querySelectorAll('[class~="print:hidden"]')[sourceIndex];
    const selections=[...node.querySelectorAll<HTMLSelectElement|HTMLInputElement>('select,input')].map((input,index)=>{
      input=liveNode?.querySelectorAll<HTMLSelectElement|HTMLInputElement>('select,input')[index]??input;
      const label=input.closest('label')?.firstChild?.textContent?.trim();
      const value=input.tagName==='SELECT'?(input as HTMLSelectElement).selectedOptions[0]?.textContent:input.value;
      return label&&value?label+': '+value:null;
    }).filter(Boolean);
    if(selections.length){const p=doc.createElement('p');p.className='report-meta';p.textContent=selections.join(' · ');node.replaceWith(p);}else node.remove();
  });
  // Action buttons disappear; chart legends and order-row buttons become static content.
  snapshot.querySelectorAll<HTMLButtonElement>('button').forEach(button=>{
    if(!button.hasAttribute('aria-pressed')&&!button.hasAttribute('aria-expanded')){button.remove();return;}
    const staticNode=doc.createElement('div');staticNode.className=button.className+' report-static'+(button.hasAttribute('aria-expanded')?' report-order-row':'');
    while(button.firstChild)staticNode.append(button.firstChild);button.replaceWith(staticNode);
  });
  snapshot.querySelectorAll<HTMLElement>('[role="status"]').forEach(node=>{if(/^Select (a|an) /.test(node.textContent?.trim()||''))node.remove();});
  snapshot.querySelectorAll<HTMLElement>('[class]').forEach(node=>{
    // Printed paper is always light; no change to the live dashboard theme.
    const cls=node.getAttribute('class');if(cls)node.setAttribute('class',cls.split(/\s+/).filter(c=>!c.startsWith('dark:')&&!c.startsWith('hover:')&&!c.startsWith('focus-visible:')).join(' '));
  });
  snapshot.querySelectorAll('[tabindex], [role="button"]').forEach(node=>{node.removeAttribute('tabindex');node.removeAttribute('role')});
  snapshot.querySelectorAll('[id]').forEach(node=>{node.id='print-'+node.id});
  snapshot.querySelectorAll('[aria-labelledby]').forEach(node=>{node.setAttribute('aria-labelledby',(node.getAttribute('aria-labelledby')||'').split(/\s+/).map(s=>'print-'+s).join(' '))});
  return root;
}

export function printAnalyticsReport(content:HTMLElement,meta:PrintMetadata){
  const doc=content.ownerDocument,win=doc.defaultView;
  if(!win)return;
  doc.getElementById(rootId)?.remove();
  const root=buildAnalyticsPrintDocument(content,meta);
  doc.body.append(root);doc.body.setAttribute('data-daavaro-analytics-print','');
  const cleanup=()=>{if(root.isConnected){root.remove();doc.body.removeAttribute('data-daavaro-analytics-print');}win.removeEventListener('afterprint',cleanup);};
  win.addEventListener('afterprint',cleanup,{once:true});
  try{win.print();}catch(error){cleanup();throw error;}
}
