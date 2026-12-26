package et.century.cinema;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.provider.CalendarContract;
import android.util.Base64;
import android.view.WindowManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;

/** Small things the phone does for the app: a picture to share, an evening in the calendar, a display that stays on. */
@CapacitorPlugin(name = "Phone")
public class Phone extends Plugin {

    /** Puts one picture where the share sheet can read it. The next one replaces it. */
    @PluginMethod
    public void picture(PluginCall call) {
        String data = call.getString("data");
        if (data == null) { call.reject("no picture"); return; }
        File file = new File(getContext().getCacheDir(), "cinemato.jpg");
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(Base64.decode(data, Base64.DEFAULT));
        } catch (IOException | IllegalArgumentException e) { call.reject("not saved", e); return; }
        call.resolve(new JSObject().put("uri", Uri.fromFile(file).toString()));
    }

    /** Opens the person's own calendar with everything filled in. Nothing is saved until they save it. */
    @PluginMethod
    public void event(PluginCall call) {
        Intent add = new Intent(Intent.ACTION_INSERT, CalendarContract.Events.CONTENT_URI)
            .putExtra(CalendarContract.Events.TITLE, call.getString("title"))
            .putExtra(CalendarContract.Events.EVENT_LOCATION, call.getString("place"))
            .putExtra(CalendarContract.Events.DESCRIPTION, call.getString("note"))
            .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, call.getData().optLong("from"))
            .putExtra(CalendarContract.EXTRA_EVENT_END_TIME, call.getData().optLong("to"));
        try { getActivity().startActivity(add); call.resolve(); }
        catch (ActivityNotFoundException e) { call.reject("no calendar", e); }
    }

    @PluginMethod
    public void awake(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            call.resolve();
        });
    }
}
