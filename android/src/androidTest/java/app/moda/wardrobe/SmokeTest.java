package app.moda.wardrobe;

import android.webkit.WebView;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class SmokeTest {
    private String evaluate(ActivityScenario<MainActivity> scenario, String script) throws Exception {
        LinkedBlockingQueue<String> values = new LinkedBlockingQueue<>();
        scenario.onActivity(activity -> {
            WebView web = activity.findViewById(R.id.wardrobe);
            web.evaluateJavascript(script, values::offer);
        });
        String result = values.poll(5, TimeUnit.SECONDS);
        assertNotNull("Missing WebView result for " + script, result);
        return result;
    }

    private void await(ActivityScenario<MainActivity> scenario, String condition) throws Exception {
        for (int i = 0; i < 80; i++) {
            if ("true".equals(evaluate(scenario, condition))) return;
            Thread.sleep(150);
        }
        fail(condition);
    }

    @Test public void bundledWardrobeSurvivesRecreation() throws Exception {
        try (ActivityScenario<MainActivity> app = ActivityScenario.launch(MainActivity.class)) {
            String wardrobe = "!!document.querySelector('[data-act=Wardrobe]')";
            await(app, wardrobe);
            evaluate(app, "document.querySelector('[data-act=Wardrobe]').click()");
            await(app, "!!document.querySelector('[data-act=add]')");
            evaluate(app, "document.querySelector('[data-act=add]').click()");
            await(app, "!!document.querySelector('input[type=file]')");
            app.onActivity(activity -> activity.getOnBackPressedDispatcher().onBackPressed());
            await(app, "!!document.querySelector('[data-act=add]')");
            evaluate(app, "localStorage.setItem('android-probe','ok')");
            app.recreate();
            await(app, wardrobe);
            assertEquals("\"ok\"",evaluate(app,"localStorage.getItem('android-probe')"));
            evaluate(app, "localStorage.removeItem('android-probe')");
            for (String tab : new String[]{"Outfits","Calendar","Reports","Favourites"}) {
                evaluate(app,"document.querySelector('[data-act=" + tab + "]').click()");
                await(app,"document.querySelector('[data-act=" + tab + "]').getAttribute('aria-pressed')==='true'");
            }
        }
    }
}
