import {describe,it,expect,vi} from 'vitest';
import {recoveryMfa,updateRecoveredPassword} from './recoveryMfa';
function client(current='aal1',next='aal2') { return {mfa:{
 getAuthenticatorAssuranceLevel:vi.fn().mockResolvedValue({data:{currentLevel:current,nextLevel:next},error:null}),
 listFactors:vi.fn().mockResolvedValue({data:{totp:[{id:'verified',status:'verified'},{id:'unverified',status:'unverified'}]},error:null}),
 challengeAndVerify:vi.fn().mockResolvedValue({error:null})},updateUser:vi.fn().mockResolvedValue({error:null})}; }
describe('MFA-aware password recovery',()=>{
 it('requires an existing verified factor without enrolling or removing MFA',async()=>{const c=client();expect(await recoveryMfa(c as any)).toEqual({required:true,factorId:'verified'});expect(c.updateUser).not.toHaveBeenCalled();});
 it('never updates with a missing or rejected code',async()=>{const c=client();await expect(updateRecoveredPassword(c as any,'private','')).rejects.toThrow('six-digit');c.mfa.challengeAndVerify.mockResolvedValue({error:{}} as any);await expect(updateRecoveredPassword(c as any,'private','123456')).rejects.toThrow('verification failed');expect(c.updateUser).not.toHaveBeenCalled();});
 it('requires confirmed AAL2 even after a nominal challenge success',async()=>{const c=client();await expect(updateRecoveredPassword(c as any,'private','123456')).rejects.toThrow('could not be confirmed');expect(c.updateUser).not.toHaveBeenCalled();});
 it('updates only after the session upgrades to AAL2',async()=>{const c=client();c.mfa.getAuthenticatorAssuranceLevel.mockResolvedValueOnce({data:{currentLevel:'aal1',nextLevel:'aal2'},error:null}).mockResolvedValueOnce({data:{currentLevel:'aal2',nextLevel:'aal2'},error:null});await updateRecoveredPassword(c as any,'private','123456');expect(c.mfa.challengeAndVerify).toHaveBeenCalledExactlyOnceWith({factorId:'verified',code:'123456'});expect(c.updateUser).toHaveBeenCalledExactlyOnceWith({password:'private'});});
 it.each([['aal1','aal1'],['aal2','aal2']])('preserves ordinary or already elevated recovery %s/%s',async(current,next)=>{const c=client(current,next);await updateRecoveredPassword(c as any,'private','');expect(c.updateUser).toHaveBeenCalledOnce();expect(c.mfa.challengeAndVerify).not.toHaveBeenCalled();});
 it('fails closed for missing factors and assurance lookup errors',async()=>{const c=client();c.mfa.listFactors.mockResolvedValue({data:{totp:[]},error:null});await expect(updateRecoveredPassword(c as any,'private','123456')).rejects.toThrow('cannot be skipped');c.mfa.getAuthenticatorAssuranceLevel.mockResolvedValue({data:null,error:{}} as any);await expect(recoveryMfa(c as any)).rejects.toThrow('Could not check');expect(c.updateUser).not.toHaveBeenCalled();});
});
