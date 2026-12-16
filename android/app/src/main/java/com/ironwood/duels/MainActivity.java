package com.ironwood.duels;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.ProgressDialog;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.view.Display;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Hosts the game (bundled in assets/game/index.html) in a full-screen WebView and checks
 * GitHub Releases for a newer signed APK, which it can download and hand to the installer.
 */
public class MainActivity extends Activity {
    private static final String GAME_URL = "https://appassets.androidplatform.net/assets/game/index.html";
    private static final long AUTO_CHECK_EVERY_MS = 6L * 60 * 60 * 1000; // at most every 6 hours

    private WebView web;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());
    private boolean checking;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        preferHighRefreshRate();

        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        web = new WebView(this);
        web.setBackgroundColor(0xFF000000);
        if (Build.VERSION.SDK_INT >= 26) web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return loader.shouldInterceptRequest(r.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if ("appassets.androidplatform.net".equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "IronwoodApp");
        setContentView(web);
        hideBars();

        if (state != null) web.restoreState(state);
        else web.loadUrl(GAME_URL);

        SharedPreferences p = getPreferences(MODE_PRIVATE);
        if (System.currentTimeMillis() - p.getLong("lastCheck", 0) > AUTO_CHECK_EVERY_MS) checkForUpdate(false);
    }

    /**
     * Ask for the fastest refresh rate the screen offers (90/120/144 Hz) at its current resolution.
     * Many phones otherwise keep apps, and especially WebViews, at 60 Hz.
     */
    @SuppressWarnings("deprecation")
    private void preferHighRefreshRate() {
        try {
            Display d = Build.VERSION.SDK_INT >= 30 ? getDisplay() : getWindowManager().getDefaultDisplay();
            if (d == null) return;
            Display.Mode cur = d.getMode(), best = cur;
            for (Display.Mode m : d.getSupportedModes()) {
                if (m.getPhysicalWidth() == cur.getPhysicalWidth() && m.getPhysicalHeight() == cur.getPhysicalHeight()
                        && m.getRefreshRate() > best.getRefreshRate() + 0.5f) best = m;
            }
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.preferredDisplayModeId = best.getModeId();
            lp.preferredRefreshRate = best.getRefreshRate();
            getWindow().setAttributes(lp);
        } catch (Exception ignored) { }
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) hideBars();
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.onPause();
        // Pause the fight when the app is sent to the background.
        web.evaluateJavascript("try{if(typeof inGame==='function'&&inGame()&&!G.paused&&G.mode!=='online')togglePause()}catch(e){}", null);
    }

    @Override
    protected void onResume() {
        super.onResume();
        preferHighRefreshRate();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        io.shutdownNow();
        web.destroy();
        super.onDestroy();
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(function(){try{return window.__iwBack?__iwBack():false}catch(e){return false}})()",
                handled -> { if (!"true".equals(handled)) finish(); });
    }

    @SuppressWarnings("deprecation")
    private void hideBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    /** Exposed to the game as window.IronwoodApp. */
    private class Bridge {
        @JavascriptInterface
        public String version() { return BuildConfig.VERSION_NAME; }

        @JavascriptInterface
        public void checkUpdate() { main.post(() -> checkForUpdate(true)); }
    }

    // ---------------------------------------------------------------- updates

    private void checkForUpdate(final boolean manual) {
        if (checking) return;
        checking = true;
        if (manual) Toast.makeText(this, "Checking for updates…", Toast.LENGTH_SHORT).show();
        io.execute(() -> {
            try {
                JSONObject rel = new JSONObject(httpText("https://api.github.com/repos/" + BuildConfig.UPDATE_REPO + "/releases/latest"));
                getPreferences(MODE_PRIVATE).edit().putLong("lastCheck", System.currentTimeMillis()).apply();
                int latest = parseCode(rel.optString("tag_name", ""));
                String apk = null;
                JSONArray assets = rel.optJSONArray("assets");
                if (assets != null) for (int i = 0; i < assets.length(); i++) {
                    JSONObject a = assets.getJSONObject(i);
                    if (a.optString("name").endsWith(".apk")) { apk = a.optString("browser_download_url"); break; }
                }
                final String url = apk, notes = rel.optString("body", "").trim(), name = rel.optString("name", "New version");
                final int code = latest;
                main.post(() -> {
                    checking = false;
                    if (isFinishing()) return;
                    if (code > BuildConfig.VERSION_CODE && url != null) offerUpdate(name, notes, url);
                    else if (manual) Toast.makeText(this, "You have the latest version (" + BuildConfig.VERSION_NAME + ")", Toast.LENGTH_LONG).show();
                });
            } catch (Exception e) {
                main.post(() -> {
                    checking = false;
                    if (manual && !isFinishing()) Toast.makeText(this, "Could not check for updates. Are you online?", Toast.LENGTH_LONG).show();
                });
            }
        });
    }

    /** Release tags look like "v12"; the number is the versionCode. */
    private static int parseCode(String tag) {
        String d = tag.replaceAll("[^0-9]", "");
        try { return d.isEmpty() ? 0 : Integer.parseInt(d); } catch (NumberFormatException e) { return 0; }
    }

    private void offerUpdate(String name, String notes, String url) {
        String msg = notes.isEmpty() ? "A new version of Ironwood Duels is ready." : notes;
        if (msg.length() > 600) msg = msg.substring(0, 600) + "…";
        new AlertDialog.Builder(this)
                .setTitle("Update available: " + name)
                .setMessage(msg + "\n\nYour progress and crowns are kept.")
                .setPositiveButton("Update", (d, w) -> downloadAndInstall(url))
                .setNegativeButton("Later", null)
                .show();
    }

    @SuppressWarnings("deprecation")
    private void downloadAndInstall(final String url) {
        if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
            new AlertDialog.Builder(this)
                    .setTitle("Allow updates")
                    .setMessage("To install updates, allow Ironwood Duels to install apps, then tap Update again.")
                    .setPositiveButton("Open settings", (d, w) -> startActivity(new Intent(
                            Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName()))))
                    .setNegativeButton("Cancel", null)
                    .show();
            return;
        }
        final ProgressDialog pd = new ProgressDialog(this);
        pd.setMessage("Downloading update…");
        pd.setProgressStyle(ProgressDialog.STYLE_HORIZONTAL);
        pd.setMax(100);
        pd.setCancelable(false);
        pd.show();
        io.execute(() -> {
            try {
                File dir = new File(getCacheDir(), "updates");
                if (!dir.exists() && !dir.mkdirs()) throw new Exception("no cache dir");
                File out = new File(dir, "ironwood-update.apk");
                HttpURLConnection c = open(url);
                int len = c.getContentLength();
                try (InputStream in = c.getInputStream(); OutputStream os = new FileOutputStream(out)) {
                    byte[] buf = new byte[64 * 1024];
                    long got = 0;
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        os.write(buf, 0, n);
                        got += n;
                        if (len > 0) { final int pc = (int) (got * 100 / len); main.post(() -> pd.setProgress(pc)); }
                    }
                }
                main.post(() -> {
                    pd.dismiss();
                    Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".updates", out);
                    Intent i = new Intent(Intent.ACTION_VIEW);
                    i.setDataAndType(uri, "application/vnd.android.package-archive");
                    i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(i);
                });
            } catch (Exception e) {
                main.post(() -> {
                    pd.dismiss();
                    Toast.makeText(this, "Download failed. Try again later.", Toast.LENGTH_LONG).show();
                });
            }
        });
    }

    private static HttpURLConnection open(String url) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setInstanceFollowRedirects(true);
        c.setRequestProperty("User-Agent", "IronwoodDuels-Android");
        c.setRequestProperty("Accept", "application/vnd.github+json, application/octet-stream");
        int code = c.getResponseCode();
        if (code >= 400) throw new Exception("HTTP " + code);
        return c;
    }

    private static String httpText(String url) throws Exception {
        HttpURLConnection c = open(url);
        try (InputStream in = c.getInputStream(); ByteArrayOutputStream b = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
            return b.toString("UTF-8");
        }
    }
}
