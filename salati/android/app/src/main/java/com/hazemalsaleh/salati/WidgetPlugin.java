package com.hazemalsaleh.salati;

import android.content.Context;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Receives the widget data (JSON prepared by the web app) and redraws the widgets. */
@CapacitorPlugin(name = "SalatiWidget")
public class WidgetPlugin extends Plugin {

    @PluginMethod
    public void update(PluginCall call) {
        String data = call.getString("data");
        if (data == null || data.length() > 200_000) {
            call.reject("bad data");
            return;
        }
        Context ctx = getContext();
        ctx.getSharedPreferences(SalatiWidget.PREFS, Context.MODE_PRIVATE).edit().putString(SalatiWidget.KEY, data).apply();
        SalatiWidget.refreshAll(ctx);
        call.resolve();
    }
}
