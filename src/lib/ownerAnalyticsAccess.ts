
import {useCallback,useEffect,useState,useRef} from 'react';
export type AnalyticsAccess='legacy'|'none'|'limited'|'full';
export function parseAnalyticsAccess(raw:unknown,restaurantId:string):AnalyticsAccess{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Analytics access could not be verified.');
 const v=raw as Record<string,unknown>;
 if(v.restaurant_id!==restaurantId||typeof v.level!=='string'||!['legacy','none','limited','full'].includes(v.level))throw Error('Analytics access could not be verified.');
 return v.level as AnalyticsAccess;
}
export async function fetchOwnerAnalyticsAccess(restaurantId:string,signal?:AbortSignal){
 const {supabase}=await import('./supabase');if(!supabase)throw Error('Analytics access is unavailable.');
 const query=supabase.rpc('get_owner_analytics_access',{p_restaurant:restaurantId});
 const {data,error}=await (signal?query.abortSignal(signal):query);
 if(error)throw Error('Analytics access could not be verified.');
 return parseAnalyticsAccess(data,restaurantId);
}
export function allowsAnalytics(level:AnalyticsAccess,scope:'overview'|'full'){
 return level==='legacy'||level==='full'||(scope==='overview'&&level==='limited');
}
export function useOwnerAnalyticsAccess(restaurantId:string|null|undefined){
 const [state,setState]=useState<{id:string;level:AnalyticsAccess|null;error:string|null}>({id:'',level:null,error:null});
 const [revision,setRevision]=useState(0);const refresh=useCallback(()=>{setState(s=>({...s,level:null,error:null}));setRevision(v=>v+1)},[]);
 useEffect(()=>{
  if(!restaurantId)return;let stopped=false;let current:AbortController|null=null;
  const check=()=>{current?.abort();const c=new AbortController();current=c;
   fetchOwnerAnalyticsAccess(restaurantId,c.signal).then(level=>{if(!stopped&&!c.signal.aborted)setState({id:restaurantId,level,error:null})}).catch(e=>{if(!stopped&&!c.signal.aborted)setState({id:restaurantId,level:null,error:e.message})});};
  check();const onFocus=()=>{if(document.visibilityState==='visible')check();};
  window.addEventListener('focus',onFocus);document.addEventListener('visibilitychange',onFocus);const timer=window.setInterval(onFocus,30_000);
  return()=>{stopped=true;current?.abort();window.removeEventListener('focus',onFocus);document.removeEventListener('visibilitychange',onFocus);window.clearInterval(timer);};
 },[restaurantId,revision]);
 const matched=state.id===restaurantId;return {level:matched?state.level:null,error:matched?state.error:null,refresh};
}
export type AnalyticsActionGuard=(action:()=>void)=>void;
export function useAnalyticsActionGuard(restaurantId:string,scope:'overview'|'full',onChanged:()=>void){
 const [error,setError]=useState('');const mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
 const guard:AnalyticsActionGuard=action=>{
  setError('');void fetchOwnerAnalyticsAccess(restaurantId).then(level=>{
   if(!mounted.current)return;
   if(!allowsAnalytics(level,scope)){setError('Analytics access changed. The report is being refreshed.');onChanged();return;}
   action();
  }).catch(()=>{if(mounted.current){setError('Analytics access could not be verified. Nothing was exported or printed.');onChanged();}});
 };
 return {guard,error};
}
