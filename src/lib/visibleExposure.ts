/** Log only a visible, foreground exposure, never merely a mounted or preloaded element. */
export function observeVisibleOnce(element: Element, onVisible: () => void): () => void {
 if (typeof IntersectionObserver === 'undefined' || typeof document === 'undefined') return () => {};
 let visible=false,closed=false;
 const check=()=>{if(closed||!visible||document.visibilityState!=='visible'||!element.isConnected)return;closed=true;observer.disconnect();document.removeEventListener('visibilitychange',check);onVisible();};
 const observer=new IntersectionObserver(entries=>{const entry=entries.find(e=>e.target===element);if(!entry)return;visible=entry.isIntersecting&&entry.intersectionRatio>=0.5;check();},{threshold:[0,0.5]});
 observer.observe(element);document.addEventListener('visibilitychange',check);
 return ()=>{closed=true;observer.disconnect();document.removeEventListener('visibilitychange',check)};
}
