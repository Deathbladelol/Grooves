package com.grooveline.game;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;

/** Shows the game full screen. Every file comes from the app itself, under an address that nothing else uses. */
public class MainActivity extends Activity {
    private static final String HOST = "grooveline.app.invalid";
    private static final int PICK = 1;
    private WebView web;
    private FrameLayout root;
    private ValueCallback<Uri[]> picking;
    private Pads pads;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 30) {
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
            getWindow().setAttributes(p);
        }
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        // keep the buttons clear of the camera hole
        root.setOnApplyWindowInsetsListener((v, in) -> {
            if (in.getDisplayCutout() != null) v.setPadding(in.getDisplayCutout().getSafeInsetLeft(), 0, in.getDisplayCutout().getSafeInsetRight(), 0);
            else v.setPadding(0, 0, 0, 0);
            return in;
        });
        setContentView(root);
        pads = new Pads(this, script -> { if (web != null) web.evaluateJavascript(script, null); });
        start();
    }

    private void start() {
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(13, 10, 40));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "GrooveApp");
        web.setWebViewClient(new Files());
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> done, FileChooserParams p) {
                if (picking != null) picking.onReceiveValue(null);
                picking = done;
                try {
                    Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE);
                    boolean text = String.join(",", p.getAcceptTypes()).contains("text");
                    i.setType(text ? "text/*" : "audio/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                    startActivityForResult(i, PICK);
                    return true;
                } catch (RuntimeException e) { picking = null; return false; }
            }
        });
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.loadUrl("https://" + HOST + "/index.html");
        web.requestFocus();
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        if (code != PICK || picking == null) return;
        Uri[] out = null;
        if (result == RESULT_OK && data != null) {
            ClipData c = data.getClipData();
            if (c != null) { out = new Uri[c.getItemCount()]; for (int i = 0; i < out.length; i++) out[i] = c.getItemAt(i).getUri(); }
            else if (data.getData() != null) out = new Uri[] { data.getData() };
        }
        picking.onReceiveValue(out);
        picking = null;
    }

    @SuppressWarnings("deprecation")
    private void fullScreen() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) { c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); c.hide(WindowInsets.Type.systemBars()); }
        } else getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override public void onWindowFocusChanged(boolean focus) { super.onWindowFocusChanged(focus); if (focus) fullScreen(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onPause() { pads.release(); web.onPause(); super.onPause(); }
    @Override protected void onDestroy() { pads.close(); root.removeAllViews(); web.destroy(); super.onDestroy(); }

    // controllers go to the game, not to the page: some WebViews miss them, and B would count as Back
    @Override public boolean dispatchKeyEvent(KeyEvent e) { return pads.key(e) || super.dispatchKeyEvent(e); }
    @Override public boolean dispatchGenericMotionEvent(MotionEvent e) { return pads.move(e) || super.dispatchGenericMotionEvent(e); }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { web.evaluateJavascript("window.appBack ? appBack() : 'leave'", r -> { if ("\"leave\"".equals(r)) moveTaskToBack(true); }); }

    /** Serves the packed files and nothing from anywhere else. */
    private class Files extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
            Uri u = q.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            String path = u.getPath() == null || u.getPath().equals("/") ? "/index.html" : u.getPath();
            try {
                String type = type(path);
                WebResourceResponse r = new WebResourceResponse(type, type.startsWith("text/") || type.endsWith("json") ? "utf-8" : null, getAssets().open("www" + path));
                Map<String, String> h = new HashMap<>();
                h.put("Cache-Control", "no-cache");
                r.setResponseHeaders(h);
                return r;
            } catch (IOException e) { return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<>(), new ByteArrayInputStream(new byte[0])); }
        }

        @Override public void onPageFinished(WebView v, String url) { pads.hello(); }

        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) { return !HOST.equals(q.getUrl().getHost()); }

        // the phone ran out of memory for the page: start it again, progress is already saved
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { root.removeAllViews(); v.destroy(); start(); return true; }

        private String type(String p) {
            if (p.endsWith(".html")) return "text/html";
            if (p.endsWith(".js")) return "text/javascript";
            if (p.endsWith(".css")) return "text/css";
            if (p.endsWith(".json")) return "application/json";
            if (p.endsWith(".glb")) return "model/gltf-binary";
            if (p.endsWith(".png")) return "image/png";
            if (p.endsWith(".webp")) return "image/webp";
            if (p.endsWith(".wav")) return "audio/wav";
            if (p.endsWith(".woff2")) return "font/woff2";
            return "application/octet-stream";
        }
    }

    /** What the game may ask of the phone. See web/app.js. */
    private class Bridge {
        private final Map<Integer, Object[]> open = new HashMap<>();
        private int next = 1;

        /** Pictures go to Pictures, clips to Movies, anything else to Downloads. Gives back 0 if it fails. */
        @JavascriptInterface public synchronized int open(String name, String mime) {
            try {
                String kind = mime.split(";")[0].trim();
                boolean pic = kind.startsWith("image/"), film = kind.startsWith("video/");
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, name.replaceAll("[^\\w.-]", "_"));
                v.put(MediaStore.MediaColumns.MIME_TYPE, kind);
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, (pic ? Environment.DIRECTORY_PICTURES : film ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_DOWNLOADS) + "/Groove Line");
                v.put(MediaStore.MediaColumns.IS_PENDING, 1);
                Uri u = getContentResolver().insert(pic ? MediaStore.Images.Media.EXTERNAL_CONTENT_URI : film ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI : MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (u == null) return 0;
                open.put(next, new Object[] { u, getContentResolver().openOutputStream(u) });
                return next++;
            } catch (IOException | RuntimeException e) { return 0; }
        }

        @JavascriptInterface public synchronized boolean write(int id, String base64) {
            Object[] f = open.get(id);
            if (f == null) return false;
            try { ((OutputStream) f[1]).write(Base64.decode(base64, Base64.DEFAULT)); return true; }
            catch (IOException | RuntimeException e) { open.remove(id); getContentResolver().delete((Uri) f[0], null, null); return false; }
        }

        @JavascriptInterface public synchronized boolean close(int id) {
            Object[] f = open.remove(id);
            if (f == null) return false;
            try {
                ((OutputStream) f[1]).close();
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.IS_PENDING, 0);
                getContentResolver().update((Uri) f[0], v, null, null);
                return true;
            } catch (IOException | RuntimeException e) { return false; }
        }

        @JavascriptInterface public void rumble(double strong, double weak, int ms) { runOnUiThread(() -> pads.rumble(strong, weak, ms)); }

        @JavascriptInterface public void copy(String text) { runOnUiThread(() -> getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Groove Line", text))); }
    }
}
