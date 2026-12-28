package com.personalcost.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.text.TextUtils;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;

/**
 * Morning reminder for installments. A daily alarm keeps working with the app closed and only
 * notifies on the due day; days with fewer than 31 days use their last day for days 29–31.
 */
public class InstallmentReminderReceiver extends BroadcastReceiver {
    private static final String CHANNEL = "installment_reminder";
    private static final int NOTIFICATION_ID = 23;
    private static final int ALARM_REQUEST_CODE = 1;

    @Override
    public void onReceive(Context context, Intent intent) {
        if (CaptureStore.installmentReminderEnabled(context)) showDue(context);
        schedule(context); // next day
    }

    /** (Re)schedules the next morning alarm, or cancels it when reminders are disabled. */
    public static void schedule(Context context) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        PendingIntent pi = PendingIntent.getBroadcast(
                context, ALARM_REQUEST_CODE, new Intent(context, InstallmentReminderReceiver.class),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        am.cancel(pi);
        if (!CaptureStore.installmentReminderEnabled(context)) return;

        Calendar next = Calendar.getInstance();
        next.set(Calendar.HOUR_OF_DAY, CaptureStore.installmentReminderHour(context));
        next.set(Calendar.MINUTE, CaptureStore.installmentReminderMinute(context));
        next.set(Calendar.SECOND, 0);
        next.set(Calendar.MILLISECOND, 0);
        if (next.getTimeInMillis() <= System.currentTimeMillis() + 30_000) next.add(Calendar.DAY_OF_YEAR, 1);
        // Inexact-but-Doze-safe: no exact-alarm permission is required.
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.getTimeInMillis(), pi);
    }

    private static void showDue(Context context) {
        Calendar today = Calendar.getInstance();
        JSONArray items = CaptureStore.installments(context);
        List<String> due = new ArrayList<>();
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item == null || !isDue(item, today)) continue;
            String bank = item.optString("bankName", "بانک");
            String amount = item.optString("amountLabel", "");
            due.add(bank + (amount.isEmpty() ? "" : " · " + amount));
        }
        if (!due.isEmpty()) show(context, due);
    }

    private static boolean isDue(JSONObject item, Calendar today) {
        int remaining = item.optInt("remaining", 0);
        int dueDay = item.optInt("dueDay", -1);
        if (remaining <= 0 || dueDay < 1 || dueDay > 31) return false;
        int lastDay = today.getActualMaximum(Calendar.DAY_OF_MONTH);
        return today.get(Calendar.DAY_OF_MONTH) == Math.min(dueDay, lastDay);
    }

    private static void show(Context context, List<String> due) {
        if (Build.VERSION.SDK_INT >= 33
                && ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            return;
        }
        NotificationManager nm = context.getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26) {
            nm.createNotificationChannel(new NotificationChannel(CHANNEL, "یادآور قسط", NotificationManager.IMPORTANCE_DEFAULT));
        }
        PendingIntent open = PendingIntent.getActivity(
                context, NOTIFICATION_ID,
                new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        String title = due.size() == 1 ? "سررسید قسط امروز" : "سررسید " + due.size() + " قسط امروز";
        String text = TextUtils.join("، ", due);
        NotificationCompat.Builder b = new NotificationCompat.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_notify)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
                .setContentIntent(open)
                .setAutoCancel(true);
        try {
            NotificationManagerCompat.from(context).notify(NOTIFICATION_ID, b.build());
        } catch (SecurityException ignored) {
        }
    }
}
