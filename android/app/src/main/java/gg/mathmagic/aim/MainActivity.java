package gg.mathmagic.aim;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Arrays;
import java.util.HashSet;

/** Abre o GBW num WebView com os scripts da extensão injetados antes da página. */
public class MainActivity extends Activity {
    private static final String HOME = "https://gbw.gg/";

    WebView web;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);

        web = new WebView(this);
        FrameLayout root = new FrameLayout(this);
        root.addView(web, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        // Tela cheia, sem deixar o entalhe ou o teclado cobrirem a página.
        ViewCompat.setOnApplyWindowInsetsListener(root, (view, insets) -> {
            Insets safe = insets.getInsets(
                    WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime());
            view.setPadding(safe.left, safe.top, safe.right, safe.bottom);
            return WindowInsetsCompat.CONSUMED;
        });

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        web.setWebViewClient(new Client());

        if (injectExtension()) web.loadUrl(HOME);
    }

    private boolean injectExtension() {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            fail("Atualize o \"Android System WebView\" e o Chrome na Play Store e abra o app de novo.");
            return false;
        }
        try {
            WebViewCompat.addDocumentStartJavaScript(web, buildScript(),
                    new HashSet<>(Arrays.asList("https://gbw.gg", "https://*.gbw.gg")));
            return true;
        } catch (IOException | JSONException e) {
            fail("Não foi possível carregar o MathMagic: " + e.getMessage());
            return false;
        }
    }

    /** Junta os scripts na ordem do manifest.json, isolando a falha de cada um. */
    private String buildScript() throws IOException, JSONException {
        StringBuilder out = new StringBuilder("if (window === window.top) {\n");
        JSONArray groups = new JSONObject(readAsset("manifest.json")).getJSONArray("content_scripts");
        for (int i = 0; i < groups.length(); i++) {
            JSONArray files = groups.getJSONObject(i).getJSONArray("js");
            for (int j = 0; j < files.length(); j++) {
                out.append("try {\n").append(readAsset(files.getString(j)))
                        .append("\n} catch (e) { console.error('[MathMagic]', e); }\n");
            }
        }
        return out.append("}").toString();
    }

    private String readAsset(String name) throws IOException {
        try (InputStream in = getAssets().open("mathmagic/" + name)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[16384];
            for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
            return out.toString("UTF-8");
        }
    }

    private void fail(String message) {
        new AlertDialog.Builder(this).setMessage(message)
                .setPositiveButton("Fechar", (d, w) -> finish()).setCancelable(false).show();
    }

    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (!focused) return;
        WindowInsetsControllerCompat bars =
                WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setSystemBarsBehavior(
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        bars.hide(WindowInsetsCompat.Type.systemBars());
    }

    // Sempre confirma: um gesto de voltar sem querer abandonaria a partida.
    @Override
    public void onBackPressed() {
        AlertDialog.Builder dialog = new AlertDialog.Builder(this)
                .setMessage("Sair do jogo?")
                .setPositiveButton("Sair", (d, w) -> finish())
                .setNegativeButton("Ficar", null);
        if (web.canGoBack()) dialog.setNeutralButton("Página anterior", (d, w) -> web.goBack());
        dialog.show();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onPause() {
        web.onPause();
        CookieManager.getInstance().flush();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        ((ViewGroup) web.getParent()).removeView(web);
        web.destroy();
        super.onDestroy();
    }

    private class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if ("https".equals(url.getScheme())) return false;
            // tel:, mailto:, discord: etc. abrem no aplicativo correspondente.
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, url));
            } catch (ActivityNotFoundException ignored) {
                // Sem aplicativo para o link: não há o que abrir.
            }
            return true;
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            recreate();
            return true;
        }
    }
}
