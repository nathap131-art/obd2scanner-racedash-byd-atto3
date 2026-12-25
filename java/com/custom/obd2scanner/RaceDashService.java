package com.custom.obd2scanner;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.util.Log;

/** Keeps the process and CPU awake so recording continues with the screen off. Reads nothing itself. */
public final class RaceDashService extends Service {
    private static final String CHANNEL = "recording";
    private static final int ID = 17;
    static boolean running;
    private PowerManager.WakeLock wakeLock;

    static boolean start(Context context) {
        try {
            context.startForegroundService(new Intent(context, RaceDashService.class));
            return true;
        } catch (RuntimeException e) {
            Log.w("RaceDash", "Background recording unavailable", e);
            return false;
        }
    }

    static void stop(Context context) {
        context.stopService(new Intent(context, RaceDashService.class));
    }

    static void update(Context context, String text) {
        if (running) {
            context.getSystemService(NotificationManager.class).notify(ID, notification(context, text));
        }
    }

    private static Notification notification(Context context, String text) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL, "บันทึกทริปและการชาร์จ", NotificationManager.IMPORTANCE_LOW));
        Intent open = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        Notification.Builder builder = new Notification.Builder(context, CHANNEL)
                .setSmallIcon(android.R.drawable.stat_sys_data_bluetooth)
                .setContentTitle("RaceDash กำลังบันทึก")
                .setContentText(text)
                .setOngoing(true)
                .setOnlyAlertOnce(true);
        if (open != null) {
            builder.setContentIntent(PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        }
        return builder.build();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        Notification notification = notification(this, "เชื่อมต่อ OBD แล้ว");
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                int type = ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE;
                if (checkSelfPermission("android.permission.ACCESS_FINE_LOCATION") == PackageManager.PERMISSION_GRANTED) {
                    type |= ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION;
                }
                startForeground(ID, notification, type);
            } else {
                startForeground(ID, notification);
            }
        } catch (RuntimeException e) {
            Log.w("RaceDash", "Foreground start refused", e);
            stopSelf();
            return START_NOT_STICKY;
        }
        running = true;
        if (wakeLock == null) {
            wakeLock = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "RaceDash:recording");
            wakeLock.setReferenceCounted(false);
        }
        wakeLock.acquire(24 * 3600 * 1000L);
        return START_NOT_STICKY;
    }

    @Override
    public void onTaskRemoved(Intent intent) {
        stopSelf();
    }

    @Override
    public void onDestroy() {
        running = false;
        if (wakeLock != null && wakeLock.isHeld()) {
            wakeLock.release();
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
