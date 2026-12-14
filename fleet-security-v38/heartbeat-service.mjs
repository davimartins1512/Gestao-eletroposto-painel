// Experimental authenticated heartbeat ingress, with an in-memory repository for tests.
// No HTTP listener, location collection, physical commands, or production credentials.
import {assessConnectivity, reconcileConnectivityIncidents} from './connectivity-policy.mjs';

const idOk=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(v);
const int=v=>Number.isSafeInteger(v)&&v>=0;
const sims=new Set(['ready','absent','locked','error','not_ready','unknown','unsupported']);
const routes=new Set(['cellular','wifi','other','none','unknown']);
const keys=['v','deviceId','nonce','sentAt','simState','transport','internetValidated'];
export function parseHeartbeat(raw){
 if(typeof raw!=='string'||raw.length>1024||!/^[\x20-\x7e]+$/.test(raw))throw Error('invalid_body');
 let p;try{p=JSON.parse(raw)}catch{throw Error('invalid_body')}
 if(!p||Array.isArray(p)||Object.keys(p).length!==keys.length||keys.some(k=>!Object.hasOwn(p,k))||
 p.v!==1||!idOk(p.deviceId)||typeof p.nonce!=='string'||!/^[a-f0-9]{32}$/.test(p.nonce)||!int(p.sentAt)||
 !sims.has(p.simState)||!routes.has(p.transport)||!(p.internetValidated===null||typeof p.internetValidated==='boolean'))throw Error('invalid_body');
 return p;
}
export function createHeartbeatService({repository,verifySignature,clock=Date.now}){
 if(!repository||typeof verifySignature!=='function')throw Error('invalid_dependencies');
 const fail=code=>({accepted:false,code});
 return {
  async ingest({raw,signature}={}){
   let p;try{p=parseHeartbeat(raw)}catch{return fail('invalid_body')}
   const now=clock();
   if(!int(now)||Math.abs(now-p.sentAt)>90000)return fail('expired');
   if(typeof signature!=='string'||!/^[a-f0-9]{64}$/.test(signature))return fail('unauthorized');
   const d=await repository.getDevice(p.deviceId);
   if(!d||d.revoked===true||d.enabled!==true||!int(d.revision)||!idOk(d.vehicleId)||!idOk(d.tenantId))return fail('unauthorized');
   if(await verifySignature({device:d,raw,signature})!==true)return fail('unauthorized');
   // Atomic commit must check device revision, replay nonce, time ordering and capacity.
   // Never trust tenant, vehicle, server timestamp, SIM mapping or auth flags from the APK.
   const sample={vehicleId:d.vehicleId,tenantId:d.tenantId,authenticated:true,receivedAt:now,
     simState:p.simState,simScope:d.simMappingValidated===true?'validated_vehicle_slot':'android_default_or_unknown',
     transport:p.transport,internetValidated:p.internetValidated};
   const accepted=await repository.acceptHeartbeat({deviceId:p.deviceId,revision:d.revision,nonce:p.nonce,sentAt:p.sentAt,sample,now});
   return accepted?{accepted:true,serverTime:now,nextHeartbeatMs:30000}:fail('rejected_or_replayed');
  },
  async inspect({tenantId,vehicleId,actor}={}){
   if(!idOk(tenantId)||!idOk(vehicleId)||!idOk(actor?.id)||actor?.tenantId!==tenantId||!Array.isArray(actor.vehicleIds)||!actor.vehicleIds.includes(vehicleId)||!Array.isArray(actor.permissions)||!actor.permissions.includes('fleet.security.read'))return fail('unauthorized');
   const v=await repository.getVehicle(tenantId,vehicleId);
   if(!v)return fail('not_found');
   return {accepted:true,assessment:assessConnectivity({vehicle:v,sample:await repository.getSample(tenantId,vehicleId),now:clock()})};
  },
  // Internal worker only. No public route. Production requires a persistent outbox.
  async scan(){
   const now=clock();let changed=0;
   for(const v of await repository.listVehicles()){
    const result=await repository.reconcile(v,now,(sample,previous)=>{
     const assessment=assessConnectivity({vehicle:v,sample,now});
     return reconcileConnectivityIncidents({assessment,previous});
    });
    changed+=result.opened.length+result.resolved.length;
   }
   return {changed};
  }
 };
}
export function createMemoryRepository({devices=[],vehicles=[]}={}){
 const deviceMap=new Map(devices.map(d=>[d.id,{...d}]));
 const key=(t,v)=>JSON.stringify([t,v]);
 const vehicleMap=new Map(vehicles.map(v=>[key(v.tenantId,v.id),{...v}]));
 const samples=new Map(),nonces=new Map(),lastSent=new Map(),incidents=new Map(),outbox=[];
 const activeKeys=new Set();
 for(const d of deviceMap.values())if(d.enabled===true&&d.revoked!==true){
  const k=key(d.tenantId,d.vehicleId);
  if(activeKeys.has(k)||!vehicleMap.has(k))throw Error('invalid_device_assignment');
  activeKeys.add(k);
 }
 function persistIncidents(v,now,result){
  const k=key(v.tenantId,v.id);
  incidents.set(k,result.open);
  for(const [type,items] of [['opened',result.opened],['resolved',result.resolved]])for(const i of items)outbox.push({tenantId:v.tenantId,vehicleId:v.id,type,code:i.code,severity:i.severity,at:now});
  return result;
 }
 return {
  async getDevice(id){const d=deviceMap.get(id);return d?{...d}:null},
  async getVehicle(t,v){return vehicleMap.get(key(t,v))||null},
  async listVehicles(){return [...vehicleMap.values()]},
  async getSample(t,v){return samples.get(key(t,v))||null},
  async acceptHeartbeat({deviceId,revision,nonce,sentAt,sample,now}){
   const d=deviceMap.get(deviceId),k=key(sample.tenantId,sample.vehicleId);
   if(!d||d.revoked===true||d.enabled!==true||d.revision!==revision||d.tenantId!==sample.tenantId||d.vehicleId!==sample.vehicleId||!vehicleMap.has(k))return false;
   const prev=lastSent.get(deviceId);
   if(prev!==undefined&&sentAt<=prev)return false;
   const previousSample=samples.get(k);
   if(previousSample&&sample.receivedAt<previousSample.receivedAt)return false;
   let seen=nonces.get(deviceId);if(!seen){seen=new Map();nonces.set(deviceId,seen)}
   for(const [n,at] of seen)if(at<sample.receivedAt-180000)seen.delete(n);
   if(seen.has(nonce)||seen.size>=64)return false;
   const v=vehicleMap.get(k);
   const result=reconcileConnectivityIncidents({assessment:assessConnectivity({vehicle:v,sample,now}),previous:incidents.get(k)||[]});
   seen.set(nonce,sample.receivedAt);lastSent.set(deviceId,sentAt);samples.set(k,{...sample});
   persistIncidents(v,now,result);return true;
  },
  async reconcile(v,now,evaluate){
   const k=key(v.tenantId,v.id),result=evaluate(samples.get(k)||null,incidents.get(k)||[]);
   return persistIncidents(v,now,result);
  },
  // Simulation helpers only.
  revoke(id){const d=deviceMap.get(id);if(d){d.revoked=true;d.revision++;samples.delete(key(d.tenantId,d.vehicleId))}},
  events(){return outbox.map(e=>({...e}))}
 };
}
