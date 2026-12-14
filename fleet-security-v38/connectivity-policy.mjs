// Pure server-side connectivity assessment. No network, notifications or vehicle actuation.
// Only pass samples accepted by an authenticated, replay-protected device ingress.
// receivedAt is assigned by the server, never by the device.
const simStates=new Set(['ready','absent','locked','error','not_ready','unknown','unsupported']);
const routes=new Set(['cellular','wifi','other','none','unknown']);
const time=v=>Number.isSafeInteger(v)&&v>=0;
export const defaults=Object.freeze({heartbeatMs:30000,warningMs:60000,urgentMs:120000});
export function assessConnectivity({vehicle,sample,now,settings=defaults}={}){
 if(!time(now)||!vehicle?.id||!vehicle.tenantId||!time(vehicle.enrolledAt)||vehicle.enrolledAt>now)throw Error('invalid_context');
 const {heartbeatMs,warningMs,urgentMs}=settings;
 if(![heartbeatMs,warningMs,urgentMs].every(time)||heartbeatMs<15000||warningMs<heartbeatMs*2||urgentMs<=warningMs||urgentMs>900000)throw Error('invalid_thresholds');
 const trusted=sample?.authenticated===true&&sample.vehicleId===vehicle.id&&sample.tenantId===vehicle.tenantId&&time(sample.receivedAt)&&sample.receivedAt>=vehicle.enrolledAt&&sample.receivedAt<=now;
 const ageMs=now-(trusted?sample.receivedAt:vehicle.enrolledAt);
 const connection=ageMs>=urgentMs?'offline_urgent':ageMs>=warningMs?'delayed':trusted?'online':'awaiting_first_contact';
 const fresh=trusted&&connection==='online';
 const sim=fresh&&simStates.has(sample.simState)?sample.simState:'unknown';
 // Android default SIM alone is not proof of the vehicle's original SIM slot.
 const simScope=fresh&&vehicle.simMappingValidated===true&&sample.simScope==='validated_vehicle_slot'?'validated_vehicle_slot':'android_default_or_unknown';
 const transport=fresh&&routes.has(sample.transport)?sample.transport:'unknown';
 const internet=fresh&&typeof sample.internetValidated==='boolean'?sample.internetValidated:null;
 const issues=[];
 if(connection==='offline_urgent')issues.push({code:'connection_lost',severity:'urgent'});
 else if(connection==='delayed')issues.push({code:'connection_delayed',severity:'warning'});
 if(fresh&&sim==='absent')issues.push({code:simScope==='validated_vehicle_slot'?'vehicle_sim_absent_reported':'default_sim_absent_unverified',severity:'urgent'});
 if(fresh&&['locked','error','not_ready'].includes(sim))issues.push({code:'sim_unavailable',severity:'urgent'});
 if(fresh&&['unknown','unsupported'].includes(sim))issues.push({code:'sim_visibility_unverified',severity:'warning'});
 // Android validation is diagnostic; only fresh authenticated ingress proves server contact.
 // Fresh authenticated ingress proves server contact, not general Internet availability.
 const androidNetworkDiagnostic=!fresh?'unknown':transport==='none'?'no_route_reported':internet===false?'not_validated':internet===true?'validated':'unknown';
 // A previously reported SIM incident remains open during silence; absence is never inferred from silence.
 return {connection,ageMs,lastContactAt:trusted?sample.receivedAt:null,sim,simScope,transport,internet,androidNetworkDiagnostic,issues,physicalAction:null};
}
export function reconcileConnectivityIncidents({assessment,previous=[]}){
 const current=new Map(assessment.issues.map(i=>[i.code,i]));
 const open=new Map(previous.map(i=>[i.code,i]));
 const simCodes=new Set(['vehicle_sim_absent_reported','default_sim_absent_unverified','sim_unavailable','sim_visibility_unverified']);
 // Do not clear an open SIM incident just because the car disappeared or SIM state is unknown.
 for(const [code,i] of open)if(simCodes.has(code)&&(assessment.connection!=='online'||['unknown','unsupported'].includes(assessment.sim)||code==='vehicle_sim_absent_reported'&&assessment.simScope!=='validated_vehicle_slot')&&!current.has(code))current.set(code,i);
 const opened=[...current.values()].filter(i=>!open.has(i.code)||open.get(i.code).severity!==i.severity);
 const resolved=[...open.values()].filter(i=>!current.has(i.code));
 return {open:[...current.values()],opened,resolved,physicalAction:null};
}
