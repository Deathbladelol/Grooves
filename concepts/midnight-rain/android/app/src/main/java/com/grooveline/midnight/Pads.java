package com.grooveline.midnight;

import android.annotation.SuppressLint;
import android.content.Context;
import android.hardware.input.InputManager;
import android.os.Build;
import android.os.CombinedVibration;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import java.util.Arrays;
import java.util.Locale;
import org.json.JSONObject;

/**
 * Reads game controllers and passes them to the game as padIn(id, motors, axes, buttons), or padIn(null) when the last one is gone.
 * Buttons and sticks are in the order web browsers use, so the game treats a controller the same in the app and in a browser. See web/app.js.
 */
class Pads implements InputManager.InputDeviceListener {
    interface Page { void run(String script); }

    /** Android's name for each button, in the browser's order. The d-pad is 12 to 15. */
    private static final int[] KEYS = {
        KeyEvent.KEYCODE_BUTTON_A, KeyEvent.KEYCODE_BUTTON_B, KeyEvent.KEYCODE_BUTTON_X, KeyEvent.KEYCODE_BUTTON_Y,
        KeyEvent.KEYCODE_BUTTON_L1, KeyEvent.KEYCODE_BUTTON_R1, KeyEvent.KEYCODE_BUTTON_L2, KeyEvent.KEYCODE_BUTTON_R2,
        KeyEvent.KEYCODE_BUTTON_SELECT, KeyEvent.KEYCODE_BUTTON_START, KeyEvent.KEYCODE_BUTTON_THUMBL, KeyEvent.KEYCODE_BUTTON_THUMBR,
        KeyEvent.KEYCODE_DPAD_UP, KeyEvent.KEYCODE_DPAD_DOWN, KeyEvent.KEYCODE_DPAD_LEFT, KeyEvent.KEYCODE_DPAD_RIGHT };
    /** Pads Android has no layout for only number their buttons. This is the usual order: X A B Y, shoulders, triggers, and so on. */
    private static final int[] NUMBERED = { 2, 0, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11 };
    private static final int LT = 6, RT = 7;

    private final InputManager input;
    private final Page page;
    private int device = -1;
    private String id = "", sent = "";
    private boolean motors;
    private final float[] axes = new float[4];
    private final float[] held = new float[16], pulled = new float[2], hat = new float[2];
    // some older pads rest their triggers at -1: those count only once they have been seen at rest
    private final boolean[] rested = new boolean[2];

    Pads(Context c, Page page) {
        this.page = page;
        input = c.getSystemService(InputManager.class);
        input.registerInputDeviceListener(this, null);
    }

    void close() { input.unregisterInputDeviceListener(this); }

    static boolean isPad(InputDevice d) {
        if (d == null || d.isVirtual()) return false;
        if (d.supportsSource(InputDevice.SOURCE_JOYSTICK)) return true;
        // a pad with a d-pad and no sticks. Fingerprint readers and remotes can claim to be one, so look for the buttons
        if (!d.supportsSource(InputDevice.SOURCE_GAMEPAD)) return false;
        boolean[] ab = d.hasKeys(KeyEvent.KEYCODE_BUTTON_A, KeyEvent.KEYCODE_BUTTON_B);
        return ab[0] && ab[1];
    }

    /** The page has just loaded: tell it about a pad that was already connected. */
    void hello() {
        sent = "";
        if (device >= 0 && isPad(InputDevice.getDevice(device))) { send(); return; }
        for (int i : InputDevice.getDeviceIds()) if (isPad(InputDevice.getDevice(i))) { pick(InputDevice.getDevice(i)); send(); return; }
    }

    /** True if the key came from a controller, and is dealt with. */
    boolean key(KeyEvent e) {
        InputDevice d = e.getDevice();
        if (!isPad(d)) return false;
        int code = e.getKeyCode(), n = -1;
        for (int i = 0; i < KEYS.length; i++) if (KEYS[i] == code) n = i;
        if (code >= KeyEvent.KEYCODE_BUTTON_1 && code <= KeyEvent.KEYCODE_BUTTON_12) n = NUMBERED[code - KeyEvent.KEYCODE_BUTTON_1];
        if (code == KeyEvent.KEYCODE_BACK) n = 8;
        if (code == KeyEvent.KEYCODE_MENU) n = 9;
        if (code == KeyEvent.KEYCODE_DPAD_CENTER) n = 0;
        if (n < 0) return KeyEvent.isGamepadButton(code); // volume and the like go on to the phone
        if (e.getAction() == KeyEvent.ACTION_MULTIPLE) return true;
        pick(d);
        held[n] = e.getAction() == KeyEvent.ACTION_DOWN ? 1 : 0;
        send();
        return true;
    }

    /** True if the movement came from a controller's sticks, triggers or d-pad. */
    boolean move(MotionEvent e) {
        InputDevice d = e.getDevice();
        if (!e.isFromSource(InputDevice.SOURCE_CLASS_JOYSTICK) || !isPad(d) || e.getActionMasked() != MotionEvent.ACTION_MOVE) return false;
        if (device >= 0 && d.getId() != device && !firm(e)) return true; // a second pad lying on the table
        pick(d);
        axes[0] = e.getAxisValue(MotionEvent.AXIS_X);
        axes[1] = e.getAxisValue(MotionEvent.AXIS_Y);
        // the right stick is Z and RZ on nearly every pad. Where those rest at one end they are the triggers, and the stick is RX and RY
        boolean z = centred(d, MotionEvent.AXIS_Z) && centred(d, MotionEvent.AXIS_RZ), r = centred(d, MotionEvent.AXIS_RX) && centred(d, MotionEvent.AXIS_RY);
        int sx = z || !r ? MotionEvent.AXIS_Z : MotionEvent.AXIS_RX, sy = z || !r ? MotionEvent.AXIS_RZ : MotionEvent.AXIS_RY;
        axes[2] = e.getAxisValue(sx);
        axes[3] = e.getAxisValue(sy);
        boolean named = has(d, MotionEvent.AXIS_LTRIGGER) || has(d, MotionEvent.AXIS_RTRIGGER) || has(d, MotionEvent.AXIS_BRAKE) || has(d, MotionEvent.AXIS_GAS);
        if (named) {
            pulled[0] = Math.max(e.getAxisValue(MotionEvent.AXIS_LTRIGGER), e.getAxisValue(MotionEvent.AXIS_BRAKE));
            pulled[1] = Math.max(e.getAxisValue(MotionEvent.AXIS_RTRIGGER), e.getAxisValue(MotionEvent.AXIS_GAS));
        } else {
            int[] t = sx == MotionEvent.AXIS_Z ? new int[] { MotionEvent.AXIS_RX, MotionEvent.AXIS_RY } : new int[] { MotionEvent.AXIS_Z, MotionEvent.AXIS_RZ };
            for (int i = 0; i < 2; i++) pulled[i] = has(d, t[i]) ? trigger(d, t[i], e.getAxisValue(t[i]), i) : 0;
        }
        hat[0] = e.getAxisValue(MotionEvent.AXIS_HAT_X);
        hat[1] = e.getAxisValue(MotionEvent.AXIS_HAT_Y);
        send();
        return true;
    }

    private static boolean firm(MotionEvent e) {
        for (int a : new int[] { MotionEvent.AXIS_X, MotionEvent.AXIS_Y, MotionEvent.AXIS_HAT_X, MotionEvent.AXIS_HAT_Y, MotionEvent.AXIS_GAS, MotionEvent.AXIS_RTRIGGER }) if (Math.abs(e.getAxisValue(a)) > .5f) return true;
        return false;
    }

    private float trigger(InputDevice d, int axis, float v, int i) {
        InputDevice.MotionRange m = d.getMotionRange(axis);
        if (m.getMin() >= 0) return v;
        if (v < -.9f) rested[i] = true;
        return rested[i] ? (v + 1) / 2 : 0;
    }

    private static boolean has(InputDevice d, int axis) { return d.getMotionRange(axis) != null; }

    private static boolean centred(InputDevice d, int axis) { InputDevice.MotionRange m = d.getMotionRange(axis); return m != null && m.getMin() < 0; }

    private void pick(InputDevice d) {
        if (d.getId() == device) return;
        clear();
        device = d.getId();
        id = String.format(Locale.ROOT, "%s (Vendor: %04x Product: %04x)", d.getName(), d.getVendorId(), d.getProductId());
        motors = motor(d);
    }

    /** Lets go of everything, for when the game stops being on the screen. */
    void release() { clear(); if (device >= 0) send(); }

    private void clear() { Arrays.fill(axes, 0); Arrays.fill(held, 0); Arrays.fill(pulled, 0); Arrays.fill(hat, 0); Arrays.fill(rested, false); }

    private void send() {
        StringBuilder s = new StringBuilder("window.padIn&&padIn(").append(JSONObject.quote(id)).append(motors ? ",1,[" : ",0,[");
        for (int i = 0; i < 4; i++) number(s, i, axes[i]);
        s.append("],[");
        for (int i = 0; i < 16; i++) {
            float v = held[i];
            // a trigger that also reports a button click is read from the trigger once it moves
            if (i == LT || i == RT) v = pulled[i - LT] > 0 ? pulled[i - LT] : v;
            if (i == 12 && hat[1] < -.5f || i == 13 && hat[1] > .5f || i == 14 && hat[0] < -.5f || i == 15 && hat[0] > .5f) v = 1;
            number(s, i, v);
        }
        String now = s.append("])").toString();
        if (now.equals(sent)) return;
        sent = now;
        page.run(now);
    }

    private static void number(StringBuilder s, int i, float v) { if (i > 0) s.append(','); s.append(Math.round(v * 1000) / 1000f); }

    @Override public void onInputDeviceAdded(int i) { if (device < 0 && isPad(InputDevice.getDevice(i))) { pick(InputDevice.getDevice(i)); send(); } }

    @Override public void onInputDeviceChanged(int i) { }

    @Override public void onInputDeviceRemoved(int i) {
        if (i != device) return;
        device = -1;
        clear();
        sent = "";
        page.run("window.padIn&&padIn(null)");
    }

    // ---- vibration

    private static boolean motor(InputDevice d) {
        if (Build.VERSION.SDK_INT >= 31) return d.getVibratorManager().getVibratorIds().length > 0;
        return old(d).hasVibrator();
    }

    @SuppressWarnings("deprecation")
    private static Vibrator old(InputDevice d) { return d.getVibrator(); }

    /** strong and weak go from 0 to 1. A pad with two motors gets both, one with a single motor the stronger of the two. */
    @SuppressLint("MissingPermission")
    void rumble(double strong, double weak, int ms) {
        InputDevice d = device < 0 ? null : InputDevice.getDevice(device);
        if (d == null || !motors) return;
        int a = power(strong), b = power(weak);
        long t = Math.max(10, Math.min(1000, ms));
        try {
            if (Build.VERSION.SDK_INT >= 31) {
                VibratorManager m = d.getVibratorManager();
                int[] ids = m.getVibratorIds();
                if (ids.length == 0) return;
                CombinedVibration.ParallelCombination p = CombinedVibration.startParallel();
                if (ids.length == 1) { a = Math.max(a, b); b = 0; }
                if (a == 0 && b == 0) { m.cancel(); return; }
                if (a > 0) p.addVibrator(ids[0], VibrationEffect.createOneShot(t, a));
                if (b > 0) p.addVibrator(ids[1], VibrationEffect.createOneShot(t, b));
                m.vibrate(p.combine());
            } else {
                Vibrator v = old(d);
                if (Math.max(a, b) == 0) v.cancel(); else v.vibrate(VibrationEffect.createOneShot(t, Math.max(a, b)));
            }
        } catch (RuntimeException e) { motors = false; } // the pad says it has motors but will not run them
    }

    private static int power(double v) { return (int) Math.round(Math.max(0, Math.min(1, v)) * 255); }
}
