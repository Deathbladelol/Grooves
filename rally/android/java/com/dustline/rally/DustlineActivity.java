package com.dustline.rally;

import android.app.NativeActivity;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;

import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * The game's activity: raylib's NativeActivity plus an in-game updater.
 * The game calls startUpdate(url); the APK is downloaded straight into an Android
 * PackageInstaller session, and Android then shows its own "Update this app?" prompt
 * on top of the game. The game polls updateState() / updateProgress() to draw progress.
 */
public class DustlineActivity extends NativeActivity implements Runnable {
    private static final String ACTION_STATUS = "com.dustline.rally.INSTALL_STATUS";

    // 0 idle, 1 downloading, 2 waiting for the install prompt, 3 failed, 4 needs "install unknown apps" permission
    private volatile int state = 0;
    private volatile long done = 0, total = 0;
    private volatile String error = "";
    private volatile String pendingUrl = "";

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        handleStatus(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handleStatus(intent);
    }

    private void handleStatus(Intent intent) {
        if (intent == null || !ACTION_STATUS.equals(intent.getAction())) return;
        int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirm = (Intent) intent.getParcelableExtra(Intent.EXTRA_INTENT);
            if (confirm != null) {
                confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(confirm);
            }
            state = 2;
        } else if (status != PackageInstaller.STATUS_SUCCESS) {
            String msg = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
            fail(status == PackageInstaller.STATUS_FAILURE_ABORTED ? "Update cancelled" : (msg != null ? msg : "Install failed"));
        }
    }

    private void fail(String msg) {
        error = msg;
        state = 3;
    }

    // ---- called from native code ----

    public int updateState() { return state; }

    public float updateProgress() { return total > 0 ? (float) ((double) done / total) : 0f; }

    public String updateError() { return error; }

    public void startUpdate(final String url) {
        if (state == 1) return;
        if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
            state = 4;
            try {
                startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())));
            } catch (Exception e) { /* settings screen missing: the game tells the player what to enable */ }
            return;
        }
        state = 1;
        done = 0;
        total = 0;
        error = "";
        pendingUrl = url;
        new Thread(this, "dustline-update").start();
    }

    /** background download thread (see startUpdate) */
    @Override
    public void run() { download(pendingUrl); }

    private void download(String url) {
        PackageInstaller.Session session = null;
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(15000);
            c.setReadTimeout(30000);
            c.setInstanceFollowRedirects(true);
            c.setRequestProperty("User-Agent", "DustlineRally");
            if (c.getResponseCode() != 200) throw new Exception("Download failed (" + c.getResponseCode() + ")");
            total = c.getContentLength();

            PackageInstaller pi = getPackageManager().getPackageInstaller();
            PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
            params.setAppPackageName(getPackageName());
            if (Build.VERSION.SDK_INT >= 31) params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
            session = pi.openSession(pi.createSession(params));

            InputStream in = c.getInputStream();
            OutputStream out = session.openWrite("base.apk", 0, total > 0 ? total : -1);
            byte[] buf = new byte[64 * 1024];
            for (int n; (n = in.read(buf)) > 0; ) {
                out.write(buf, 0, n);
                done += n;
            }
            session.fsync(out);
            out.close();
            in.close();
            if (total <= 0) total = done;

            Intent status = new Intent(this, DustlineActivity.class).setAction(ACTION_STATUS)
                    .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? 0x02000000 /* FLAG_MUTABLE */ : 0);
            PendingIntent pending = PendingIntent.getActivity(this, 1, status, flags);
            state = 2;
            session.commit(pending.getIntentSender());
            session.close();
        } catch (Exception e) {
            if (session != null) session.abandon();
            String m = e.getMessage();
            fail(m != null && m.length() > 0 ? m : "Download failed");
        }
    }
}
