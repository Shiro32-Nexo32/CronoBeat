package com.cronobeat.app;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Plugin nativo de auto-actualización directa (mismo enfoque PackageInstaller que SmartDrive).
 * Descarga el APK en streaming dentro de una sesión de instalación y lanza la confirmación
 * nativa de Android para actualizar encima sin perder perfiles ni catálogo.
 */
@CapacitorPlugin(name = "InAppUpdater")
public class InAppUpdaterPlugin extends Plugin {
    public static final String ACTION_STATUS = "com.cronobeat.app.UPDATE_STATUS";

    @PluginMethod
    public void getInstalledVersion(PluginCall call) {
        try {
            PackageInfo info = getContext().getPackageManager()
                .getPackageInfo(getContext().getPackageName(), 0);
            JSObject ret = new JSObject();
            ret.put("versionName", info.versionName != null ? info.versionName : "0.0.0");
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("No se pudo leer la versión instalada.", e);
        }
    }

    @PluginMethod
    public void installApk(PluginCall call) {
        String apkUrl = call.getString("url");
        if (apkUrl == null || apkUrl.trim().isEmpty()) {
            call.reject("Falta la URL de descarga del APK.");
            return;
        }

        final Context app = getContext().getApplicationContext();
        final String targetUrl = apkUrl.trim();

        new Thread(() -> {
            PackageInstaller installer = app.getPackageManager().getPackageInstaller();
            int sessionId = -1;
            HttpURLConnection connection = null;

            try {
                // Seguir redirecciones de GitHub Releases (302 -> release-assets.githubusercontent.com)
                URL url = new URL(targetUrl);
                for (int redirects = 0; redirects < 5; redirects++) {
                    connection = (HttpURLConnection) url.openConnection();
                    connection.setInstanceFollowRedirects(false);
                    connection.setConnectTimeout(12_000);
                    connection.setReadTimeout(45_000);
                    connection.setRequestProperty("Accept", "application/octet-stream");
                    int code = connection.getResponseCode();
                    if (code == HttpURLConnection.HTTP_MOVED_TEMP
                        || code == HttpURLConnection.HTTP_MOVED_PERM
                        || code == HttpURLConnection.HTTP_SEE_OTHER
                        || code == 307
                        || code == 308) {
                        String loc = connection.getHeaderField("Location");
                        connection.disconnect();
                        if (loc == null) throw new Exception("Redirección sin destino.");
                        url = new URL(loc);
                        continue;
                    }
                    if (code < 200 || code >= 300) {
                        throw new Exception("Error HTTP " + code + " al descargar la actualización.");
                    }
                    break;
                }

                long totalBytes = connection != null ? connection.getContentLengthLong() : -1L;

                PackageInstaller.SessionParams params =
                    new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                params.setAppPackageName(app.getPackageName());
                if (totalBytes > 0) {
                    params.setSize(totalBytes);
                }

                sessionId = installer.createSession(params);
                PackageInstaller.Session session = installer.openSession(sessionId);

                try (InputStream input = connection.getInputStream();
                     OutputStream out = session.openWrite("update.apk", 0, totalBytes > 0 ? totalBytes : -1)) {
                    byte[] buffer = new byte[16 * 1024];
                    long copied = 0;
                    int lastPercent = -1;
                    int read;
                    while ((read = input.read(buffer)) != -1) {
                        out.write(buffer, 0, read);
                        copied += read;
                        if (totalBytes > 0) {
                            int pct = (int) Math.min(100, (copied * 100L) / totalBytes);
                            if (pct != lastPercent) {
                                lastPercent = pct;
                                emitProgress(pct);
                            }
                        }
                    }
                    session.fsync(out);
                }

                int flags = PendingIntent.FLAG_UPDATE_CURRENT;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    flags |= PendingIntent.FLAG_MUTABLE;
                }

                Intent statusIntent = new Intent(ACTION_STATUS);
                statusIntent.setPackage(app.getPackageName());
                PendingIntent statusPending = PendingIntent.getBroadcast(app, 0, statusIntent, flags);

                session.commit(statusPending.getIntentSender());
                session.close();

                emitProgress(100);
                JSObject result = new JSObject();
                result.put("started", true);
                new Handler(Looper.getMainLooper()).post(() -> call.resolve(result));
            } catch (Exception e) {
                if (sessionId != -1) {
                    try { installer.abandonSession(sessionId); } catch (Exception ignored) {}
                }
                final String message = e.getMessage() != null ? e.getMessage() : "Error al descargar la actualización.";
                new Handler(Looper.getMainLooper()).post(() -> call.reject(message, e));
            } finally {
                if (connection != null) {
                    connection.disconnect();
                }
            }
        }).start();
    }

    private void emitProgress(int percent) {
        JSObject data = new JSObject();
        data.put("percent", percent);
        new Handler(Looper.getMainLooper()).post(() -> notifyListeners("progress", data));
    }
}
