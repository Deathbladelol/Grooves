package com.grooveline.midnight;

import static org.junit.Assert.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.robolectric.Shadows.shadowOf;

import android.os.CombinedVibration;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.view.InputDevice;
import android.view.InputEvent;
import android.view.KeyEvent;
import android.view.MotionEvent;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.json.JSONArray;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.Implementation;
import org.robolectric.annotation.Implements;
import org.robolectric.shadow.api.Shadow;
import org.robolectric.shadows.ShadowInputEvent;
import org.robolectric.util.ReflectionHelpers;
import org.robolectric.util.ReflectionHelpers.ClassParameter;

/** Made-up controllers, sent through the app the way Android would. Checks what the game is told. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = { 29, 35 }, shadows = PadsTest.Devices.class)
public class PadsTest {
    static final int PAD = InputDevice.SOURCE_GAMEPAD | InputDevice.SOURCE_JOYSTICK;
    static final int[] XBOX = { MotionEvent.AXIS_X, MotionEvent.AXIS_Y, MotionEvent.AXIS_Z, MotionEvent.AXIS_RZ, MotionEvent.AXIS_HAT_X, MotionEvent.AXIS_HAT_Y };

    @Implements(InputDevice.class)
    public static class Devices {
        static final Map<Integer, InputDevice> all = new TreeMap<>();
        @Implementation protected static InputDevice getDevice(int id) { return all.get(id); }
        @Implementation protected static int[] getDeviceIds() { return all.keySet().stream().mapToInt(i -> i).toArray(); }
    }

    final List<String> told = new ArrayList<>();
    Pads pads;

    @Before public void start() { Devices.all.clear(); pads = new Pads(RuntimeEnvironment.getApplication(), told::add); }
    @After public void stop() { pads.close(); }

    static InputDevice device(int id, String name, int vendor, int product, int sources, int... sticks) {
        InputDevice d = mock(InputDevice.class);
        when(d.getId()).thenReturn(id);
        when(d.getName()).thenReturn(name);
        when(d.getVendorId()).thenReturn(vendor);
        when(d.getProductId()).thenReturn(product);
        when(d.supportsSource(anyInt())).thenAnswer(c -> (sources & (int) c.getArgument(0)) == (int) c.getArgument(0));
        when(d.hasKeys(any(int[].class))).thenReturn(new boolean[] { true, true });
        Vibrator none = mock(Vibrator.class);
        when(d.getVibrator()).thenReturn(none);
        if (android.os.Build.VERSION.SDK_INT >= 31) { VibratorManager m = mock(VibratorManager.class); when(m.getVibratorIds()).thenReturn(new int[0]); when(d.getVibratorManager()).thenReturn(m); }
        for (int a : sticks) range(d, a, -1);
        Devices.all.put(id, d);
        return d;
    }

    static void range(InputDevice d, int axis, float min) {
        InputDevice.MotionRange r = ReflectionHelpers.callConstructor(InputDevice.MotionRange.class, ClassParameter.from(int.class, axis), ClassParameter.from(int.class, InputDevice.SOURCE_JOYSTICK),
            ClassParameter.from(float.class, min), ClassParameter.from(float.class, 1f), ClassParameter.from(float.class, 0f), ClassParameter.from(float.class, 0f), ClassParameter.from(float.class, 0f));
        when(d.getMotionRange(axis)).thenReturn(r);
    }

    static InputDevice xbox(int id) {
        InputDevice d = device(id, "Xbox Wireless Controller", 0x045e, 0x0b13, PAD, XBOX);
        range(d, MotionEvent.AXIS_BRAKE, 0);
        range(d, MotionEvent.AXIS_GAS, 0);
        return d;
    }

    static KeyEvent key(int device, int action, int code) { return from(device, new KeyEvent(0, 0, action, code, 0, 0, device, 0, 0, InputDevice.SOURCE_GAMEPAD)); }

    static <E extends InputEvent> E from(int device, E e) { ((ShadowInputEvent) Shadow.extract(e)).setDevice(Devices.all.get(device)); return e; }

    boolean down(int device, int code) { return pads.key(key(device, KeyEvent.ACTION_DOWN, code)); }

    boolean up(int device, int code) { return pads.key(key(device, KeyEvent.ACTION_UP, code)); }

    /** axis, value, axis, value ... Anything left out is 0. */
    static MotionEvent moved(int device, double... av) {
        MotionEvent.PointerProperties p = new MotionEvent.PointerProperties();
        MotionEvent.PointerCoords c = new MotionEvent.PointerCoords();
        for (int i = 0; i < av.length; i += 2) c.setAxisValue((int) av[i], (float) av[i + 1]);
        return from(device, MotionEvent.obtain(0, 0, MotionEvent.ACTION_MOVE, 1, new MotionEvent.PointerProperties[] { p }, new MotionEvent.PointerCoords[] { c }, 0, 0, 1, 1, device, 0, InputDevice.SOURCE_JOYSTICK, 0));
    }

    boolean move(int device, double... av) { return pads.move(moved(device, av)); }

    /** What the game was told last: name, motors, sticks, buttons. */
    JSONArray last() throws Exception { return read(told.get(told.size() - 1)); }

    static JSONArray read(String s) throws Exception {
        String a = "window.padIn&&padIn(";
        assertTrue(s, s.startsWith(a) && s.endsWith(")"));
        return new JSONArray("[" + s.substring(a.length(), s.length() - 1) + "]");
    }

    double button(int i) throws Exception { return last().getJSONArray(3).getDouble(i); }

    double axis(int i) throws Exception { return last().getJSONArray(2).getDouble(i); }

    String pressed() throws Exception {
        JSONArray b = last().getJSONArray(3);
        StringBuilder s = new StringBuilder();
        for (int i = 0; i < b.length(); i++) if (b.getDouble(i) > .5) s.append(i).append(' ');
        return s.toString().trim();
    }

    @Test public void everyButtonHasItsPlace() throws Exception {
        xbox(5);
        int[] codes = { KeyEvent.KEYCODE_BUTTON_A, KeyEvent.KEYCODE_BUTTON_B, KeyEvent.KEYCODE_BUTTON_X, KeyEvent.KEYCODE_BUTTON_Y, KeyEvent.KEYCODE_BUTTON_L1, KeyEvent.KEYCODE_BUTTON_R1, KeyEvent.KEYCODE_BUTTON_L2, KeyEvent.KEYCODE_BUTTON_R2,
            KeyEvent.KEYCODE_BUTTON_SELECT, KeyEvent.KEYCODE_BUTTON_START, KeyEvent.KEYCODE_BUTTON_THUMBL, KeyEvent.KEYCODE_BUTTON_THUMBR, KeyEvent.KEYCODE_DPAD_UP, KeyEvent.KEYCODE_DPAD_DOWN, KeyEvent.KEYCODE_DPAD_LEFT, KeyEvent.KEYCODE_DPAD_RIGHT };
        for (int i = 0; i < codes.length; i++) {
            assertTrue(down(5, codes[i]));
            assertEquals("" + i, pressed());
            assertTrue(up(5, codes[i]));
            assertEquals("", pressed());
        }
        assertEquals("Xbox Wireless Controller (Vendor: 045e Product: 0b13)", last().getString(0));
        assertEquals(4, last().getJSONArray(2).length());
        assertEquals(16, last().getJSONArray(3).length());
    }

    @Test public void backAndMenuOnAPadAreButtons() throws Exception {
        xbox(5);
        assertTrue(down(5, KeyEvent.KEYCODE_BACK));
        assertEquals("8", pressed());
        up(5, KeyEvent.KEYCODE_BACK);
        down(5, KeyEvent.KEYCODE_MENU);
        assertEquals("9", pressed());
    }

    @Test public void padsThatOnlyNumberTheirButtons() throws Exception {
        device(5, "USB Gamepad", 0x0079, 6, PAD, XBOX);
        String[] want = { "2", "0", "1", "3", "4", "5", "6", "7", "8", "9", "10", "11" };
        for (int i = 0; i < want.length; i++) { down(5, KeyEvent.KEYCODE_BUTTON_1 + i); assertEquals(want[i], pressed()); up(5, KeyEvent.KEYCODE_BUTTON_1 + i); }
    }

    @Test public void thePhonesOwnKeysAreLeftAlone() {
        device(1, "gpio-keys", 0, 0, InputDevice.SOURCE_KEYBOARD);
        assertFalse(down(1, KeyEvent.KEYCODE_BACK));
        assertFalse(down(1, KeyEvent.KEYCODE_VOLUME_UP));
        InputDevice finger = device(2, "fingerprint", 0, 0, InputDevice.SOURCE_GAMEPAD);
        when(finger.hasKeys(any(int[].class))).thenReturn(new boolean[] { false, false });
        assertFalse(down(2, KeyEvent.KEYCODE_DPAD_UP));
        InputDevice virtual = xbox(3);
        when(virtual.isVirtual()).thenReturn(true);
        assertFalse(down(3, KeyEvent.KEYCODE_BACK));
        xbox(5);
        assertFalse("volume on a pad still changes the volume", down(5, KeyEvent.KEYCODE_VOLUME_UP));
        assertTrue(told.isEmpty());
    }

    @Test public void sticksTriggersAndHat() throws Exception {
        xbox(5);
        assertTrue(move(5, MotionEvent.AXIS_X, -.5, MotionEvent.AXIS_Y, .25, MotionEvent.AXIS_Z, 1, MotionEvent.AXIS_RZ, -1, MotionEvent.AXIS_GAS, .4, MotionEvent.AXIS_BRAKE, .75));
        assertEquals(-.5, axis(0), .001);
        assertEquals(.25, axis(1), .001);
        assertEquals(1, axis(2), .001);
        assertEquals(-1, axis(3), .001);
        assertEquals(.75, button(6), .001);
        assertEquals(.4, button(7), .001);
        move(5, MotionEvent.AXIS_HAT_X, 1, MotionEvent.AXIS_HAT_Y, -1);
        assertEquals("12 15", pressed());
        move(5);
        assertEquals("", pressed());
    }

    @Test public void triggerThatAlsoClicksIsReadFromTheTrigger() throws Exception {
        xbox(5);
        move(5, MotionEvent.AXIS_GAS, .3);
        down(5, KeyEvent.KEYCODE_BUTTON_R2);
        assertEquals(.3, button(7), .001);
        move(5);
        up(5, KeyEvent.KEYCODE_BUTTON_R2);
        assertEquals(0, button(7), .001);
        // a pad whose triggers are plain buttons
        down(5, KeyEvent.KEYCODE_BUTTON_R2);
        assertEquals(1, button(7), .001);
    }

    @Test public void padWithItsTriggersOnTheStickAxes() throws Exception {
        // right stick on Z and RZ, triggers on RX and RY, which rest at -1 (a PlayStation pad on a phone that does not know it)
        device(5, "Wireless Controller", 0x054c, 0x09cc, PAD, MotionEvent.AXIS_X, MotionEvent.AXIS_Y, MotionEvent.AXIS_Z, MotionEvent.AXIS_RZ, MotionEvent.AXIS_RX, MotionEvent.AXIS_RY);
        move(5, MotionEvent.AXIS_X, .1);
        assertEquals("no gas before the trigger has been seen at rest", "", pressed());
        move(5, MotionEvent.AXIS_RX, -1, MotionEvent.AXIS_RY, -1);
        assertEquals(0, button(7), .001);
        move(5, MotionEvent.AXIS_RX, -1, MotionEvent.AXIS_RY, 0);
        assertEquals(.5, button(7), .001);
        assertEquals(0, button(6), .001);
        move(5, MotionEvent.AXIS_RX, 1, MotionEvent.AXIS_RY, -1, MotionEvent.AXIS_Z, .6);
        assertEquals(1, button(6), .001);
        assertEquals(.6, axis(2), .001);
        // the other way round: stick on RX and RY, triggers on Z and RZ, which go from 0 to 1
        InputDevice other = device(6, "Old pad", 1, 1, PAD, MotionEvent.AXIS_X, MotionEvent.AXIS_Y, MotionEvent.AXIS_RX, MotionEvent.AXIS_RY);
        range(other, MotionEvent.AXIS_Z, 0);
        range(other, MotionEvent.AXIS_RZ, 0);
        down(6, KeyEvent.KEYCODE_BUTTON_A);
        move(6, MotionEvent.AXIS_RX, -.7, MotionEvent.AXIS_RZ, .8);
        assertEquals(-.7, axis(2), .001);
        assertEquals(.8, button(7), .001);
    }

    @Test public void sameNewsIsNotSentTwice() {
        xbox(5);
        down(5, KeyEvent.KEYCODE_BUTTON_A);
        down(5, KeyEvent.KEYCODE_BUTTON_A);
        move(5);
        assertEquals(1, told.size());
    }

    @Test public void comingAndGoing() throws Exception {
        xbox(5);
        pads.onInputDeviceAdded(5);
        assertEquals("", pressed());
        down(5, KeyEvent.KEYCODE_BUTTON_A);
        Devices.all.remove(5);
        pads.onInputDeviceRemoved(9);
        assertEquals("0", pressed());
        pads.onInputDeviceRemoved(5);
        assertTrue(last().isNull(0));
        xbox(7);
        pads.onInputDeviceAdded(7);
        assertEquals("nothing is left held down", "", pressed());
    }

    @Test public void padThatWasThereBeforeThePage() throws Exception {
        pads.hello();
        assertTrue(told.isEmpty());
        xbox(5);
        pads.hello();
        assertEquals(1, told.size());
        pads.hello();
        assertEquals("a page that loads again is told again", 2, told.size());
    }

    @Test public void secondPadHasToMeanIt() throws Exception {
        xbox(5);
        device(6, "Pro Controller", 0x057e, 0x2009, PAD, XBOX);
        down(5, KeyEvent.KEYCODE_BUTTON_A);
        assertTrue(move(6, MotionEvent.AXIS_X, .08));
        assertTrue(last().getString(0).startsWith("Xbox"));
        assertEquals("0", pressed());
        move(6, MotionEvent.AXIS_X, .9);
        assertTrue(last().getString(0).startsWith("Pro Controller (Vendor: 057e"));
        assertEquals("", pressed());
    }

    @Test public void leavingTheGameLetsGo() throws Exception {
        xbox(5);
        move(5, MotionEvent.AXIS_GAS, 1, MotionEvent.AXIS_X, 1);
        assertEquals("7", pressed());
        pads.release();
        assertEquals("", pressed());
        assertEquals(0, axis(0), .001);
    }

    @Test public void oddNamesAreSafe() throws Exception {
        device(5, "Bob's \"pad\"\\);alert(1)//\u2028</script>", 1, 2, PAD, XBOX);
        down(5, KeyEvent.KEYCODE_BUTTON_A);
        assertEquals("Bob's \"pad\"\\);alert(1)//\u2028</script> (Vendor: 0001 Product: 0002)", last().getString(0));
    }

    @Config(sdk = 35)
    @Test public void vibrationOnNewPhones() throws Exception {
        InputDevice d = xbox(5);
        VibratorManager m = d.getVibratorManager();
        when(m.getVibratorIds()).thenReturn(new int[] { 0, 1 });
        down(5, KeyEvent.KEYCODE_BUTTON_A);
        assertEquals(1, last().getInt(1));
        pads.rumble(1, .5, 90);
        verify(m, times(1)).vibrate(any(CombinedVibration.class));
        pads.rumble(0, 0, 0);
        verify(m).cancel();
        // one that says it has motors and then will not run them is left in peace
        doThrow(new IllegalStateException()).when(m).vibrate(any(CombinedVibration.class));
        pads.rumble(1, 1, 90);
        pads.rumble(1, 1, 90);
        verify(m, times(2)).vibrate(any(CombinedVibration.class));
    }

    @Config(sdk = 29)
    @Test public void vibrationOnOldPhones() throws Exception {
        InputDevice d = xbox(5);
        Vibrator v = d.getVibrator();
        when(v.hasVibrator()).thenReturn(true);
        down(5, KeyEvent.KEYCODE_BUTTON_A);
        assertEquals(1, last().getInt(1));
        pads.rumble(.2, 1, 5000);
        verify(v).vibrate(any(android.os.VibrationEffect.class));
        pads.rumble(0, 0, 0);
        verify(v).cancel();
    }

    @Test public void padWithoutMotors() throws Exception {
        xbox(5);
        pads.rumble(1, 1, 90);
        down(5, KeyEvent.KEYCODE_BUTTON_A);
        assertEquals(0, last().getInt(1));
        pads.rumble(1, 1, 90);
    }

    /** The app itself: what a pad does goes to the page and nowhere else, so B is a button and not Back. */
    @Test public void theAppPassesItOn() throws Exception {
        xbox(5);
        device(1, "gpio-keys", 0, 0, InputDevice.SOURCE_KEYBOARD);
        MainActivity app = Robolectric.buildActivity(MainActivity.class).setup().get();
        android.webkit.WebView web = (android.webkit.WebView) ((android.view.ViewGroup) ((android.view.ViewGroup) app.findViewById(android.R.id.content)).getChildAt(0)).getChildAt(0);
        shadowOf(web).getWebViewClient().onPageFinished(web, "https://midnightrain.app.invalid/index.html");
        assertEquals("Xbox Wireless Controller (Vendor: 045e Product: 0b13)", read(shadowOf(web).getLastEvaluatedJavascript()).getString(0));
        for (int code : new int[] { KeyEvent.KEYCODE_BUTTON_B, KeyEvent.KEYCODE_BACK }) {
            assertTrue(app.dispatchKeyEvent(key(5, KeyEvent.ACTION_DOWN, code)));
            assertEquals(1, read(shadowOf(web).getLastEvaluatedJavascript()).getJSONArray(3).getDouble(code == KeyEvent.KEYCODE_BACK ? 8 : 1), 0);
            assertTrue(app.dispatchKeyEvent(key(5, KeyEvent.ACTION_UP, code)));
        }
        assertTrue(app.dispatchGenericMotionEvent(moved(5, MotionEvent.AXIS_GAS, 1)));
        assertEquals(1, read(shadowOf(web).getLastEvaluatedJavascript()).getJSONArray(3).getDouble(7), 0);
        assertNotNull(shadowOf(web).getJavascriptInterface("NightApp"));
        // the phone's own Back still asks the game
        app.dispatchKeyEvent(key(1, KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_BACK));
        app.dispatchKeyEvent(key(1, KeyEvent.ACTION_UP, KeyEvent.KEYCODE_BACK));
        assertTrue(shadowOf(web).getLastEvaluatedJavascript().contains("appBack"));
    }
}
