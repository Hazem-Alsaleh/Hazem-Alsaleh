package com.hazemalsaleh.salati;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.SystemClock;
import android.text.TextUtils;
import android.view.View;
import android.widget.RemoteViews;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Home-screen widget: the next prayer with a live countdown, and that day's times.
 * The app stores 30 days of times (epoch + label already formatted in the app's language),
 * so the widget never calculates anything; an alarm at each prayer time moves it on.
 */
public class SalatiWidget extends AppWidgetProvider {

    static final String PREFS = "salati_widget";
    static final String KEY = "data";
    static final String TICK = "com.hazemalsaleh.salati.WIDGET_TICK";

    private static final int[] CELL = { R.id.c0, R.id.c1, R.id.c2, R.id.c3, R.id.c4, R.id.c5 };
    private static final int[] NAME = { R.id.n0, R.id.n1, R.id.n2, R.id.n3, R.id.n4, R.id.n5 };
    private static final int[] TIME = { R.id.t0, R.id.t1, R.id.t2, R.id.t3, R.id.t4, R.id.t5 };

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        render(ctx, mgr, ids);
    }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        super.onReceive(ctx, intent);
        String a = intent.getAction();
        if (TICK.equals(a) || Intent.ACTION_TIME_CHANGED.equals(a) || Intent.ACTION_TIMEZONE_CHANGED.equals(a)) {
            refreshAll(ctx);
        }
    }

    @Override
    public void onDisabled(Context ctx) {
        schedule(ctx, 0);
    }

    static void refreshAll(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, SalatiWidget.class));
        if (ids != null && ids.length > 0) render(ctx, mgr, ids);
    }

    private static JSONObject read(Context ctx) {
        String s = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null);
        if (s == null) return null;
        try {
            return new JSONObject(s);
        } catch (JSONException e) {
            return null;
        }
    }

    static void render(Context ctx, AppWidgetManager mgr, int[] ids) {
        long now = System.currentTimeMillis();
        JSONObject data = read(ctx);
        boolean rtl = data != null ? data.optBoolean("rtl")
            : TextUtils.getLayoutDirectionFromLocale(Locale.getDefault()) == View.LAYOUT_DIRECTION_RTL;
        RemoteViews v = new RemoteViews(ctx.getPackageName(), rtl ? R.layout.widget_salati_rtl : R.layout.widget_salati);

        Intent open = new Intent(ctx, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        v.setOnClickPendingIntent(R.id.root, PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));

        // the next prayer (sunrise is shown in the row but is not a prayer); the first future time of any kind sets the alarm
        JSONObject day = null, next = null;
        int nextIdx = -1;
        long tick = 0;
        JSONArray days = data != null ? data.optJSONArray("days") : null;
        search:
        for (int d = 0; days != null && d < days.length(); d++) {
            JSONObject dd = days.optJSONObject(d);
            JSONArray items = dd != null ? dd.optJSONArray("items") : null;
            for (int j = 0; items != null && j < items.length(); j++) {
                JSONObject it = items.optJSONObject(j);
                if (it == null || it.optLong("t") <= now) continue;
                if (tick == 0) tick = it.optLong("t");
                if (!"sunrise".equals(it.optString("p"))) {
                    day = dd;
                    next = it;
                    nextIdx = j;
                    break search;
                }
            }
        }

        if (next == null) {
            v.setTextViewText(R.id.app, data != null ? data.optString("app") : ctx.getString(R.string.app_name));
            v.setTextViewText(R.id.place, "");
            v.setTextViewText(R.id.label, "");
            v.setTextViewText(R.id.name, data != null ? data.optString("open") : ctx.getString(R.string.widget_empty));
            v.setTextViewText(R.id.time, "");
            v.setViewVisibility(R.id.count, View.GONE);
            v.setViewVisibility(R.id.cells, View.GONE);
        } else {
            v.setTextViewText(R.id.app, data.optString("app"));
            v.setTextViewText(R.id.place, data.optString("place"));
            v.setTextViewText(R.id.label, data.optString("next") + " · " + day.optString("d"));
            v.setTextViewText(R.id.name, next.optString("n"));
            v.setTextViewText(R.id.time, next.optString("l"));
            v.setViewVisibility(R.id.count, View.VISIBLE);
            v.setChronometer(R.id.count, SystemClock.elapsedRealtime() + (next.optLong("t") - now), data.optString("in", "%s"), true);
            v.setChronometerCountDown(R.id.count, true);
            v.setViewVisibility(R.id.cells, View.VISIBLE);
            JSONArray items = day.optJSONArray("items");
            for (int c = 0; c < CELL.length; c++) {
                JSONObject it = items != null ? items.optJSONObject(c) : null;
                if (it == null) {
                    v.setViewVisibility(CELL[c], View.GONE);
                    continue;
                }
                v.setViewVisibility(CELL[c], View.VISIBLE);
                v.setTextViewText(NAME[c], it.optString("n"));
                v.setTextViewText(TIME[c], it.optString("l"));
                v.setInt(CELL[c], "setBackgroundResource", c == nextIdx ? R.drawable.widget_cell_on : 0);
            }
        }
        for (int id : ids) mgr.updateAppWidget(id, v);
        schedule(ctx, tick);
    }

    private static void schedule(Context ctx, long at) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Intent i = new Intent(ctx, SalatiWidget.class).setAction(TICK);
        PendingIntent pi = PendingIntent.getBroadcast(ctx, 1, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        am.cancel(pi);
        if (at <= 0) return;
        at += 1000;
        try {
            // RTC (not _WAKEUP): a sleeping phone shows no widget, so it can wait until the screen comes on
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms()) am.setExact(AlarmManager.RTC, at, pi);
            else am.setWindow(AlarmManager.RTC, at, 5 * 60 * 1000L, pi);
        } catch (SecurityException e) {
            am.set(AlarmManager.RTC, at, pi);
        }
    }
}
