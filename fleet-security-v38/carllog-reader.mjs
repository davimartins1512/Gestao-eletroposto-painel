// Server-only read-only adapter for documented Carllog public API.
// No commands, no OEM credentials, no auto enrollment, no SIM inference.
const BASE='https://carllog.com/api/public/v1';
const vinOk=v=>typeof v==='string'&&/^[A-HJ-NPR-Z0-9]{17}$/.test(v);
const bounded=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max?v:null;
const bool=v=>typeof v==='boolean'?v:null;
const timestamp=(v,now)=>{if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(v))return null;const n=Date.parse(v);return Number.isSafeInteger(n)&&n>=0&&n<=now?n:null;};
export function createCarllogReader({fetchImpl=globalThis.fetch,clock=Date.now,timeoutSignal=()=>AbortSignal.timeout(10000)}={}){
 if(typeof fetchImpl!=='function')throw Error('missing_fetch');
 async function get(path,token){
  if(typeof token!=='string'||!token.length||token.length>4096||/\s/.test(token))return {status:'not_configured'};
  let r;
  try{r=await fetchImpl(BASE+path,{method:'GET',headers:{Authorization:'Bearer '+token,Accept:'application/json'},redirect:'error',cache:'no-store',signal:timeoutSignal()});}catch{return {status:'provider_unreachable'};}
  const errors={401:'authorization_invalid',402:'subscription_inactive',403:'scope_denied',404:'vehicle_unavailable',429:'rate_limited',503:'provider_unavailable'};
  if(r.status!==200){let retryAfterSeconds=null;if(r.status===429){const h=r.headers?.get('Retry-After');if(typeof h==='string'&&/^\d+$/.test(h))retryAfterSeconds=Math.min(Number(h),86400);}return {status:errors[r.status]||'provider_error',retryAfterSeconds};}
  try{const body=await r.json();if(!body||typeof body!=='object'||Array.isArray(body))return {status:'invalid_response'};return {status:'ok',body,receivedAt:clock()};}catch{return {status:'invalid_response'};}
 }
 async function readVehicle({binding,token,includeLocation=false}={}){
  // Binding must come from trusted server enrollment, never client request.
  if(binding?.consentActive!==true||binding?.provider!=='carllog'||!binding.tenantId||!binding.vehicleId||!vinOk(binding.vin))return {status:'not_enrolled'};
  const vin=binding.vin,path='/vehicles/'+vin;
  const s=await get(path+'/state',token);
  if(s.status!=='ok')return s;
  if(s.body.vin!==vin)return {status:'vehicle_mismatch'};
  const b=s.body;
  const state={capturedAt:timestamp(b.captured_at,s.receivedAt),soc:bounded(b.soc_percent,0,100),rangeKm:bounded(b.range_km,0,10000),odometerKm:bounded(b.odometer_km,0,10000000),charging:bool(b.charging),powerState:['on','off'].includes(b.power_state)?b.power_state:'unknown',doorsReportedLocked:bool(b.locked)};
  let location={status:'not_requested'};
  if(includeLocation===true&&binding.locationAllowed===true){
   const l=await get(path+'/location',token);
   if(l.status!=='ok')location=l;
   else if(l.body.vin!==vin)location={status:'vehicle_mismatch'};
   else{const lat=bounded(l.body.latitude,-90,90),lon=bounded(l.body.longitude,-180,180),capturedAt=timestamp(l.body.captured_at,l.receivedAt);location=lat===null||lon===null||capturedAt===null?{status:'no_observation'}:{status:'ok',latitude:lat,longitude:lon,capturedAt,providerReceivedAt:l.receivedAt};}
  }
  return {status:'ok',source:'carllog',tenantId:binding.tenantId,vehicleId:binding.vehicleId,providerReceivedAt:s.receivedAt,state,location};
 }
 return {readVehicle};
}
export function assessOemObservation({binding,observation,now=Date.now(),freshMs=600000}={}){
 const base={source:'carllog',stateFreshness:'unknown',locationFreshness:'unknown',vehicleOnline:null,simState:'unknown',immobilization:'unavailable'};
 if(binding?.consentActive!==true)return {...base,status:'not_enrolled'};
 if(!Number.isSafeInteger(now)||!Number.isSafeInteger(freshMs)||freshMs<300000||freshMs>3600000)throw Error('invalid_clock');
 if(observation?.status!=='ok')return {...base,status:observation?.status||'not_observed'};
 if(observation.source!=='carllog'||observation.tenantId!==binding.tenantId||observation.vehicleId!==binding.vehicleId)return {...base,status:'vehicle_mismatch'};
 const age=t=>Number.isSafeInteger(t)&&t>=0&&t<=now?now-t:null;
 const classify=t=>{const a=age(t);return a===null?'unknown':a<=freshMs?'recent_observation':'stale_observation';};
 return {...base,status:'provider_read_ok',stateFreshness:classify(observation.state?.capturedAt),locationFreshness:observation.location?.status==='ok'&&binding.locationAllowed===true?classify(observation.location.capturedAt):'unknown',stateAgeMs:age(observation.state?.capturedAt),providerResponseAgeMs:age(observation.providerReceivedAt)};
}
