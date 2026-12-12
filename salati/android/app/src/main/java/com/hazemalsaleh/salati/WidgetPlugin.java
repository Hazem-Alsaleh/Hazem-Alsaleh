package com.hazemalsaleh.salati;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Receives the widget data (JSON prepared by the web app) and redraws the widgets; hands the app the prayers logged in the widget. */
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
        synchronized (SalatiWidget.class) {
            SharedPreferences sp = ctx.getSharedPreferences(SalatiWidget.PREFS, Context.MODE_PRIVATE);
            sp.edit().putString(SalatiWidget.KEY, SalatiWidget.withPending(sp, data)).commit();
        }
        SalatiWidget.refreshAll(ctx);
        call.resolve();
    }

    /** The prayers tapped in the widget since the last call, oldest first; the queue is emptied. */
    @PluginMethod
    public void takeLog(PluginCall call) {
        String log;
        synchronized (SalatiWidget.class) {
            SharedPreferences sp = getContext().getSharedPreferences(SalatiWidget.PREFS, Context.MODE_PRIVATE);
            log = SalatiWidget.readLog(sp).toString();
            sp.edit().remove(SalatiWidget.LOG).commit();
        }
        JSObject r = new JSObject();
        r.put("log", log);
        call.resolve(r);
    }
}
