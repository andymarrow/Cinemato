package et.century.cinema;

import android.os.Bundle;
import android.os.SystemClock;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {

    private static long lastRecovery = -60_000;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(Phone.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Android may kill the page's process when memory runs low. Start the page again instead of closing the app,
        // unless it has only just happened: then let the app close rather than loop.
        getBridge().addWebViewListener(new WebViewListener() {
            @Override
            public boolean onRenderProcessGone(WebView webView, RenderProcessGoneDetail detail) {
                long now = SystemClock.elapsedRealtime();
                if (now - lastRecovery < 60_000) return false;
                lastRecovery = now;
                recreate();
                return true;
            }
        });
    }
}
