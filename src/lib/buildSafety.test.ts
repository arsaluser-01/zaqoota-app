import{describe,it,expect}from'vitest';
import{validateBuildEnvironment,validateBrowserOutput,protectedBranches}from'../../scripts/build-safety.mjs';
const stage={VERCEL_ENV:'preview',VITE_SUPABASE_URL:'https://xhmjsqpegnmexqasjuvr.supabase.co',VITE_SUPABASE_ANON_KEY:'sb_publishable_fixture'};
describe('publication isolation',()=>{
 it('permits staging public values and ordinary CI with no credentials',()=>{expect(()=>validateBuildEnvironment(stage)).not.toThrow();expect(()=>validateBuildEnvironment({})).not.toThrow();});
 it.each([{...stage,VITE_SUPABASE_URL:'https://abgyyzuhsupcsvroxpfs.supabase.co'},{...stage,VITE_SUPABASE_ANON_KEY:'sb_secret_fixture'},{...stage,VITE_DATABASE_PASSWORD:'private'},{CF_PAGES:'1',CF_PAGES_BRANCH:'main'}])('blocks unsafe host preview configuration',env=>{expect(()=>validateBuildEnvironment(env)).toThrow();});
 it.each(protectedBranches)('blocks production builds from review branch %s',branch=>{expect(()=>validateBuildEnvironment({VERCEL_ENV:'production',VERCEL_GIT_COMMIT_REF:branch})).toThrow();});
 it('checks emitted output, including hardcoded privileged tokens',()=>{expect(()=>validateBrowserOutput(['abgyyzuhsupcsvroxpfs'],stage)).toThrow();const token='eyJhbGciOiJIUzI1NiJ9.'+Buffer.from(JSON.stringify({role:'service_role'})).toString('base64url')+'.signature';expect(()=>validateBrowserOutput([token],{})).toThrow();});
});
