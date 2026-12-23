package gg.mathmagic.aim;

import static org.junit.Assert.assertEquals;

import android.os.SystemClock;

import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;

import org.junit.Test;
import org.junit.runner.RunWith;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

/** Abre o site real e confere que os scripts rodaram dentro dele. */
@RunWith(AndroidJUnit4.class)
public class InjectionTest {
    private static final String PROBE = "[location.host, !!document.getElementById('mathmagic-hud'),"
            + " typeof GBWSolver, !!window.__MMA_DRAG_RELEASE_V1__].join()";

    @Test
    public void hudAppearsOnGame() throws Exception {
        String got = null;
        try (ActivityScenario<MainActivity> app = ActivityScenario.launch(MainActivity.class)) {
            long end = SystemClock.uptimeMillis() + 90_000;
            while (SystemClock.uptimeMillis() < end && !"\"gbw.gg,true,object,true\"".equals(got)) {
                SystemClock.sleep(1000);
                AtomicReference<String> value = new AtomicReference<>();
                CountDownLatch done = new CountDownLatch(1);
                app.onActivity(a -> a.web.evaluateJavascript(PROBE, v -> {
                    value.set(v);
                    done.countDown();
                }));
                done.await(10, TimeUnit.SECONDS);
                got = value.get();
            }
        }
        assertEquals("\"gbw.gg,true,object,true\"", got);
    }
}
