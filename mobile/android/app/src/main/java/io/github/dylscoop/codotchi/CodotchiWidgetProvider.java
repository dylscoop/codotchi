package io.github.dylscoop.codotchi;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.util.Base64;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.DateFormat;
import java.util.Date;

/**
 * The Codotchi home-screen widget. It never runs the game: it draws the
 * snapshot the app saves (mobile/src/widget.ts) and its buttons open the app
 * with an action URL, which the app runs through the shared command router.
 */
public class CodotchiWidgetProvider extends AppWidgetProvider {

    static final String PREFS = "codotchi_widget";
    static final String KEY_SNAPSHOT = "snapshot";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) {
            manager.updateAppWidget(id, render(context));
        }
    }

    /** Redraw every Codotchi widget (after the app saves a new snapshot). */
    static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, CodotchiWidgetProvider.class));
        if (ids.length == 0) return;
        RemoteViews views = render(context);
        for (int id : ids) {
            manager.updateAppWidget(id, views);
        }
    }

    static RemoteViews render(Context context) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.codotchi_widget);
        views.setOnClickPendingIntent(R.id.widget_root, openApp(context, null, 0));
        views.setOnClickPendingIntent(R.id.widget_feed, openApp(context, "feed", 1));
        views.setOnClickPendingIntent(R.id.widget_pat, openApp(context, "pat", 2));
        views.setOnClickPendingIntent(R.id.widget_clean, openApp(context, "clean", 3));

        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        JSONObject snap = null;
        try {
            String raw = prefs.getString(KEY_SNAPSHOT, null);
            if (raw != null) snap = new JSONObject(raw);
        } catch (Exception ignored) { /* treat as no snapshot */ }

        if (snap == null || snap.optInt("v") != 1 || !snap.optBoolean("hasPet")) {
            views.setTextViewText(R.id.widget_name, "Codotchi");
            views.setTextViewText(R.id.widget_status, "Tap to hatch your pet");
            views.setViewVisibility(R.id.widget_stats, View.GONE);
            views.setViewVisibility(R.id.widget_buttons, View.GONE);
            views.setImageViewResource(R.id.widget_sprite, R.drawable.ic_codotchi_foreground);
            return views;
        }

        boolean alive = snap.optBoolean("alive", true);
        // While the app is closed, show the latest projected point already reached.
        JSONObject shown = currentPoint(snap, System.currentTimeMillis());
        String when = shown == snap
                ? DateFormat.getTimeInstance(DateFormat.SHORT).format(new Date(snap.optLong("savedAt")))
                : "est. " + DateFormat.getTimeInstance(DateFormat.SHORT).format(new Date(shown.optLong("at")));
        views.setTextViewText(R.id.widget_name, snap.optString("name", "Codotchi"));
        views.setTextViewText(R.id.widget_status, shown.optString("status") + " · " + when);
        views.setViewVisibility(R.id.widget_stats, View.VISIBLE);
        views.setViewVisibility(R.id.widget_buttons, alive ? View.VISIBLE : View.GONE);
        views.setProgressBar(R.id.widget_hunger, 100, shown.optInt("hunger"), false);
        views.setProgressBar(R.id.widget_happiness, 100, shown.optInt("happiness"), false);
        views.setProgressBar(R.id.widget_energy, 100, shown.optInt("energy"), false);
        views.setProgressBar(R.id.widget_health, 100, shown.optInt("health"), false);

        Bitmap sprite = decodeDataUrl(snap.optString("sprite", ""));
        if (sprite != null) {
            views.setImageViewBitmap(R.id.widget_sprite, sprite);
        } else {
            views.setImageViewResource(R.id.widget_sprite, R.drawable.ic_codotchi_foreground);
        }
        return views;
    }

    /** The last timeline point at or before {@code now}, or the snapshot itself (the saved stats). */
    static JSONObject currentPoint(JSONObject snap, long now) {
        JSONArray timeline = snap.optJSONArray("timeline");
        JSONObject best = snap;
        if (timeline == null) return best;
        for (int i = 0; i < timeline.length(); i++) {
            JSONObject point = timeline.optJSONObject(i);
            if (point == null || point.optLong("at", Long.MAX_VALUE) > now) break;
            best = point;
        }
        return best;
    }

    /** Open the app, optionally with a widget action (io.github.dylscoop.codotchi://widget/<action>). */
    private static PendingIntent openApp(Context context, String action, int requestCode) {
        Intent intent = new Intent(context, MainActivity.class);
        if (action != null) {
            intent.setAction(Intent.ACTION_VIEW);
            intent.setData(Uri.parse(context.getString(R.string.custom_url_scheme) + "://widget/" + action));
        }
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(context, requestCode, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static Bitmap decodeDataUrl(String dataUrl) {
        int comma = dataUrl.indexOf(',');
        if (!dataUrl.startsWith("data:image/") || comma < 0) return null;
        try {
            byte[] bytes = Base64.decode(dataUrl.substring(comma + 1), Base64.DEFAULT);
            return BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }
}
