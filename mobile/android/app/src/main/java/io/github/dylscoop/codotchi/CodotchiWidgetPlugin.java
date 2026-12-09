package io.github.dylscoop.codotchi;

import android.content.Context;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * JS → widget bridge: `CodotchiWidget.update({ snapshot })` stores the
 * snapshot (mobile/src/widget.ts) and redraws every Codotchi widget.
 */
@CapacitorPlugin(name = "CodotchiWidget")
public class CodotchiWidgetPlugin extends Plugin {

    @PluginMethod
    public void update(PluginCall call) {
        String snapshot = call.getString("snapshot");
        if (snapshot == null) {
            call.reject("snapshot is required");
            return;
        }
        Context context = getContext();
        context.getSharedPreferences(CodotchiWidgetProvider.PREFS, Context.MODE_PRIVATE)
                .edit()
                .putString(CodotchiWidgetProvider.KEY_SNAPSHOT, snapshot)
                .apply();
        CodotchiWidgetProvider.refreshAll(context);
        call.resolve();
    }
}
