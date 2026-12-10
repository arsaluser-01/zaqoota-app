import { isOpenServiceRequest, serviceRequestUrgency, type ServiceRequest } from './service';
export const attentionStyles = {
  help: { surface:'border-[#E5ADAA] bg-[#FDF0EF] text-[#792A28] dark:border-[#844744] dark:bg-[#392422] dark:text-[#FFD3D0]', badge:'bg-[#792A28] text-white dark:bg-[#FFD3D0] dark:text-[#392422]' },
  new: { surface:'border-[#E4C36F] bg-[#FFF7DE] text-[#613600] dark:border-[#82672D] dark:bg-[#372D16] dark:text-[#FFDA86]', badge:'bg-[#613600] text-white dark:bg-[#FFDA86] dark:text-[#372D16]' },
  active: { surface:'border-[#9BCBB8] bg-[#EAF7F0] text-[#15543E] dark:border-[#447461] dark:bg-[#1B332B] dark:text-[#B8ECD6]', badge:'bg-[#15543E] text-white dark:bg-[#B8ECD6] dark:text-[#1B332B]' },
  waiting: { surface:'border-[#A8C4E7] bg-[#EDF4FF] text-[#23466E] dark:border-[#4C668F] dark:bg-[#252F47] dark:text-[#C7DBFF]', badge:'bg-[#23466E] text-white dark:bg-[#C7DBFF] dark:text-[#252F47]' },
  quiet: { surface:'border-[#C9D2CB] bg-[#F0F4F1] text-[#3D5346] dark:border-[#546458] dark:bg-[#2A342E] dark:text-[#D6E3D8]', badge:'bg-[#3D5346] text-white dark:bg-[#D6E3D8] dark:text-[#2A342E]' },
} as const;
export type AttentionTone=keyof typeof attentionStyles;
export const orderLanes = [
  { id:'issue',tone:'help',title:'Needs manager review',description:'A bill was flagged. Don’t confirm payment here until a manager reviews it.' },
  { id:'confirm',tone:'new',title:'New orders to confirm',description:'Start here when new orders arrive.' },
  { id:'bills',tone:'active',title:'Bills and checkout',description:'A bill was requested or shown. Payment is separate.' },
  { id:'wait',tone:'waiting',title:'Confirmed, not served',description:'These orders are acknowledged. Food readiness is not tracked here.' },
  { id:'served',tone:'quiet',title:'Served and other open tables',description:'Keep these in view without treating them as new work.' },
] as const;
export const requestLanes = [
  {id:'help',tone:'help',title:'Needs attention',description:'Escalated, overdue, or critical requests stay visible.'},
  {id:'new',tone:'new',title:'New requests',description:'Waiting for someone to accept.'},
  {id:'active',tone:'active',title:'In progress',description:'Accepted but not yet completed.'},
] as const;
export type OrderLane=typeof orderLanes[number]['id'];
export type RequestLane=typeof requestLanes[number]['id'];
type Batch={status:string;created_at:string};
export function laneForOrder<T extends {session:{bill_state?:string|null};orders:ReadonlyArray<Batch>}>(entry:T):OrderLane{
 if(entry.session.bill_state==='needs_review')return 'issue';
 if(entry.orders.some(order=>order.status==='submitted'))return 'confirm';
 if(entry.session.bill_state==='requested'||entry.session.bill_state==='issued')return 'bills';
 if(entry.orders.some(order=>order.status==='confirmed'))return 'wait';
 return 'served';
}
export function laneForRequest(row:ServiceRequest, now=Date.now()):RequestLane|null{
 if(!isOpenServiceRequest(row))return null;
 const urgency=serviceRequestUrgency(row,now);
 if(row.escalated_at||urgency==='critical'||urgency==='overdue')return 'help';
 return row.status==='pending'?'new':'active';
}
export function waiterOwnsRequest(row:Pick<ServiceRequest,'assigned_to'|'accepted_by'>,id:string){
 return (row.assigned_to??row.accepted_by)===id;
}
export function acceptsWaiterAction(row:Pick<ServiceRequest,'assigned_to'|'accepted_by'|'status'>,id:string){
 return row.status==='pending'||(row.status==='accepted'&&waiterOwnsRequest(row,id));
}
