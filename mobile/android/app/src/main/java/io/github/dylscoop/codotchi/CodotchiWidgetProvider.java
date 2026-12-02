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
import android.util.Base64;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The Codotchi home-screen widget: just the pet, walking left and right. It
 * never runs the game. The app saves a snapshot (mobile/src/widget.ts) with a
 * few small pictures of the pet ("poses") and a loop of frames; this plays the
 * loop in a ViewFlipper, which the launcher animates on its own. Each frame
 * places the pet by its row's weight sum, so the six pose bitmaps are sent
 * once and shared by every frame. A tap opens the app.
 */
public class CodotchiWidgetProvider extends AppWidgetProvider {

    static final String PREFS = "codotchi_widget";
    static final String KEY_SNAPSHOT = "snapshot";
    /** The snapshot shape this widget understands (WidgetSnapshot.v). */
    static final int SNAPSHOT_VERSION = 2;

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        RemoteViews views = render(context);
        for (int id : ids) {
            manager.updateAppWidget(id, views);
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
        views.setOnClickPendingIntent(R.id.widget_root, openApp(context));
        views.removeAllViews(R.id.widget_flipper);

        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        JSONObject snap = null;
        try {
            String raw = prefs.getString(KEY_SNAPSHOT, null);
            if (raw != null) snap = new JSONObject(raw);
        } catch (Exception ignored) { /* treat as no snapshot */ }

        if (snap == null || snap.optInt("v") != SNAPSHOT_VERSION || !snap.optBoolean("hasPet")) {
            showStill(views, null);
            views.setViewVisibility(R.id.widget_hint, View.VISIBLE);
            views.setContentDescription(R.id.widget_root, "Codotchi: tap to hatch your pet");
            return views;
        }
        views.setViewVisibility(R.id.widget_hint, View.GONE);
        views.setContentDescription(R.id.widget_root,
                snap.optString("name", "Codotchi") + ": " + snap.optString("status"));

        Bitmap[] poses = decodePoses(snap.optJSONArray("poses"));
        JSONArray frames = snap.optJSONArray("frames");
        if (poses == null || frames == null || frames.length() == 0) {
            // An egg, a dead pet, or no poses: the stage picture, standing still.
            showStill(views, decodeDataUrl(snap.optString("sprite", "")));
            return views;
        }

        views.setViewVisibility(R.id.widget_still, View.GONE);
        views.setViewVisibility(R.id.widget_flipper, View.VISIBLE);
        views.setInt(R.id.widget_flipper, "setFlipInterval", Math.max(100, snap.optInt("flipMs", 300)));
        for (int i = 0; i < frames.length(); i++) {
            JSONObject frame = frames.optJSONObject(i);
            if (frame == null) continue;
            int pose = frame.optInt("pose", 0);
            if (pose < 0 || pose >= poses.length) continue;
            views.addView(R.id.widget_flipper, frameView(context, poses[pose], frame.optDouble("x", 0.5)));
        }
        return views;
    }

    /**
     * One frame: a spacer (weight 1) and the pet. The row's weight sum decides
     * how much of the free width the spacer takes, so the pet stands at
     * {@code x} of the way across (0 = left edge, 1 = right edge).
     */
    private static RemoteViews frameView(Context context, Bitmap pose, double x) {
        RemoteViews frame = new RemoteViews(context.getPackageName(), R.layout.codotchi_widget_frame);
        frame.setImageViewBitmap(R.id.widget_frame_pet, pose);
        float f = (float) Math.max(0.0, Math.min(1.0, x));
        frame.setFloat(R.id.widget_frame_row, "setWeightSum", f <= 0.001f ? 1_000_000f : 1f / f);
        return frame;
    }

    /** Show one picture in the middle (or the app icon), with no walking. */
    private static void showStill(RemoteViews views, Bitmap picture) {
        views.setViewVisibility(R.id.widget_flipper, View.GONE);
        views.setViewVisibility(R.id.widget_still, View.VISIBLE);
        if (picture != null) {
            views.setImageViewBitmap(R.id.widget_still, picture);
        } else {
            views.setImageViewResource(R.id.widget_still, R.drawable.ic_codotchi_foreground);
        }
    }

    /** All the pose bitmaps, or null if any is missing (the frames index into them). */
    private static Bitmap[] decodePoses(JSONArray urls) {
        if (urls == null || urls.length() == 0) return null;
        Bitmap[] out = new Bitmap[urls.length()];
        for (int i = 0; i < urls.length(); i++) {
            out[i] = decodeDataUrl(urls.optString(i, ""));
            if (out[i] == null) return null;
        }
        return out;
    }

    /** Open the app. */
    private static PendingIntent openApp(Context context) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(context, 0, intent,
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
