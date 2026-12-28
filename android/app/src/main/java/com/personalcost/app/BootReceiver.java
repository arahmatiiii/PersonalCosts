package com.personalcost.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** After a reboot or app update: re-arm the daily and installment reminder alarms. */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        ReminderReceiver.schedule(context);
        InstallmentReminderReceiver.schedule(context);
    }
}
