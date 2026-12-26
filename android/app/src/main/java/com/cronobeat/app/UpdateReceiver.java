package com.cronobeat.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Build;
import android.widget.Toast;

/**
 * Recibe el resultado de la sesión de instalación directa de PackageInstaller
 * (igual que SmartDrive): abre la pantalla de confirmación de Android sobre la app.
 */
public class UpdateReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        int status = intent.getIntExtra(
            PackageInstaller.EXTRA_STATUS,
            PackageInstaller.STATUS_FAILURE
        );

        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirmIntent;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                confirmIntent = intent.getParcelableExtra(Intent.EXTRA_INTENT, Intent.class);
            } else {
                confirmIntent = intent.getParcelableExtra(Intent.EXTRA_INTENT);
            }
            if (confirmIntent != null) {
                try {
                    confirmIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    context.startActivity(confirmIntent);
                } catch (Exception e) {
                    Toast.makeText(
                        context,
                        "No se pudo abrir el instalador de actualización.",
                        Toast.LENGTH_LONG
                    ).show();
                }
            }
        } else if (status == PackageInstaller.STATUS_SUCCESS) {
            // La app se reemplaza por la nueva versión manteniendo todos los datos.
        } else {
            String msg = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
            Toast.makeText(
                context,
                "Error al instalar la actualización: " + (msg != null ? msg : status),
                Toast.LENGTH_LONG
            ).show();
        }
    }
}
