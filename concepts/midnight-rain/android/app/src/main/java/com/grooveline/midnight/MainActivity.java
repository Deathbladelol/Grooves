package com.grooveline.midnight;

import android.app.Activity;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

/** Shows the game full screen. Every file comes from the app itself, under an address that nothing else uses. */
public class MainActivity extends Activity {
    private static final String HOST = "midnightrain.app.invalid";
    private WebView web;
    private FrameLayout root;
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
        web.setBackgroundColor(Color.rgb(10, 11, 16));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "NightApp");
        web.setWebViewClient(new Files());
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.loadUrl("https://" + HOST + "/index.html");
        web.requestFocus();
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
            if (p.endsWith(".png")) return "image/png";
            if (p.endsWith(".webp")) return "image/webp";
            if (p.endsWith(".wav")) return "audio/wav";
            if (p.endsWith(".mp3")) return "audio/mpeg";
            if (p.endsWith(".woff2")) return "font/woff2";
            return "application/octet-stream";
        }
    }

    /** What the game may ask of the phone. See web/app.js. */
    private class Bridge {
        @JavascriptInterface public void rumble(double strong, double weak, int ms) { runOnUiThread(() -> pads.rumble(strong, weak, ms)); }
    }
}
