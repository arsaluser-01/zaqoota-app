import { describe, expect, it } from 'vitest';
import type { OwnerAnalytics } from './ownerAnalytics';
import type { OwnerOperationsReport } from './ownerOperationsAnalytics';
import { makeOwnerReportCsv } from './ownerReportCsv';

const scope={restaurant_id:'venue', days:7 as const, start_date:'2026-12-04', end_date:'2026-12-10'};
const activity:OwnerAnalytics={
  ...scope,time_zone:'UTC',generated_at:'2026-12-10T08:20:00Z',
  totals:{menu_open:15,item_view:5,ar_start:0,ar_failed:0},
  daily:[{date:'2026-12-04',menu_open:15,item_view:5,ar_start:0,ar_failed:0}],
  popular_dishes:[{item_id:'dish',name:'=Example "dish"',views:5}],unattributed_dish_views:0,
};
const ops:OwnerOperationsReport={...scope,
  orders:{batches:2,submitted:1,confirmed:0,cancelled:0,served:1},
  best_ordered_items:[{name:'Tea',quantity:2}],
  service:{total:0,completed:0,accepted:0,awaiting_acceptance:0,response_sample_count:0,average_acceptance_minutes:null,by_kind:[]},
  feedback:{responses:0,average_rating:null,low_ratings:0},
  loyalty:{awards:0,redemptions:0,points_awarded:0,points_redeemed:0},
};
describe('owner analytics download',()=>{
  it('exports selected report and date with spreadsheet-safe labels and no cross-report rows',()=>{
    const result=makeOwnerReportCsv('menu','  +My Kitchen',activity,ops)!;
    expect(result.filename).toBe('foodlantern-menu-2026-12-04-to-2026-12-10-utc.csv');
    expect(result.contents.startsWith('\uFEFF')).toBe(true);
    expect(result.contents).toContain('\r\n');
    expect(result.contents).toContain(`"'  +My Kitchen","2026-12-04","2026-12-10","UTC","menu"`);
    expect(result.contents).toContain(`"'=Example ""dish""",5`);
    expect(result.contents).toContain('"2026-12-04","",15');
    expect(result.contents).not.toContain('"In-app order batches');
  });
  it('does not export an incomplete overview or mix restaurants and dates',()=>{
    expect(makeOwnerReportCsv('overview','Venue',activity,null)).toBeNull();
    expect(makeOwnerReportCsv('overview','Venue',activity,{...ops,restaurant_id:'other'})).toBeNull();
    expect(makeOwnerReportCsv('overview','Venue',activity,{...ops,start_date:'2026-11-11'})).toBeNull();
    expect(makeOwnerReportCsv('overview','Venue',activity,ops)?.contents).toContain('"In-app order batches, not sales"');
  });
  it('keeps a missing average blank and actual zero numeric',()=>{
    const result=makeOwnerReportCsv('feedback','Venue',null,ops)!;
    expect(result.contents).toContain('"responses","","",0');
    expect(result.contents).toContain('"average_rating","","",""');
    expect(result.contents).not.toContain('Dish');
  });
});
