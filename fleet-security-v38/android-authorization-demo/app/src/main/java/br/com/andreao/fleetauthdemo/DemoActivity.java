package br.com.andreao.fleetauthdemo;

import android.app.Activity;
import android.app.AlertDialog;
import android.os.Bundle;
import android.content.Intent;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.view.Gravity;
import android.graphics.Color;

public final class DemoActivity extends Activity {
    public static final String SHOW = "br.com.andreao.fleetauthdemo.SHOW_DEMO";
    private TextView status;
    private AlertDialog dialog;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setGravity(Gravity.CENTER);
        layout.setPadding(32,32,32,32);
        TextView title = new TextView(this);
        title.setText("ANDREÃO FLEET | DEMONSTRAÇÃO");
        title.setTextSize(24);
        layout.addView(title);
        status = new TextView(this);
        status.setText("Somente interface. Nenhum bloqueio real. Use estacionado.");
        status.setTextSize(18);
        layout.addView(status);
        Button show = new Button(this);
        show.setText("Executar comando local de demonstração");
        show.setOnClickListener(v -> showDemo("botão local"));
        layout.addView(show);
        Button close = new Button(this);
        close.setText("Sair");
        close.setOnClickListener(v -> finish());
        layout.addView(close);
        setContentView(layout);
        handleIntent(getIntent());
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIntent(intent);
    }

    private void handleIntent(Intent intent) {
        if (intent != null && SHOW.equals(intent.getAction())) showDemo("comando Android de demonstração");
    }

    private void showDemo(String origin) {
        if (isFinishing() || (dialog != null && dialog.isShowing())) return;
        status.setText("Comando recebido: " + origin + "\nNenhuma alteração veicular.");
        dialog = new AlertDialog.Builder(this)
            .setTitle("ANDREÃO Fleet — autorização simulada")
            .setMessage("DEMONSTRAÇÃO: nenhuma senha real é solicitada ou armazenada.\nNenhuma marcha ou função do veículo é bloqueada.\nEsta janela pode ser fechada normalmente.")
            .setPositiveButton("Confirmar demonstração", (d,w) -> status.setText("Demonstração confirmada. Nenhum comando veicular."))
            .setNegativeButton("Cancelar", (d,w) -> status.setText("Demonstração cancelada."))
            .setCancelable(true)
            .create();
        dialog.show();
    }
}
