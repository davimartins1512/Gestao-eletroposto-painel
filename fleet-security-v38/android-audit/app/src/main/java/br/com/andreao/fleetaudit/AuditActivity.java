package br.com.andreao.fleetaudit;
import android.app.Activity;
import android.app.KeyguardManager;
import android.app.admin.DevicePolicyManager;
import android.content.*;
import android.content.pm.PackageManager;
import android.net.*;
import android.os.*;
import android.telephony.TelephonyManager;
import android.widget.*;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public final class AuditActivity extends Activity {
 private static final int SAVE=41;
 private TextView view;
 private String report="",pending="";
 @Override public void onCreate(Bundle state){
  super.onCreate(state);
  LinearLayout root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);root.setPadding(24,20,24,20);
  TextView title=new TextView(this);title.setText("ANDREAO | Auditoria BYD v1");title.setTextSize(24);root.addView(title);
  TextView note=new TextView(this);note.setText("Diagnostico local, somente leitura. Use estacionado. Nenhum comando veicular ou envio de dados.");root.addView(note);
  LinearLayout actions=new LinearLayout(this);
  Button refresh=new Button(this);refresh.setText("ANALISAR");actions.addView(refresh,new LinearLayout.LayoutParams(0,-2,1));
  Button save=new Button(this);save.setText("SALVAR TXT");actions.addView(save,new LinearLayout.LayoutParams(0,-2,1));
  Button copy=new Button(this);copy.setText("COPIAR");actions.addView(copy,new LinearLayout.LayoutParams(0,-2,1));
  root.addView(actions);view=new TextView(this);view.setTextSize(16);view.setTextIsSelectable(true);
  ScrollView scroll=new ScrollView(this);scroll.addView(view);root.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));setContentView(root);
  refresh.setOnClickListener(v->analyze());save.setOnClickListener(v->save());copy.setOnClickListener(v->{ClipboardManager cm=(ClipboardManager)getSystemService(CLIPBOARD_SERVICE);if(cm!=null){cm.setPrimaryClip(ClipData.newPlainText("Auditoria BYD",report));toast("Relatorio copiado");}});
  if(state!=null)pending=state.getString("pending","");analyze();
 }
 @Override protected void onSaveInstanceState(Bundle out){out.putString("pending",pending);super.onSaveInstanceState(out);}
 private void toast(String s){Toast.makeText(this,s,Toast.LENGTH_LONG).show();}
 private void save(){
  pending=report;
  Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);i.addCategory(Intent.CATEGORY_OPENABLE);i.setType("text/plain");i.putExtra(Intent.EXTRA_TITLE,"ANDREAO_Auditoria_BYD_v1_"+new SimpleDateFormat("yyyyMMdd_HHmmss",Locale.US).format(new Date())+".txt");
  try{startActivityForResult(i,SAVE);}catch(ActivityNotFoundException|SecurityException e){pending="";toast("Seletor de arquivos indisponivel. Use COPIAR ou fotografe o relatorio.");}
 }
 @Override protected void onActivityResult(int request,int result,Intent data){
  super.onActivityResult(request,result,data);
  if(request!=SAVE)return;
  String snapshot=pending;pending="";
  if(result!=RESULT_OK||data==null||data.getData()==null||snapshot.isEmpty())return;
  try(OutputStream out=getContentResolver().openOutputStream(data.getData(),"w")){if(out==null)throw new java.io.IOException();out.write(snapshot.getBytes(StandardCharsets.UTF_8));toast("Relatorio salvo");}catch(Exception e){toast("Nao foi possivel salvar. Use COPIAR ou foto.");}
 }
 private static void line(StringBuilder b,String name,Object value){b.append(name).append(": ").append(value==null?"indisponivel":value).append('\n');}
 private static void section(StringBuilder b,String name){b.append("\n=== ").append(name).append(" ===\n");}
 private static String sim(int s){switch(s){case TelephonyManager.SIM_STATE_READY:return "PRONTO";case TelephonyManager.SIM_STATE_ABSENT:return "AUSENTE REPORTADO";case TelephonyManager.SIM_STATE_PIN_REQUIRED:case TelephonyManager.SIM_STATE_PUK_REQUIRED:case TelephonyManager.SIM_STATE_NETWORK_LOCKED:return "BLOQUEADO";case TelephonyManager.SIM_STATE_NOT_READY:return "NAO PRONTO";default:return "OUTRO/INDETERMINADO ("+s+")";}}
 private static String net(NetworkCapabilities c){if(c==null)return "indisponivel";return "wifi="+c.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)+" celular="+c.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)+" validada="+c.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)+" medida="+!c.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED);}
 private void analyze(){
  StringBuilder b=new StringBuilder("ANDREAO Fleet | Auditoria BYD v1\nRelatorio local; sem VIN, IMEI, ICCID, contas, chaves, localizacao ou credenciais.\n");
  section(b,"PLATAFORMA");line(b,"Android",Build.VERSION.RELEASE);line(b,"API",Build.VERSION.SDK_INT);line(b,"Fabricante",Build.MANUFACTURER);line(b,"Modelo",Build.MODEL);line(b,"Patch Android informado",Build.VERSION.SECURITY_PATCH);
  PackageManager pm=getPackageManager();
  section(b,"RECURSOS PUBLICOS");line(b,"Android Automotive",pm.hasSystemFeature(PackageManager.FEATURE_AUTOMOTIVE));line(b,"Telefonia",pm.hasSystemFeature(PackageManager.FEATURE_TELEPHONY));line(b,"GPS",pm.hasSystemFeature(PackageManager.FEATURE_LOCATION_GPS));line(b,"Wi-Fi",pm.hasSystemFeature(PackageManager.FEATURE_WIFI));line(b,"Bluetooth LE",pm.hasSystemFeature(PackageManager.FEATURE_BLUETOOTH_LE));line(b,"NFC",pm.hasSystemFeature(PackageManager.FEATURE_NFC));line(b,"USB host",pm.hasSystemFeature(PackageManager.FEATURE_USB_HOST));line(b,"Camera",pm.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY));line(b,"Microfone",pm.hasSystemFeature(PackageManager.FEATURE_MICROPHONE));
  section(b,"PROTECAO ANDROID (NAO DO IMOBILIZADOR)");
  try{KeyguardManager k=(KeyguardManager)getSystemService(KEYGUARD_SERVICE);line(b,"Bloqueio de tela seguro",k==null?null:k.isDeviceSecure());}catch(RuntimeException e){line(b,"Bloqueio de tela","indisponivel");}
  try{DevicePolicyManager d=(DevicePolicyManager)getSystemService(DEVICE_POLICY_SERVICE);line(b,"Criptografia armazenamento (codigo Android)",d==null?null:d.getStorageEncryptionStatus());}catch(RuntimeException e){line(b,"Criptografia","indisponivel");}
  line(b,"Permissao propria ACCESS_NETWORK_STATE",checkSelfPermission(android.Manifest.permission.ACCESS_NETWORK_STATE)==PackageManager.PERMISSION_GRANTED);
  line(b,"Permissao propria INTERNET",checkSelfPermission(android.Manifest.permission.INTERNET)==PackageManager.PERMISSION_GRANTED);
  section(b,"ENERGIA E ARMAZENAMENTO");
  try{PowerManager p=(PowerManager)getSystemService(POWER_SERVICE);line(b,"Economia de energia Android",p==null?null:p.isPowerSaveMode());line(b,"Modo ocioso Android",p==null?null:p.isDeviceIdleMode());line(b,"Este APK isento de otimizacao",p==null?null:p.isIgnoringBatteryOptimizations(getPackageName()));}catch(RuntimeException e){line(b,"Energia","indisponivel");}
  try{StatFs s=new StatFs(getFilesDir().getAbsolutePath());line(b,"Armazenamento interno livre MiB",s.getAvailableBytes()/1048576L);}catch(RuntimeException e){line(b,"Armazenamento","indisponivel");}
  section(b,"SIM E CONECTIVIDADE");
  try{TelephonyManager t=(TelephonyManager)getSystemService(TELEPHONY_SERVICE);if(t!=null){line(b,"SIM padrao",sim(t.getSimState()));int n=t.getPhoneCount();line(b,"Modems logicos",n);for(int j=0;j<Math.min(n,4);j++)line(b,"Slot "+j,sim(t.getSimState(j)));}else line(b,"SIM","indisponivel");}catch(RuntimeException e){line(b,"SIM","leitura indisponivel");}
  try{ConnectivityManager c=(ConnectivityManager)getSystemService(CONNECTIVITY_SERVICE);if(c!=null){Network a=c.getActiveNetwork();line(b,"Rede ativa",a==null?"nenhuma":net(c.getNetworkCapabilities(a)));Network[] ns=c.getAllNetworks();for(int j=0;j<Math.min(ns.length,12);j++)line(b,"Rede "+(j+1),net(c.getNetworkCapabilities(ns[j])));}}catch(RuntimeException e){line(b,"Rede","indisponivel");}
  section(b,"LIMITES DA ANALISE");b.append("Recursos declarados nao provam acesso ao hardware OEM. Bloqueio de tela nao e imobilizacao. Estado SIM nao prova retirada fisica. Rede validada nao e teste de servidor.\n");
  b.append("Interface autorizada de imobilizacao: NAO VERIFICADA.\nNenhum acesso a CAN, firmware, chaves, interfaces privadas, marcha, freios ou tracao. Nenhuma permissao privilegiada solicitada.\n");
  report=b.toString();view.setText(report);
 }
}
