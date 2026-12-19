package app.moda.wardrobe;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import android.widget.FrameLayout;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import android.widget.Toast;
import java.io.IOException;

public final class MainActivity extends ComponentActivity {
    private static final int PICK_IMAGE = 41;
    private static final boolean HOSTED = !BuildConfig.MODA_HOST.isEmpty();
    private static final String PAGE = HOSTED ? "https://" + BuildConfig.MODA_HOST + "/" : "https://appassets.androidplatform.net/preview.html";
    private ValueCallback<Uri[]> picker;
    private WebView web;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setId(R.id.wardrobe);
        FrameLayout root = new FrameLayout(this);
        root.addView(web);
        setContentView(root);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                web.evaluateJavascript("(() => { const b=document.querySelector('[data-act=back],[data-act=cancel]');"
                    + "if(!b)return false;b.click();return true;})()", handled -> {
                    if (isDestroyed() || isFinishing() || "true".equals(handled)) return;
                    if (web.canGoBack()) web.goBack();
                    else moveTaskToBack(true);
                });
            }
        });
        if (android.os.Build.VERSION.SDK_INT >= 35) {
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets bars = insets.getInsets(
                    android.view.WindowInsets.Type.systemBars() |
                    android.view.WindowInsets.Type.displayCutout() |
                    android.view.WindowInsets.Type.ime());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return android.view.WindowInsets.CONSUMED;
            });
        }
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setBlockNetworkLoads(!HOSTED);
        settings.setSaveFormData(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setSupportMultipleWindows(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                if (!HOSTED && PAGE.equals(req.getUrl().toString())) {
                    try {
                        return new WebResourceResponse("text/html", "UTF-8", getAssets().open("preview.html"));
                    } catch (IOException error) {
                        return new WebResourceResponse("text/plain", "UTF-8", null);
                    }
                }
                return null;
            }

            @Override public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError error) {
                if (!req.isForMainFrame() || isFinishing() || isDestroyed()) return;
                new android.app.AlertDialog.Builder(MainActivity.this)
                    .setTitle("Wardrobe unavailable")
                    .setMessage("Check your connection and try again.")
                    .setPositiveButton("Retry", (dialog, which) -> web.loadUrl(PAGE))
                    .setNegativeButton("Close", (dialog, which) -> finish()).show();
            }

            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri url = req.getUrl();
                if (PAGE.equals(url.toString())) return false;
                if (req.isForMainFrame() && req.hasGesture() && "https".equals(url.getScheme())
                        && url.getHost() != null && url.getUserInfo() == null) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, url).addCategory(Intent.CATEGORY_BROWSABLE));
                    } catch (ActivityNotFoundException ignored) {
                        Toast.makeText(MainActivity.this, "No browser available", Toast.LENGTH_SHORT).show();
                    }
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                                       FileChooserParams params) {
                if (picker != null || !PAGE.equals(view.getUrl())) {
                    callback.onReceiveValue(null);
                    return true;
                }
                picker = callback;
                Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("image/*");
                try {
                    startActivityForResult(pick, PICK_IMAGE);
                } catch (ActivityNotFoundException ignored) {
                    finishPicker(null);
                }
                return true;
            }
        });
        web.loadUrl(PAGE);
    }

    private void finishPicker(Uri image) {
        ValueCallback<Uri[]> result = picker;
        picker = null;
        if (result != null) result.onReceiveValue(image == null ? null : new Uri[]{image});
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != PICK_IMAGE) return;
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (uri != null) {
            try {
                String type = "content".equals(uri.getScheme()) ? getContentResolver().getType(uri) : null;
                if (type == null || !type.startsWith("image/")) uri = null;
            } catch (SecurityException | IllegalArgumentException invalid) {
                uri = null;
            }
        }
        finishPicker(uri);
    }

    @Override protected void onDestroy() {
        finishPicker(null);
        ((FrameLayout) web.getParent()).removeView(web);
        web.destroy();
        super.onDestroy();
    }
}
