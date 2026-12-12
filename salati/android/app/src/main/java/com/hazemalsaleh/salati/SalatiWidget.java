package com.hazemalsaleh.salati;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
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
 * Tapping a prayer whose time has come logs it on time (a second tap clears it, like the check circle
 * in the app). The tap is shown at once and queued here; the app collects the queue when it next runs.
 */
public class SalatiWidget extends AppWidgetProvider {

    static final String PREFS = "salati_widget";
    static final String KEY = "data";
    static final String TICK = "com.hazemalsaleh.salati.WIDGET_TICK";
    static final String TAP = "com.hazemalsaleh.salati.WIDGET_TAP";
    static final String LOG = "log";
    private static final int GOLD = 0xFFF5C451, DIM = 0xB3FFFFFF;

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
        } else if (TAP.equals(a)) {
            tap(ctx, intent.getStringExtra("k"), intent.getStringExtra("p"));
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

        v.setOnClickPendingIntent(R.id.root, openPi(ctx));

        // the next prayer (sunrise is shown in the row but is not a prayer); the first future time of any kind sets the alarm
        JSONObject day = null, next = null;
        int nextIdx = -1, dayIdx = -1;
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
                    dayIdx = d;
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
            // the row is the prayer day, Fajr to Fajr: before the next day's first prayer it still shows the day
            // that is ending, so its Isha can be logged until then
            JSONObject row = day;
            int rowNext = nextIdx;
            if (dayIdx > 0 && firstPrayer(day, nextIdx) && days.optJSONObject(dayIdx - 1) != null) {
                row = days.optJSONObject(dayIdx - 1);
                rowNext = -1;
            }
            JSONArray items = row.optJSONArray("items");
            String k = row.optString("k");
            for (int c = 0; c < CELL.length; c++) {
                JSONObject it = items != null ? items.optJSONObject(c) : null;
                if (it == null) {
                    v.setViewVisibility(CELL[c], View.GONE);
                    continue;
                }
                String p = it.optString("p"), s = it.optString("s");
                boolean due = !"sunrise".equals(p) && it.optLong("t") <= now;
                boolean tappable = due && (s.isEmpty() || "ontime".equals(s));
                v.setViewVisibility(CELL[c], View.VISIBLE);
                v.setTextViewText(NAME[c], it.optString("n"));
                if (!s.isEmpty() && !"sunrise".equals(p)) {
                    boolean good = !"missed".equals(s) && !"excused".equals(s);
                    v.setTextViewText(TIME[c], good ? "✓" : "missed".equals(s) ? "✗" : "–");
                    v.setTextColor(TIME[c], good ? GOLD : DIM);
                } else {
                    v.setTextViewText(TIME[c], it.optString("l"));
                }
                v.setInt(CELL[c], "setBackgroundResource",
                    c == rowNext ? R.drawable.widget_cell_on : due && s.isEmpty() ? R.drawable.widget_cell_due : 0);
                v.setOnClickPendingIntent(CELL[c], tappable ? tapIntent(ctx, c, k, p) : openPi(ctx));
                String desc = it.optString("n") + " " + it.optString("l");
                if (!s.isEmpty()) desc += ", " + data.optString("done");
                else if (tappable) desc += ", " + data.optString("tap");
                v.setContentDescription(CELL[c], desc);
            }
        }
        for (int id : ids) mgr.updateAppWidget(id, v);
        schedule(ctx, tick);
    }

    private static PendingIntent openPi(Context ctx) {
        Intent open = new Intent(ctx, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent tapIntent(Context ctx, int c, String k, String p) {
        Intent i = new Intent(ctx, SalatiWidget.class).setAction(TAP).putExtra("k", k).putExtra("p", p);
        return PendingIntent.getBroadcast(ctx, 100 + c, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** True when no prayer comes before item i of the day (sunrise is not a prayer). */
    private static boolean firstPrayer(JSONObject day, int i) {
        JSONArray items = day.optJSONArray("items");
        for (int j = 0; items != null && j < i; j++) {
            JSONObject it = items.optJSONObject(j);
            if (it != null && !"sunrise".equals(it.optString("p"))) return false;
        }
        return true;
    }

    private static JSONObject find(JSONObject data, String k, String p) {
        JSONArray days = data != null ? data.optJSONArray("days") : null;
        for (int d = 0; days != null && d < days.length(); d++) {
            JSONObject dd = days.optJSONObject(d);
            if (dd == null || !k.equals(dd.optString("k"))) continue;
            JSONArray items = dd.optJSONArray("items");
            for (int j = 0; items != null && j < items.length(); j++) {
                JSONObject it = items.optJSONObject(j);
                if (it != null && p.equals(it.optString("p"))) return it;
            }
        }
        return null;
    }

    static JSONArray readLog(SharedPreferences sp) {
        try {
            return new JSONArray(sp.getString(LOG, "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    /** The new status after a tap, as the app's check circle does it, or null when a tap does nothing. */
    private static String toggled(String s) {
        return s.isEmpty() ? "ontime" : "ontime".equals(s) ? "" : null;
    }

    static void tap(Context ctx, String k, String p) {
        if (k == null || p == null || "sunrise".equals(p)) return;
        long now = System.currentTimeMillis();
        synchronized (SalatiWidget.class) {
            SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            JSONObject data = read(ctx), it = find(data, k, p);
            if (it == null || it.optLong("t") > now) return;
            String ns = toggled(it.optString("s"));
            if (ns == null) return;
            try {
                it.put("s", ns);
                JSONArray log = readLog(sp);
                log.put(new JSONObject().put("k", k).put("p", p).put("s", ns).put("at", now));
                sp.edit().putString(KEY, data.toString()).putString(LOG, log.toString()).commit();
            } catch (JSONException e) {
                return;
            }
        }
        refreshAll(ctx);
    }

    /** New data from the app, with the taps it has not collected yet laid over it (call holding the class lock). */
    static String withPending(SharedPreferences sp, String data) {
        JSONArray log = readLog(sp);
        if (log.length() == 0) return data;
        try {
            JSONObject d = new JSONObject(data);
            for (int i = 0; i < log.length(); i++) {
                JSONObject e = log.optJSONObject(i);
                JSONObject it = e != null ? find(d, e.optString("k"), e.optString("p")) : null;
                String cur = it != null ? it.optString("s") : null;
                if (cur == null) continue;
                String ns = toggled(cur);
                if (ns != null && ns.equals(e.optString("s"))) it.put("s", ns);
            }
            return d.toString();
        } catch (JSONException e) {
            return data;
        }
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
