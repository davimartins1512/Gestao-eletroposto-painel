package br.com.andreao.fleetpermissioncheck;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.content.pm.PermissionInfo;
import android.os.Bundle;
import android.widget.TextView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Button;

public final class CheckActivity extends Activity {
 private TextView report;
 @Override public void onCreate(Bundle state) {
  super.onCreate(state);
  ScrollView scroll=new ScrollView(this);
  LinearLayout layout=new LinearLayout(this);
  layout.setOrientation(LinearLayout.VERTICAL);
  layout.setPadding(24,24,24,24);
  scroll.addView(layout);
  TextView heading=new TextView(this);
  heading.setTextSize(24);
  heading.setText("ANDREÃO Fleet | Classificação de permissões");
  layout.addView(heading);
  report=new TextView(this);
  report.setTextSize(20);
  report.setTextIsSelectable(true);
  layout.addView(report);
  Button close=new Button(this);
  close.setText("Fechar");
  close.setOnClickListener(v->finish());
  layout.addView(close);
  setContentView(scroll);
  report.setText("Somente metadados públicos do Android. Nenhuma permissão solicitada ou alterada.\n\n"
   +"COMMON: "+classify("android.permission.BYDAUTO_BODYWORK_COMMON")+"\n\n"
   +"GET: "+classify("android.permission.BYDAUTO_BODYWORK_GET")+"\n\n"
   +"Resultado não demonstra acesso ao SDK ou à função de bloqueio. Nenhum comando veicular executado.");
 }
 private String classify(String permission) {
  try {
   PermissionInfo info=getPackageManager().getPermissionInfo(permission,0);
   int type=info.getProtection();
   int flags=info.getProtectionFlags();
   if(flags!=0)return "Requisitos adicionais; não presumir autorização comum.";
   if(type==PermissionInfo.PROTECTION_NORMAL)return "Comum (normal).";
   if(type==PermissionInfo.PROTECTION_DANGEROUS)return "Autorização comum do usuário (runtime), em princípio.";
   return "Reservada ou não disponível pelo fluxo comum.";
  }catch(PackageManager.NameNotFoundException e){
   return "Não encontrada pela API pública.";
  }catch(RuntimeException e){
   return "Inconclusivo; consulta indisponível.";
  }
 }
}
