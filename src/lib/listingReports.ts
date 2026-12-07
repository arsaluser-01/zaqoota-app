import { restaurantIdValid } from './adminNavigation';
import { operatorReport, withOperatorCheckTimeout } from './operator';

export const listingReportCategories = {
  prohibited: 'Possibly prohibited item', unsafe: 'Food safety concern', misleading: 'Misleading listing', other: 'Other concern',
} as const;
export const listingReportStatuses = ['received','already_reported','limited','unavailable'] as const;
export type ListingReportCategory = keyof typeof listingReportCategories;
export type ListingReportStatus = typeof listingReportStatuses[number];
export type ReportClient = Parameters<typeof operatorReport>[0];
const object = (v: unknown): v is Record<string,unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
export const isListingReportCategory = (v: unknown): v is ListingReportCategory =>
  typeof v === 'string' && Object.prototype.hasOwnProperty.call(listingReportCategories,v);

export async function sendListingReport(client: ReportClient, restaurantCode: string, itemId: string, requestId: string, category: ListingReportCategory) {
  const { data, error } = await withOperatorCheckTimeout(async () => await client.rpc('submit_listing_report', {
    p_code:restaurantCode, p_item:itemId, p_request:requestId, p_category:category,
  }));
  if (error || !object(data) || !(listingReportStatuses as readonly unknown[]).includes(data.status)) throw Error('Report delivery not confirmed.');
  return data.status as ListingReportStatus;
}

export type ListingHoldAction = 'hold' | 'lift';
export type ListingHoldDecision = { version:number; action:ListingHoldAction; reason:string; created_at:string };
export type Report = { listing_exists?:boolean; decisions?:ListingHoldDecision[]; id: string; item_id: string; item_name: string; item_description: string | null; category: ListingReportCategory; created_at: string };
export type ListingReportPage = { total: number; rows: Report[] };
export function parseListingReportPage(data: unknown, restaurant: string, offset: number): ListingReportPage {
  const invalid = () => Error('Invalid listing report page.');
  if (!object(data) || typeof data.restaurant_id !== 'string' || data.restaurant_id.toLowerCase() !== restaurant.toLowerCase() ||
    typeof data.total !== 'number' || !Number.isSafeInteger(data.total) || data.total < 0 ||
    !Array.isArray(data.rows) || data.rows.length !== Math.min(25, Math.max(0,data.total-offset))) throw invalid();
  const seen = new Set<string>();
  const rows = data.rows.map((x: unknown): Report => {
    if (!object(x) || typeof x.id !== 'string' || !restaurantIdValid(x.id) || seen.has(x.id.toLowerCase()) ||
      typeof x.item_id !== 'string' || !restaurantIdValid(x.item_id) || typeof x.item_name !== 'string' ||
      !(x.item_description === null || typeof x.item_description === 'string') ||
      !isListingReportCategory(x.category) || typeof x.created_at !== 'string' || !Number.isFinite(Date.parse(x.created_at))) throw invalid();
    const moderation = x.listing_exists === undefined && x.decisions === undefined ? {} : parseModeration(x);
    seen.add(x.id.toLowerCase());
    return {id:x.id,item_id:x.item_id,item_name:x.item_name,item_description:x.item_description,category:x.category,created_at:x.created_at,...moderation};
  });
  return {total:data.total,rows};
}

export async function readListingReportPage(client: ReportClient, restaurant: string, offset: number) {
  return parseListingReportPage(await withOperatorCheckTimeout(() => operatorReport(client,'get_operator_listing_reports',{
    p_restaurant:restaurant,p_offset:offset,
  })),restaurant,offset);
}

function parseModeration(row: Record<string,unknown>) {
  const invalid = () => Error('Invalid listing moderation history.');
  if (typeof row.listing_exists !== 'boolean' || !Array.isArray(row.decisions) || row.decisions.length > 5) throw invalid();
  let previous: ListingHoldDecision | undefined;
  const decisions: ListingHoldDecision[] = row.decisions.map((d: unknown) => {
    if (!object(d) || typeof d.version !== 'number' || !Number.isSafeInteger(d.version) || d.version < 1 ||
        (d.action !== 'hold' && d.action !== 'lift') || typeof d.reason !== 'string' || d.reason.length < 8 ||
        typeof d.created_at !== 'string' || !Number.isFinite(Date.parse(d.created_at)) ||
        (previous && (previous.version !== d.version + 1 || previous.action === d.action))) throw invalid();
    previous = {version:d.version,action:d.action,reason:d.reason,created_at:d.created_at};
    return previous;
  });
  return { listing_exists: row.listing_exists, decisions };
}

export async function writeListingHold(client:ReportClient, restaurant:string, report:Report, request:string, action:ListingHoldAction, reason:string) {
  const version=report.decisions?.[0]?.version??0;
  const data = await withOperatorCheckTimeout(() => operatorReport(client,'set_operator_listing_hold',{
    p_restaurant:restaurant,p_item:report.item_id,p_report:report.id,p_request:request,p_version:version,p_action:action,p_reason:reason.trim(),
  }));
  if (object(data)) {
    if (data.status==='recorded' && data.version===version+1) return 'recorded';
    if (data.status==='changed' || data.status==='unavailable') return data.status;
  }
  throw Error('Moderation decision not confirmed.');
}
