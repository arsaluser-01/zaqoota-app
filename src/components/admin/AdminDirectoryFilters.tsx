import React, { useId, useState } from 'react';
import { ChevronDown, Search, SlidersHorizontal } from 'lucide-react';
import { adminSubscriptionStatuses } from '../../lib/adminNavigation';

export function AdminDirectoryFilters({ search, publication, status, sort, onSearch, onChange }: {
  search: string; publication: string; status: string; sort: string;
  onSearch: (value: string) => void;
  onChange: (values: Record<string,string>) => void;
}) {
  const [expanded,setExpanded]=useState(false);
  const id=useId();
  const count=Number(publication!=='all')+Number(status!=='all')+Number(sort!=='newest');
  return <section className="admin-surface admin-directory-filter" aria-label="Find restaurants">
    <div className="admin-filter-row">
      <label className="admin-search-field">
        <span>Search name or menu code</span>
        <span className="admin-search-wrap"><Search aria-hidden="true" size={17}/>
          <input maxLength={100} value={search} onChange={event=>onSearch(event.currentTarget.value)}
            placeholder="Restaurant name or menu code" />
        </span>
      </label>
      <button type="button" className="admin-quiet-action admin-filter-toggle" aria-expanded={expanded}
        aria-controls={id} onClick={()=>setExpanded(value=>!value)}>
        <SlidersHorizontal aria-hidden="true" size={16}/> Filters &amp; sort
        {count>0&&<span className="admin-filter-count" aria-label={count+' changed options'}>{count}</span>}
        <ChevronDown aria-hidden="true" size={16}/>
      </button>
    </div>
    <div id={id} hidden={!expanded} className="admin-filter-options">
      <label>Publication
        <select value={publication} onChange={event=>onChange({publication:event.currentTarget.value})}>
          <option value="all">All publication states</option><option value="published">Published</option><option value="draft">Draft</option>
        </select>
      </label>
      <label>Agreement
        <select value={status} onChange={event=>onChange({status:event.currentTarget.value})}>
          {adminSubscriptionStatuses.map(value=><option key={value} value={value}>{value==='all'?'All agreement states':value[0].toUpperCase()+value.slice(1)}</option>)}
        </select>
      </label>
      <label>Sort by
        <select value={sort} onChange={event=>onChange({sort:event.currentTarget.value})}>
          <option value="newest">Newest restaurant</option><option value="name">Restaurant name</option><option value="renewal">Renewal date</option>
        </select>
      </label>
    </div>
    {(count>0||search)&&<div className="admin-active-filters">
      <span aria-live="polite">
        {publication!=='all'&&<span className="admin-filter-chip">Publication: {publication}</span>}
        {status!=='all'&&<span className="admin-filter-chip">Agreement: {status}</span>}
        {sort!=='newest'&&<span className="admin-filter-chip">Sort: {sort==='name'?'Restaurant name':'Renewal date'}</span>}
      </span>
      <button type="button" className="admin-quiet-action" onClick={()=>onChange({search:'',publication:'all',status:'all',sort:'newest'})}>Clear search and filters</button>
    </div>}
  </section>;
}
