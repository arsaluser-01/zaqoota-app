import type { SupabaseClient } from '@supabase/supabase-js';
type Auth = Pick<SupabaseClient['auth'], 'mfa' | 'updateUser'>;
export async function recoveryMfa(auth: Auth) {
  const level=await auth.mfa.getAuthenticatorAssuranceLevel();
  if(level.error||!level.data)throw Error('Could not check authenticator requirements. Please retry.');
  if(level.data.currentLevel==='aal2'||level.data.nextLevel!=='aal2')return {required:false,factorId:null};
  const factors=await auth.mfa.listFactors();
  if(factors.error)throw Error('Could not load your authenticator. Please retry.');
  const factor=factors.data.totp.find(f=>f.status==='verified');
  if(!factor)throw Error('This account requires another verification method. Contact your platform operator; MFA cannot be skipped.');
  return {required:true,factorId:factor.id};
}
export async function updateRecoveredPassword(auth:Auth,password:string,code:string) {
  const required=await recoveryMfa(auth);
  if(required.required){
    if(!/^\d{6}$/.test(code))throw Error('Enter the current six-digit code from your existing authenticator.');
    const verified=await auth.mfa.challengeAndVerify({factorId:required.factorId!,code});
    if(verified.error)throw Error('Authenticator verification failed. Enter the current code and try again.');
    const level=await auth.mfa.getAuthenticatorAssuranceLevel();
    if(level.error||level.data?.currentLevel!=='aal2')throw Error('Authenticator verification could not be confirmed. Please retry.');
  }
  const result=await auth.updateUser({password});
  if(result.error)throw Error(result.error.message);
}
