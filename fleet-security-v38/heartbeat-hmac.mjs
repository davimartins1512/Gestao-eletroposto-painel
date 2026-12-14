import {createHmac,timingSafeEqual} from 'node:crypto';
// Dedicated 256-bit device key from an approved secret store; never reuse admin credentials.
// TLS and secure enrollment are separate deployment prerequisites.
export function createHmacVerifier({getKey}){
 if(typeof getKey!=='function')throw Error('missing_key_provider');
 return async ({device,raw,signature})=>{
  if(typeof raw!=='string'||typeof signature!=='string'||!/^[a-f0-9]{64}$/.test(signature))return false;
  const key=await getKey(device.id,device.revision);
  if(!Buffer.isBuffer(key)||key.length!==32)return false;
  const expected=createHmac('sha256',key).update('andreao-fleet:heartbeat:v1\n','utf8').update(raw,'utf8').digest();
  return timingSafeEqual(expected,Buffer.from(signature,'hex'));
 };
}
