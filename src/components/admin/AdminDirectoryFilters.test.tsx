import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { AdminDirectoryFilters } from './AdminDirectoryFilters';
const handlers={onSearch:()=>{},onChange:()=>{}};

test('shows search without opening secondary options',()=>{
 const result=renderToStaticMarkup(<AdminDirectoryFilters search="" publication="all" status="all" sort="newest" {...handlers}/>);
 expect(result).toContain('Search name or menu code');
 expect(result).toContain('aria-expanded="false"');
 expect(result).not.toContain('Clear search and filters');
});

test('shows active directory constraints even when filter settings are collapsed',()=>{
 const result=renderToStaticMarkup(<AdminDirectoryFilters search="" publication="draft" status="expired" sort="renewal" {...handlers}/>);
 expect(result).toContain('3 changed options');
 expect(result).toContain('Publication: draft');
 expect(result).toContain('Agreement: expired');
 expect(result).toContain('Sort: Renewal date');
 expect(result).toContain('Clear search and filters');
});
