import test from 'node:test';
import assert from 'node:assert/strict';
import {assessSecurityRequest,securityDisplay} from './security-policy.mjs';
const now=1700000000000;
const fixture=()=>({now,actor:{id:'manager',tenantId:'a',vehicleIds:['car'],permissions:['fleet.security.manage'],verifiedAt:now-1000},vehicle:{id:'car',tenantId:'a',online:true,adapter:{approved:true,supportsStationaryStartInhibit:true,supportsRecovery:true,localSafetyInterlock:true}},request:{id:'request',tenantId:'a',vehicleId:'car',action:'inhibit_next_start',reason:'authorized security test',createdAt:now-1000,expiresAt:now+1000},telemetry:{vehicleId:'car',tenantId:'a',authenticated:true,source:'approved_vehicle_adapter',observedAt:now-100,speedKmh:0,gear:'P',parkingBrake:true,ready:false,occupancySafe:true,emergency:false}});
test('eligible is not a physical command',()=>{const r=assessSecurityRequest(fixture());assert.equal(r.status,'eligible_for_adapter_validation');assert.equal(r.dispatch,false);});
for(const [name,change,reason] of [
 ['cross tenant',f=>f.actor.tenantId='b','unauthorized_vehicle'],
 ['unassigned vehicle',f=>f.actor.vehicleIds=[],'unauthorized_vehicle'],
 ['permission',f=>f.actor.permissions=[],'missing_permission'],
 ['stale MFA',f=>f.actor.verifiedAt=now-120001,'recent_mfa_required'],
 ['invalid action',f=>f.request.action='stop_motor','invalid_request'],
 ['expired',f=>f.request.expiresAt=now,'expired_or_invalid_request'],
 ['unapproved adapter',f=>f.vehicle.adapter.approved=false,'adapter_not_validated'],
 ['no recovery',f=>f.vehicle.adapter.supportsRecovery=false,'adapter_not_validated'],
 ['no local interlock',f=>f.vehicle.adapter.localSafetyInterlock=false,'adapter_not_validated'],
 ['offline',f=>f.vehicle.online=false,'offline'],
 ['stale telemetry',f=>f.telemetry.observedAt=now-5001,'unverified_or_stale_state'],
 ['untrusted telemetry',f=>f.telemetry.authenticated=false,'unverified_or_stale_state'],
 ['moving',f=>f.telemetry.speedKmh=1,'not_safely_parked'],
 ['unknown speed',f=>f.telemetry.speedKmh=null,'not_safely_parked'],
 ['drive gear',f=>f.telemetry.gear='D','not_safely_parked'],
 ['READY',f=>f.telemetry.ready=true,'not_safely_parked'],
 ['unknown brake',f=>delete f.telemetry.parkingBrake,'not_safely_parked'],
 ['unknown emergency',f=>delete f.telemetry.emergency,'emergency_or_occupancy_unknown'],
 ['emergency',f=>f.telemetry.emergency=true,'emergency_or_occupancy_unknown'],
 ['occupancy unknown',f=>delete f.telemetry.occupancySafe,'emergency_or_occupancy_unknown']
])test(name,()=>{const f=fixture();change(f);const r=assessSecurityRequest(f);assert.equal(r.reason,reason);assert.equal(r.dispatch,false);});
test('restore also requires local validation',()=>{const f=fixture();f.request.action='restore_start';assert.equal(assessSecurityRequest(f).status,'eligible_for_adapter_validation');});
test('display only verified fresh physical state',()=>{const {vehicle}=fixture();const ack={vehicleId:'car',tenantId:'a',authenticated:true,source:'approved_vehicle_adapter',observedAt:now,physicalState:'start_inhibited'};assert.equal(securityDisplay({vehicle,now,ack}),'confirmed_inhibited');assert.equal(securityDisplay({vehicle,now,ack:{...ack,physicalState:'accepted'}}),'unknown');assert.equal(securityDisplay({vehicle,now,ack:{...ack,tenantId:'b'}}),'unknown');assert.equal(securityDisplay({vehicle,now:now+5001,ack}),'unknown');assert.equal(securityDisplay({vehicle:{...vehicle,online:false},now,ack}),'unknown');});
