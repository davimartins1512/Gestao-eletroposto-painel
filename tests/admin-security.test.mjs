import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=name=>fs.readFileSync(new URL('../'+name,import.meta.url),'utf8');
const context=vm.createContext({TextEncoder});
vm.runInContext(read('admin-security.js'),context);
const security=context.AndreaoSecurity;
const current='old-password', next='long-new-password';
function fixture({badPassword=false,badFactor=false,withFactor=false,wrongUser=false,updateFails=false,revokeFails=false}={}){
  const calls=[];
  const user={id:'admin-test',email:'test@example.invalid'};
  const factor={id:'totp-test',status:'verified',factor_type:'totp'};
  const auth={getUser:async()=>({data:{user}})};
  const createIsolatedClient=()=>({auth:{
    signInWithPassword:async(args)=>{calls.push(['signin',args.email]);return badPassword?{error:{message:'invalid'}}:{data:{session:{},user:wrongUser?{id:'other'}:user}}},
    mfa:{
      listFactors:async()=>({data:{all:withFactor?[factor]:[]}}),
      challengeAndVerify:async(args)=>{calls.push(['mfa',args.factorId]);return badFactor?{error:{message:'bad code'}}:{data:{}}},
      getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:'aal2'}})
    },
    updateUser:async(args)=>{calls.push(['update',args.password===next,args.current_password===current]);return updateFails?{error:{message:'test'}}:{data:{user}}},
    signOut:async(args)=>{calls.push(['logout',args.scope]);return revokeFails&&args.scope==='global'?{error:{message:'test'}}:{}}
  }});
  return {calls,opts:{auth,createIsolatedClient,currentPassword:current,newPassword:next,confirmPassword:next,factorId:'totp-test',code:'123456'}};
}
test('rejects weak, reused or mismatched passwords before network calls',async()=>{
  for(const patch of [{newPassword:'a',confirmPassword:'a'},{newPassword:current,confirmPassword:current},{confirmPassword:'mismatch'}]){
    const {calls,opts}=fixture();
    await assert.rejects(security.changePassword({...opts,...patch}));assert.equal(calls.length,0);
  }
});
test('wrong current password cannot update account',async()=>{
  const {calls,opts}=fixture({badPassword:true});
  await assert.rejects(security.changePassword(opts),/identidade/);
  assert.deepEqual(calls.map(c=>c[0]),['signin']);
});
test('rejects mismatched identity',async()=>{
  const {calls,opts}=fixture({wrongUser:true});
  await assert.rejects(security.changePassword(opts),/identidade/);
  assert.deepEqual(calls.map(c=>c[0]),['signin','logout']);
});
test('fresh proof of current password and enrolled TOTP precede update and global session revocation',async()=>{
  const {calls,opts}=fixture({withFactor:true});
  const result=await security.changePassword(opts);
  assert.equal(result.changed,true);assert.equal(result.revoked,true);
  assert.deepEqual(calls,[['signin','test@example.invalid'],['mfa','totp-test'],['update',true,true],['logout','global']]);
});
test('wrong or absent enrolled MFA code never changes password',async()=>{
  for(const patch of [{code:''},{code:'123456'}]){
    const {calls,opts}=fixture({withFactor:true,badFactor:true});
    await assert.rejects(security.changePassword({...opts,...patch}),/autenticador/);
    assert.equal(calls.some(c=>c[0]==='update'),false);assert.equal(calls.at(-1)[1],'local');
  }
});
test('update rejection preserves original session; revocation failure is not reported as success',async()=>{
  let f=fixture({updateFails:true});
  await assert.rejects(security.changePassword(f.opts),/trocar/);
  assert.equal(f.calls.at(-1)[1],'local');
  f=fixture({revokeFails:true});
  const outcome=await security.changePassword(f.opts);
  assert.equal(outcome.changed,true);assert.equal(outcome.revoked,false);
});
test('panel integration includes the security form and nonpersistent client',()=>{
  const html=read('painel.html');
  assert.match(html,/id="securityBtn"/);
  assert.match(html,/id="securityCurrent" autocomplete="current-password"/);
  assert.match(html,/persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:/);
  assert.match(read('sw.js'),/\.\/admin-security\.js/);
});
test('business ownership comes from authenticated backend context, not the operator ID',()=>{
 const html=read('painel.html');
 assert.match(html,/context.actor_id!==session.user.id/);
 assert.match(html,/currentOperationalOwner=context.owner_id/);
 assert.doesNotMatch(html,/user_id:currentUser\.id/);
 assert.match(html,/user_id:currentOperationalOwner/);
});
