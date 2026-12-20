package online.koratalent.app;

import android.os.Bundle;
import android.view.View;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(KoraUpdaterPlugin.class);
        // Choisit la version web à charger (livrée dans l'APK ou mise à jour téléchargée).
        KoraBundleStore.prepare(this);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Pas d'effet d'étirement en bout de page : l'app ne doit pas réagir comme un site.
        getBridge().getWebView().setOverScrollMode(View.OVER_SCROLL_NEVER);
    }
}
