// Pure, non-actuating fleet security policy. No network, vehicle commands or credentials.
// An eligible result is NOT permission to execute: the approved vehicle adapter must
// independently verify safety locally and acknowledge the physical state.
export function assessSecurityRequest({actor,vehicle,request,telemetry,now}={}){
 const deny=reason=>({status:'denied',reason,dispatch:false});
 const wait=reason=>({status:'awaiting_safe_state',reason,dispatch:false});
 if(!Number.isSafeInteger(now)||now<=0)return deny('invalid_clock');
 if(!actor?.id||!actor.tenantId||!vehicle?.id||!vehicle.tenantId||actor.tenantId!==vehicle.tenantId||!Array.isArray(actor.vehicleIds)||!actor.vehicleIds.includes(vehicle.id))return deny('unauthorized_vehicle');
 if(!Array.isArray(actor.permissions)||!actor.permissions.includes('fleet.security.manage'))return deny('missing_permission');
 if(!Number.isSafeInteger(actor.verifiedAt)||actor.verifiedAt>now||now-actor.verifiedAt>120000)return deny('recent_mfa_required');
 if(!request?.id||request.vehicleId!==vehicle.id||request.tenantId!==vehicle.tenantId||!['inhibit_next_start','restore_start'].includes(request.action)||typeof request.reason!=='string'||request.reason.trim().length<8||request.reason.length>500)return deny('invalid_request');
 if(!Number.isSafeInteger(request.createdAt)||!Number.isSafeInteger(request.expiresAt)||request.createdAt>now||request.expiresAt<=now||request.expiresAt-request.createdAt>120000)return deny('expired_or_invalid_request');
 if(vehicle.adapter?.approved!==true||vehicle.adapter?.supportsStationaryStartInhibit!==true||vehicle.adapter?.supportsRecovery!==true||vehicle.adapter?.localSafetyInterlock!==true)return deny('adapter_not_validated');
 if(vehicle.online!==true)return wait('offline');
 if(!telemetry||telemetry.vehicleId!==vehicle.id||telemetry.tenantId!==vehicle.tenantId||telemetry.authenticated!==true||telemetry.source!=='approved_vehicle_adapter'||!Number.isSafeInteger(telemetry.observedAt)||telemetry.observedAt>now||now-telemetry.observedAt>5000)return wait('unverified_or_stale_state');
 if(telemetry.speedKmh!==0||telemetry.gear!=='P'||telemetry.parkingBrake!==true||telemetry.ready!==false)return wait('not_safely_parked');
 if(telemetry.emergency!==false||telemetry.occupancySafe!==true)return wait('emergency_or_occupancy_unknown');
 return {status:'eligible_for_adapter_validation',reason:'local_interlock_and_physical_ack_required',dispatch:false};
}

// Presentation must never infer physical immobilization from request acceptance.
export function securityDisplay({ack,vehicle,now}={}){
 if(!Number.isSafeInteger(now)||!vehicle?.id||!vehicle.tenantId||vehicle.online!==true||vehicle.adapter?.approved!==true||!ack||ack.authenticated!==true||ack.vehicleId!==vehicle.id||ack.tenantId!==vehicle.tenantId||ack.source!=='approved_vehicle_adapter'||!Number.isSafeInteger(ack.observedAt)||ack.observedAt>now||now-ack.observedAt>5000)return 'unknown';
 return ack.physicalState==='start_inhibited'?'confirmed_inhibited':ack.physicalState==='start_available'?'confirmed_available':'unknown';
}
