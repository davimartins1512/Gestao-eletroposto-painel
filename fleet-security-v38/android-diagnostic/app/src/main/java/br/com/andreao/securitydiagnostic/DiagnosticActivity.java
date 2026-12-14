package br.com.andreao.securitydiagnostic;
import android.app.Activity;
import android.os.Bundle;
import android.os.Build;
import android.content.Context;
import android.content.pm.PackageManager;
import android.telephony.TelephonyManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.widget.*;
import java.util.Locale;

public final class DiagnosticActivity extends Activity {
 private TextView report;
 @Override public void onCreate(Bundle b){
  super.onCreate(b);
  LinearLayout root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);root.setPadding(28,24,28,24);
  TextView title=new TextView(this);title.setText("ANDREAO Fleet | Diagnostico de seguranca");title.setTextSize(24);root.addView(title);
  TextView note=new TextView(this);note.setText("Somente leitura. Nao comanda o carro, nao envia dados, nao coleta IMEI/ICCID. Realize estacionado.");root.addView(note);
  Button refresh=new Button(this);refresh.setText("ATUALIZAR RELATORIO");root.addView(refresh);
  report=new TextView(this);report.setTextSize(17);report.setTextIsSelectable(true);root.addView(report);
  refresh.setOnClickListener(v->read());
  ScrollView scroll=new ScrollView(this);scroll.addView(root);setContentView(scroll);read();
 }
 @Override protected void onResume(){super.onResume();if(report!=null)read();}
 private static String sim(int s){
  switch(s){
   case TelephonyManager.SIM_STATE_READY:return "PRONTO";
   case TelephonyManager.SIM_STATE_ABSENT:return "AUSENTE REPORTADO";
   case TelephonyManager.SIM_STATE_PIN_REQUIRED:
   case TelephonyManager.SIM_STATE_PUK_REQUIRED:
   case TelephonyManager.SIM_STATE_NETWORK_LOCKED:return "BLOQUEADO";
   case TelephonyManager.SIM_STATE_NOT_READY:return "NAO PRONTO";
   case TelephonyManager.SIM_STATE_CARD_IO_ERROR:
   case TelephonyManager.SIM_STATE_CARD_RESTRICTED:
   case TelephonyManager.SIM_STATE_PERM_DISABLED:return "ERRO/RESTRICAO";
   default:return "INDETERMINADO ("+s+")";
  }
 }
 private static String network(NetworkCapabilities c){
  if(c==null)return "indisponivel";
  return "Wi-Fi="+c.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)+
   " | celular="+c.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)+
   " | internet validada="+c.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)+
   " | medida="+!c.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED);
 }
 private void read(){
  StringBuilder r=new StringBuilder();
  r.append("Android: ").append(Build.VERSION.RELEASE).append(" | API ").append(Build.VERSION.SDK_INT).append("\n");
  r.append("Modelo Android: ").append(Build.MODEL).append("\n");
  PackageManager pm=getPackageManager();
  r.append("Recurso telefonia: ").append(pm.hasSystemFeature(PackageManager.FEATURE_TELEPHONY)).append("\n");
  r.append("Recurso Android Automotive: ").append(pm.hasSystemFeature(PackageManager.FEATURE_AUTOMOTIVE)).append("\n");
  try{
   TelephonyManager tm=(TelephonyManager)getSystemService(Context.TELEPHONY_SERVICE);
   r.append("SIM padrao: ").append(tm==null?"servico indisponivel":sim(tm.getSimState())).append("\n");
   if(tm!=null){
    try{
     int count=tm.getPhoneCount();r.append("Modems logicos reportados: ").append(count).append("\n");
     for(int i=0;i<Math.min(count,4);i++)r.append("Slot ").append(i).append(": ").append(sim(tm.getSimState(i))).append("\n");
    }catch(RuntimeException e){r.append("Slots: leitura indisponivel\n");}
   }
  }catch(RuntimeException e){r.append("SIM: leitura indisponivel\n");}
  try{
   ConnectivityManager cm=(ConnectivityManager)getSystemService(Context.CONNECTIVITY_SERVICE);
   if(cm!=null){
    Network active=cm.getActiveNetwork();
    r.append("\nRede ativa: ").append(active==null?"nenhuma":network(cm.getNetworkCapabilities(active))).append("\n");
    Network[] all=cm.getAllNetworks();
    for(int i=0;i<Math.min(all.length,12);i++)r.append("Rede ").append(i+1).append(": ").append(network(cm.getNetworkCapabilities(all[i]))).append("\n");
   }
  }catch(RuntimeException e){r.append("Rede: leitura indisponivel\n");}
  r.append("\nEstado SIM nao prova retirada fisica. Rede validada e indicador do Android, nao teste de servidor. Nenhum controle de marcha/tracao foi testado.");
  report.setText(r.toString());
 }
}
