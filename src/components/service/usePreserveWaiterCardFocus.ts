import {useCallback,useLayoutEffect,useRef} from 'react';
export function usePreserveWaiterCardFocus<T extends HTMLElement=HTMLElement>(){
 const root=useRef<T|null>(null);
 const saved=useRef<{key:string;previous:Element}|null>(null);
 const remember=useCallback(()=>{
  const previous=document.activeElement;
  const card=previous?.closest<HTMLElement>('[data-waiter-card]');
  saved.current=previous&&card?.dataset.waiterCard&&root.current?.contains(card)
    ? {key:card.dataset.waiterCard,previous}:null;
 },[]);
 useLayoutEffect(()=>{
  const focus=saved.current;
  saved.current=null;
  if(!focus||focus.previous.isConnected||document.activeElement!==document.body)return;
  const equivalent=Array.from(root.current?.querySelectorAll<HTMLElement>('[data-waiter-card]')??[])
    .find(node=>node.dataset.waiterCard===focus.key&&!node.closest('details:not([open])'));
  (equivalent??root.current?.querySelector<HTMLElement>('[data-work-focus-anchor]'))?.focus();
 });
 return {root,remember};
}
