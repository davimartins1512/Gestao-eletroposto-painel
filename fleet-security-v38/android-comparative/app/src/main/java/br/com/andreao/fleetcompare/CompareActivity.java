package br.com.andreao.fleetcompare;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.os.Build;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.lang.reflect.InvocationTargetException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.Locale;

public final class CompareActivity extends Activity {
  private static final String COMMON="android.permission.BYDAUTO_BODYWORK_COMMON";
  private static final String GET="android.permission.BYDAUTO_BODYWORK_GET";
  private static final String[] LABELS={"A - Proteção desativada (opcional, se já estiver assim)","B - Proteção ativa, aguardando autorização","C - Autorização nativa concluída"};
  private static final String[] KEYS={"A","B","C"};
  private final ExecutorService worker=Executors.newSingleThreadExecutor();
  private SharedPreferences prefs;
  private TextView report;
  private Button[] capture=new Button[3];
  private Button export;
  private boolean busy=false;
  private String pendingExport="";

  @Override public void onCreate(Bundle state){
    super.onCreate(state);
    prefs=getSharedPreferences("observations",MODE_PRIVATE);
    if(state!=null) pendingExport=state.getString("pendingExport","");
    ScrollView scroll=new ScrollView(this);
    LinearLayout content=new LinearLayout(this);
    content.setOrientation(LinearLayout.VERTICAL);
    content.setPadding(24,24,24,24);
    scroll.addView(content);
    TextView heading=new TextView(this); heading.setTextSize(24);heading.setText("ANDREÃO Fleet | Comparativo de leitura");content.addView(heading);
    TextView instructions=new TextView(this);instructions.setText("Use somente estacionado em P. Não altere a proteção para obter uma amostra. Utilize os estados que ocorrerem no uso normal da função original. Se a tela nativa impedir acesso a este app, pule B. Não digite senha aqui. Não há comandos de bloqueio ou desbloqueio.");instructions.setTextSize(16);content.addView(instructions);
    for(int i=0;i<3;i++){ final int index=i; capture[i]=new Button(this);capture[i].setText("Registrar "+LABELS[i]);capture[i].setOnClickListener(v->collect(index));content.addView(capture[i]); }
    export=new Button(this);export.setText("Salvar relatório TXT");export.setOnClickListener(v->save());content.addView(export);
    Button reset=new Button(this);reset.setText("Limpar registros");reset.setOnClickListener(v->{if(!busy)new AlertDialog.Builder(this).setMessage("Apagar as três amostras locais?").setPositiveButton("Apagar",(d,w)->{prefs.edit().clear().apply();refresh();}).setNegativeButton("Cancelar",null).show();});content.addView(reset);
    report=new TextView(this);report.setTextSize(16);report.setTextIsSelectable(true);content.addView(report);
    setContentView(scroll);refresh();
  }
  private boolean granted(String permission){return checkSelfPermission(permission)==PackageManager.PERMISSION_GRANTED;}
  private String gate(){return "COMMON="+(granted(COMMON)?"concedida":"não concedida")+"; GET="+(granted(GET)?"concedida":"não concedida");}
  private String read(){
    // Fail closed: never invoke OEM API if Android has not granted both permissions.
    if(!granted(COMMON)||!granted(GET))return "SEM_ACESSO_AUTORIZADO";
    try{
      Class<?> api=Class.forName("android.hardware.bydauto.bodywork.BYDAutoBodyworkDevice");
      Object device=api.getMethod("getInstance",Context.class).invoke(null,getApplicationContext());
      if(device==null)return "INTERFACE_INDISPONIVEL";
      Object general=api.getMethod("getAutoSystemState").invoke(device);
      Object power=api.getMethod("getPowerLevel").invoke(device);
      if(!(general instanceof Integer)||!(power instanceof Integer))return "RESPOSTA_INCOMPATIVEL";
      return "estado_geral="+general+"; energia="+power;
    }catch(InvocationTargetException e){return e.getCause() instanceof SecurityException?"ACESSO_NEGADO":"ERRO_NA_LEITURA";}
    catch(SecurityException e){return "ACESSO_NEGADO";}
    catch(ReflectiveOperationException|LinkageError e){return "INTERFACE_INDISPONIVEL";}
    catch(RuntimeException e){return "ERRO_NA_LEITURA";}
  }
  private void collect(int index){
    if(busy)return;
    busy=true;setEnabled(false);
    worker.execute(()->{
      String sample=read();
      runOnUiThread(()->{if(isFinishing()||isDestroyed())return;prefs.edit().putString(KEYS[index],sample).apply();busy=false;setEnabled(true);refresh();});
    });
  }
  private void setEnabled(boolean enabled){for(Button b:capture)b.setEnabled(enabled);export.setEnabled(enabled);}
  private String render(){
    StringBuilder s=new StringBuilder("FLEET COMPARATIVO V1 — SOMENTE LEITURA\nAndroid API: "+Build.VERSION.SDK_INT+"\nPermissões atuais: "+gate()+"\n\n");
    String[] samples=new String[3];
    for(int i=0;i<3;i++){samples[i]=prefs.getString(KEYS[i],"NÃO REGISTRADO");s.append(LABELS[i]).append(": ").append(samples[i]).append('\n');}
    s.append("\nComparação (estado geral, somente se energia for igual):\n");
    for(int i=0;i<3;i++)for(int j=i+1;j<3;j++)s.append(KEYS[i]).append(" x ").append(KEYS[j]).append(": ").append(compare(samples[i],samples[j])).append('\n');
    s.append("\nRótulos A/B/C são observações do operador. O estado geral não é uma leitura específica de PIN de condução. Uma diferença não comprova causa, capacidade de atuação ou bloqueio. Não coletamos senhas, identificadores, dados privados, nem enviamos comandos.");
    return s.toString();
  }
  private static String compare(String a,String b){
    if(!a.startsWith("estado_geral=")||!b.startsWith("estado_geral="))return "inconclusivo (leitura não disponível)";
    String[] x=a.split("; energia="),y=b.split("; energia=");
    if(x.length!=2||y.length!=2||!x[1].equals(y[1]))return "inconclusivo (condição de energia diferente)";
    return x[0].equals(y[0])?"mesmo estado geral":"estado geral diferente (sem atribuição de causa)";
  }
  private void refresh(){report.setText(render());}
  private void save(){
    pendingExport=render();
    Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("text/plain").putExtra(Intent.EXTRA_TITLE,"ANDREAO_Fleet_comparativo.txt");
    try{startActivityForResult(i,101);}catch(RuntimeException e){Toast.makeText(this,"Exportação indisponível. Fotografe o relatório na tela.",Toast.LENGTH_LONG).show();}
  }
  @Override protected void onSaveInstanceState(Bundle state){state.putString("pendingExport",pendingExport);super.onSaveInstanceState(state);}
  @Override protected void onActivityResult(int request,int result,Intent data){
    super.onActivityResult(request,result,data);
    if(request!=101||result!=RESULT_OK||data==null||data.getData()==null)return;
    try(OutputStream out=getContentResolver().openOutputStream(data.getData())){if(out==null)throw new java.io.IOException();out.write(pendingExport.getBytes(StandardCharsets.UTF_8));Toast.makeText(this,"Relatório salvo",Toast.LENGTH_SHORT).show();}catch(Exception e){Toast.makeText(this,"Falha ao salvar. Fotografe o relatório.",Toast.LENGTH_LONG).show();}
  }
  @Override protected void onDestroy(){worker.shutdownNow();super.onDestroy();}
}
