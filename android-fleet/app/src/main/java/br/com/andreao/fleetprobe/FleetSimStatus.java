package br.com.andreao.fleetprobe;

import android.content.Context;
import android.content.pm.PackageManager;
import android.telephony.TelephonyManager;

/** Public Android API only. Does not read ICCID/IMSI, alter SIM, or transmit data. */
public final class FleetSimStatus {
  private FleetSimStatus(){}
  public enum State { READY, ABSENT, LOCKED, ERROR, NOT_READY, UNKNOWN, UNSUPPORTED }
  public static State readDefault(Context context){
    try{
      if(!context.getPackageManager().hasSystemFeature(PackageManager.FEATURE_TELEPHONY))
        return State.UNSUPPORTED;
      TelephonyManager tm=(TelephonyManager)context.getSystemService(Context.TELEPHONY_SERVICE);
      if(tm==null)return State.UNKNOWN;
      switch(tm.getSimState()){
        case TelephonyManager.SIM_STATE_READY:return State.READY;
        case TelephonyManager.SIM_STATE_ABSENT:return State.ABSENT;
        case TelephonyManager.SIM_STATE_PIN_REQUIRED:
        case TelephonyManager.SIM_STATE_PUK_REQUIRED:
        case TelephonyManager.SIM_STATE_NETWORK_LOCKED:return State.LOCKED;
        case TelephonyManager.SIM_STATE_CARD_IO_ERROR:
        case TelephonyManager.SIM_STATE_PERM_DISABLED:
        case TelephonyManager.SIM_STATE_CARD_RESTRICTED:return State.ERROR;
        case TelephonyManager.SIM_STATE_NOT_READY:return State.NOT_READY;
        default:return State.UNKNOWN;
      }
    }catch(UnsupportedOperationException e){return State.UNSUPPORTED;}
     catch(RuntimeException e){return State.UNKNOWN;}
  }
  public static String describe(Context context){
    State state=readDefault(context);
    String label;
    switch(state){
      case READY:label="presente e pronto";break;
      case ABSENT:label="ausente segundo Android";break;
      case LOCKED:label="presente, bloqueado";break;
      case ERROR:label="erro ou restricao";break;
      case NOT_READY:label="nao pronto";break;
      case UNSUPPORTED:label="interface nao exposta";break;
      default:label="indeterminado";
    }
    return "SIM padrao Android: "+label+"\n"+
      "A correspondencia com o chip original do BYD ainda precisa ser validada. "+
      "SIM pronto nao comprova internet; ausencia nao comprova retirada fisica.";
  }
}
