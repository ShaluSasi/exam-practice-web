package com.noveltra.vijayeemantra;

import android.content.res.Configuration;
import android.graphics.Color;
import android.view.View;
import android.view.Window;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Colours the area behind the status and navigation bars like the page (src/lib/theme.ts): the student can pick
 * a theme other than the phone's. Until the page says, Android uses the phone's theme (values/ and values-night/).
 */
@CapacitorPlugin(name = "SystemBarTheme")
public class SystemBarThemePlugin extends Plugin {

    private Integer background = null;
    private boolean dark = false;

    @PluginMethod
    public void set(PluginCall call) {
        int color;
        try {
            color = Color.parseColor(call.getString("background", ""));
        } catch (RuntimeException e) {
            call.reject("Invalid colour");
            return;
        }
        boolean isDark = Boolean.TRUE.equals(call.getBoolean("dark", false));
        getBridge().executeOnMainThread(() -> {
            background = color;
            dark = isDark;
            apply();
            call.resolve();
        });
    }

    /** Capacitor's own SystemBars goes back to the phone's theme on every configuration change: apply ours after it. */
    @Override
    protected void handleOnConfigurationChanged(Configuration newConfig) {
        super.handleOnConfigurationChanged(newConfig);
        getActivity().getWindow().getDecorView().post(this::apply);
    }

    private void apply() {
        if (background == null) return;
        Window window = getActivity().getWindow();
        View decor = window.getDecorView();
        decor.setBackgroundColor(background);
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(window, decor);
        bars.setAppearanceLightStatusBars(!dark);
        bars.setAppearanceLightNavigationBars(!dark);
    }
}
