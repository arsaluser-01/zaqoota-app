import { describe, expect, it } from 'vitest';
import { staffWorkspaceKey } from './service';

describe('staff workspace render scope', () => {
  const manager={id:'one',role:'manager' as const,owner:false};
  it('restarts workspace state if the current restaurant membership changes role',()=>{
    expect(staffWorkspaceKey(manager)).not.toBe(staffWorkspaceKey({...manager,role:'waiter'}));
    expect(staffWorkspaceKey(manager)).not.toBe(staffWorkspaceKey({...manager,role:'owner',owner:true}));
  });
  it('restarts when restaurant or owner privileges change',()=>{
    expect(staffWorkspaceKey(manager)).not.toBe(staffWorkspaceKey({...manager,id:'two'}));
    expect(staffWorkspaceKey(manager)).not.toBe(staffWorkspaceKey({...manager,owner:true}));
  });
  it('does not restart merely when the restaurant list refreshes',()=>{
    const updated={...manager,name:'New label',availability:'break'};
    expect(staffWorkspaceKey(manager)).toBe(staffWorkspaceKey(updated));
  });
});
