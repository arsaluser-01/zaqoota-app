import {describe,expect,it,vi,afterEach} from 'vitest';
import {observeVisibleOnce} from './visibleExposure';
function setup(){
 let callback:(entries:any[])=>void=()=>{};const listeners=new Set<()=>void>();
 const doc={visibilityState:'hidden',addEventListener:(_n:string,f:()=>void)=>listeners.add(f),removeEventListener:(_n:string,f:()=>void)=>listeners.delete(f)};
 vi.stubGlobal('document',doc);vi.stubGlobal('IntersectionObserver',class{constructor(f:(entries:any[])=>void){callback=f}observe(){}disconnect(){}});
 const target={isConnected:true} as Element;
 return {doc,target,emit:(ratio:number)=>callback([{target,isIntersecting:ratio>0,intersectionRatio:ratio}]),foreground:()=>{doc.visibilityState='visible';for(const f of listeners)f();}};
}
afterEach(()=>vi.unstubAllGlobals());
describe('visible exposure',()=>{
 it('does not log hidden and below-half, logs once only when visible in foreground',()=>{const s=setup(),fn=vi.fn();const close=observeVisibleOnce(s.target,fn);s.emit(.2);s.foreground();expect(fn).not.toHaveBeenCalled();s.doc.visibilityState='hidden';s.emit(.8);expect(fn).not.toHaveBeenCalled();s.foreground();expect(fn).toHaveBeenCalledTimes(1);s.emit(1);expect(fn).toHaveBeenCalledTimes(1);close();});
 it('never logs after cleanup',()=>{const s=setup(),fn=vi.fn();const close=observeVisibleOnce(s.target,fn);close();s.foreground();s.emit(1);expect(fn).not.toHaveBeenCalled()});
 it('fails closed if unsupported',()=>{const s=setup();vi.stubGlobal('IntersectionObserver',undefined);const fn=vi.fn();observeVisibleOnce(s.target,fn)();expect(fn).not.toHaveBeenCalled()});
});
