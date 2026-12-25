package com.custom.obd2scanner;

import android.app.AlertDialog;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothManager;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.ColorStateList;
import android.content.res.Configuration;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.database.sqlite.SQLiteException;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.text.TextUtils;
import android.util.Log;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import androidx.activity.ComponentActivity;
import androidx.lifecycle.ViewModelProvider;
import com.custom.obd2scanner.RaceDashHistory;
import java.io.IOException;
import java.io.OutputStream;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.function.BooleanSupplier;
import kotlinx.coroutines.Job;
public final class RaceDashActivity extends ComponentActivity {
    private static final int CHARGE = 1;
    private static final int DEVICE_PERMISSION = 10;
    private static final int DRIVE = 0;
    private static final String EMPTY = "—";
    private static final int EXPORT = 20;
    private static final int GPS_PERMISSION = 11;
    private static final int HISTORY = 2;
    private static final long STALE_NANOS = 8000000000L;
    private static final int NOTIFY_PERMISSION = 12;
    /** Atto 3 motor peak. */
    private static final float FULL_SCALE_KW = 150.0f;
    /** In the background, stop talking to a parked car after this long so the 12 V battery is not drained. */
    private static final long IDLE_STOP_MS = 30 * 60 * 1000L;
    private static final int TOOLS = 3;
    /** Opened from the tools tab; it has no tab of its own. */
    private static final int BATTERY = 4;
    private int accent;
    private boolean visible;
    private boolean serviceWanted;
    private boolean screenHeld;
    private boolean wifiTried;
    private RaceCockpitView cockpit;
    private boolean cockpitClosed;
    private boolean cockpitShown;
    private boolean idleStopped;
    private long activeAt;
    private String noticeText = "";
    private SharedPreferences ui;
    private Field connectJobField;
    private RaceDashHealth health;
    private LinearLayout healthBody;
    private TextView healthStatus;
    private TextView chargeTimes;
    private boolean modulesShown;
    private int background;
    private TextView battery;
    private TextView batteryNote;
    private LinearLayout body;
    private int currentTab;
    private LinearLayout devices;
    private Method gpsSpeedMethod;
    private boolean hadConnection;
    private RaceDashHistory history;
    private int ink;
    private long lastObservedSample;
    private Field lastSampleField;
    private long latestGoodSample;
    private int line;
    private RaceDashMeter meter;
    private TextView meterLabel;
    private TextView meterNumber;
    private TextView metricA;
    private TextView metricB;
    private TextView metricC;
    private TextView metricD;
    private Obd2ViewModel model;
    private int muted;
    private LinearLayout navigation;
    private int panel;
    private String pendingCsv;
    private TextView power;
    private long retryAt;
    private int retryCount;
    private LinearLayout root;
    private boolean scanAfterPermission;
    private TextView scanResults;
    private TextView scanStatus;
    private boolean showingTools;
    private List<ScannedDevice> shownDevices;
    private ScanState shownScan;
    private TextView speed;
    private TextView status;
    private TextView toolStatus;
    private boolean userDisconnected;
    private int warning;
    private String wifiHost;
    private int wifiPort;
    private static final String[] TABS = {"ขับขี่", "ชาร์จ", "ประวัติ", "เครื่องมือ"};
    private static final Locale THAI = Locale.forLanguageTag("th-TH");
    private static final int[] RETRY_DELAYS = {3000, 8000, 15000, 30000, 60000, 60000, 60000, 60000, 60000, 60000};
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable ticker = new Runnable() { // from class: com.custom.obd2scanner.RaceDashActivity.1
        @Override // java.lang.Runnable
        public void run() {
            RaceDashActivity.this.updateReadouts();
            if (RaceDashActivity.this.visible || RaceDashActivity.this.serviceWanted) {
                RaceDashActivity.this.handler.postDelayed(this, RaceDashActivity.this.visible ? 350L : 1000L);
            }
        }
    };
    protected void onCreate(Bundle bundle) {
        super.onCreate(bundle);
        this.model = new ViewModelProvider(this).get(Obd2ViewModel.class);
        this.history = RaceDashHistory.get(this);
        this.ui = getSharedPreferences("racedash_ui", 0);
        SharedPreferences wifi = getSharedPreferences("obd_wifi", 0);
        this.wifiHost = this.ui.getBoolean("last_wifi", false) ? wifi.getString("host", null) : null;
        this.wifiPort = wifi.getInt("port", 35000);
        this.health = new RaceDashHealth(this.model, new Runnable() {
            @Override
            public void run() {
                renderHealth();
            }
        });
        try {
            Field declaredField = Obd2ViewModel.class.getDeclaredField("lastSampleNs");
            this.lastSampleField = declaredField;
            declaredField.setAccessible(true);
            this.connectJobField = Obd2ViewModel.class.getDeclaredField("connectJob");
            this.connectJobField.setAccessible(true);
            Method declaredMethod = Obd2ViewModel.class.getDeclaredMethod("currentGpsSpeed", new Class[0]);
            this.gpsSpeedMethod = declaredMethod;
            declaredMethod.setAccessible(true);
        } catch (ReflectiveOperationException unused) {
            Log.w("RaceDash", "Some OBD sample metadata is unavailable");
        }
        if (bundle != null) {
            this.currentTab = bundle.getInt("tab", 0);
            this.cockpitClosed = bundle.getBoolean("cockpitClosed");
            this.pendingCsv = bundle.getString("csv");
            this.userDisconnected = bundle.getBoolean("userDisconnected");
        }
        applyPalette();
        buildShell();
        show(this.currentTab);
    }

    @Override
    protected void onStart() {
        super.onStart();
        this.visible = true;
        if (this.idleStopped) {
            this.idleStopped = false;
            this.userDisconnected = false;
            this.hadConnection = true;
            this.retryCount = 0;
            this.retryAt = SystemClock.elapsedRealtime();
        }
        if (!this.userDisconnected) {
            if (this.wifiHost != null && !state().getConnected()) {
                this.model.refreshPairedDevices();
                if (!this.wifiTried) {
                    this.wifiTried = true;
                    this.model.connectWifi(this.wifiHost, this.wifiPort);
                }
            } else {
                this.model.onPermissionsResult();
            }
        }
        this.handler.removeCallbacks(this.ticker);
        this.handler.post(this.ticker);
    }

    @Override
    protected void onStop() {
        this.visible = false;
        if (!this.serviceWanted) {
            this.handler.removeCallbacks(this.ticker);
        }
        this.model.saveSession();
        this.model.checkpointTrip();
        this.history.checkpoint();
        super.onStop();
    }

    /** Leaving with Back keeps recording; otherwise older Android versions would close the connection. */
    @Override
    public void onBackPressed() {
        if (this.currentTab == BATTERY) {
            show(TOOLS);
        } else if (RaceDashService.running) {
            moveTaskToBack(true);
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        this.handler.removeCallbacks(this.ticker);
        this.health.cancel();
        if (!isChangingConfigurations()) {
            this.history.finish();
            RaceDashService.stop(this);
        }
        super.onDestroy();
    }

    protected void onSaveInstanceState(Bundle bundle) {
        bundle.putInt("tab", this.currentTab);
        bundle.putBoolean("cockpitClosed", this.cockpitClosed);
        bundle.putBoolean("userDisconnected", this.userDisconnected);
        bundle.putString("csv", this.pendingCsv);
        super.onSaveInstanceState(bundle);
    }

    private void applyPalette() {
        boolean z = (getResources().getConfiguration().uiMode & 48) == 32;
        this.background = z ? -15526125 : -855832;
        this.ink = z ? -1117729 : -15129314;
        this.muted = z ? -5918043 : -11509674;
        this.line = z ? -12892612 : -2630961;
        this.panel = z ? -14669536 : -1578018;
        this.accent = z ? -3739513 : -12425941;
        this.warning = z ? -12413 : -8301551;
        getWindow().setStatusBarColor(this.background);
        getWindow().setNavigationBarColor(this.background);
        getWindow().getDecorView().setSystemUiVisibility(z ? 0 : 8208);
    }
    private void buildShell() {
        LinearLayout column = column();
        this.root = column;
        column.setBackgroundColor(this.background);
        LinearLayout row = row();
        row.setGravity(16);
        row.setPadding(dp(20.0f), dp(14.0f), dp(20.0f), dp(12.0f));
        LinearLayout column2 = column();
        column2.addView(label("RaceDash", 24, this.ink, true));
        column2.addView(label("BYD Atto 3", 12, this.muted, false));
        row.addView(column2, weighted());
        TextView label = label("ยังไม่เชื่อมต่อ OBD", 13, this.muted, true);
        this.status = label;
        label.setGravity(8388613);
        row.addView(this.status);
        this.root.addView(row);
        divider(this.root);
        ScrollView scrollView = new ScrollView(this);
        scrollView.setFillViewport(true);
        LinearLayout column3 = column();
        this.body = column3;
        column3.setPadding(dp(20.0f), dp(15.0f), dp(20.0f), dp(20.0f));
        scrollView.addView(this.body);
        this.root.addView(scrollView, new LinearLayout.LayoutParams(-1, 0, 1.0f));
        divider(this.root);
        LinearLayout row2 = row();
        this.navigation = row2;
        row2.setPadding(dp(8.0f), dp(6.0f), dp(8.0f), dp(6.0f));
        for (int n = 0; n < TABS.length; n++) {
            final int tab = n;
            this.navigation.addView(button(TABS[n], new Runnable() {
                @Override
                public void run() {
                    if (tab == DRIVE) {
                        cockpitClosed = false;
                    }
                    show(tab);
                }
            }), weighted());
        }
        this.root.addView(this.navigation);
        this.cockpit = new RaceCockpitView(this, new Runnable() {
            @Override
            public void run() {
                cockpitClosed = true;
                show(DRIVE);
            }
        });
        setContentView(this.root);
    }
    public void show(int i) {
        String[] strArr;
        this.currentTab = i;
        this.body.removeAllViews();
        if (this.body.getParent() instanceof ScrollView) {
            ((ScrollView) this.body.getParent()).scrollTo(0, 0);
        }
        this.meter = null;
        this.showingTools = false;
        int i2 = 0;
        while (true) {
            strArr = TABS;
            if (i2 >= strArr.length) {
                break;
            }
            Button button = (Button) this.navigation.getChildAt(i2);
            boolean selected = i2 == (i == BATTERY ? TOOLS : i);
            button.setSelected(selected);
            button.setBackground(touch(selected ? this.panel : this.background, 12));
            button.setTextColor(selected ? this.accent : this.muted);
            i2 += CHARGE;
        }
        this.body.addView(label(i == BATTERY ? "สุขภาพแบต" : strArr[i], 23, this.ink, true));
        space(this.body, 14);
        this.chargeTimes = null;
        this.healthBody = null;
        if (i == 0 || i == CHARGE) {
            if (i == DRIVE && landscape()) {
                this.body.addView(button("เปิดหน้าปัด Race Dash", new Runnable() {
                    @Override
                    public void run() {
                        cockpitClosed = false;
                        show(DRIVE);
                    }
                }));
                space(this.body, 12);
            }
            buildDashboard(i == CHARGE);
        } else if (i == BATTERY) {
            buildHealth();
        } else if (i == HISTORY) {
            buildHistory();
        } else if (i == TOOLS) {
            buildTools();
        } else {
            throw new IllegalArgumentException("Unknown screen");
        }
        placeCockpit();
        updateReadouts();
    }
    private boolean landscape() {
        return getResources().getConfiguration().orientation == Configuration.ORIENTATION_LANDSCAPE;
    }

    /** On a landscape display the drive tab is the full-screen dashboard until the driver closes it. */
    private void placeCockpit() {
        boolean wanted = this.currentTab == DRIVE && landscape() && !this.cockpitClosed;
        if (wanted == this.cockpitShown) {
            return;
        }
        this.cockpitShown = wanted;
        setContentView(wanted ? this.cockpit : this.root);
        if (wanted) {
            getWindow().setStatusBarColor(RaceCockpitView.TOP);
            getWindow().setNavigationBarColor(RaceCockpitView.BOTTOM);
            getWindow().getDecorView().setSystemUiVisibility(0);
        } else {
            applyPalette();
        }
    }

    @Override
    public void onConfigurationChanged(Configuration configuration) {
        super.onConfigurationChanged(configuration);
        if (this.currentTab == DRIVE) {
            show(DRIVE);
        }
    }

    private void buildDashboard(boolean z) {
        LinearLayout row = row();
        row.setGravity(80);
        LinearLayout column = column();
        column.addView(label(z ? "กำลังชาร์จ · kW" : "ความเร็ว · km/h", 14, this.muted, false));
        TextView label = label(EMPTY, 76, this.ink, true);
        this.speed = label;
        label.setTypeface(Typeface.create("sans-serif-condensed", CHARGE));
        this.speed.setIncludeFontPadding(false);
        this.speed.setMaxLines(CHARGE);
        this.speed.setAutoSizeTextTypeUniformWithConfiguration(37, 76, 1, 2);
        column.addView(this.speed, new LinearLayout.LayoutParams(-1, dp(94.0f)));
        TextView label2 = label("", 13, this.muted, false);
        this.power = label2;
        column.addView(label2);
        row.addView(column, weighted());
        LinearLayout column2 = column();
        column2.setPadding(dp(13.0f), dp(7.0f), dp(11.0f), dp(8.0f));
        column2.setBackground(shape(this.panel, 12));
        column2.addView(label("แบตเตอรี่", 13, this.muted, false));
        TextView label3 = label(EMPTY, 31, this.accent, true);
        this.battery = label3;
        label3.setSingleLine(true);
        label3.setMinWidth(dp(60.0f));
        column2.addView(label3);
        TextView label4 = label("", 12, this.muted, false);
        this.batteryNote = label4;
        column2.addView(label4);
        row.addView(column2);
        this.body.addView(row);
        space(this.body, 17);
        LinearLayout column3 = column();
        column3.setBackground(shape(this.panel, 14));
        column3.setPadding(dp(13.0f), dp(11.0f), dp(13.0f), dp(11.0f));
        LinearLayout row2 = row();
        TextView label5 = label(z ? "ระดับแบตเตอรี่" : "กำลังแบตเตอรี่", 14, this.ink, true);
        this.meterLabel = label5;
        row2.addView(label5, weighted());
        TextView label6 = label(EMPTY, 14, this.accent, true);
        this.meterNumber = label6;
        row2.addView(label6);
        column3.addView(row2);
        space(column3, 9);
        RaceDashMeter raceDashMeter = new RaceDashMeter(this, this.line, this.accent, this.muted, !z);
        this.meter = raceDashMeter;
        column3.addView(raceDashMeter, new LinearLayout.LayoutParams(-1, dp(8.0f)));
        space(column3, 6);
        LinearLayout row3 = row();
        row3.addView(label(z ? "0%" : "คืนพลังงาน", 12, this.muted, false), weighted());
        row3.addView(label(z ? "100%" : "ใช้พลังงาน", 12, this.muted, false));
        column3.addView(row3);
        this.body.addView(column3);
        space(this.body, 14);
        LinearLayout row4 = row();
        this.metricA = addMetric(row4, z ? "พลังงานที่ชาร์จ" : "ระยะทางสะสม");
        this.metricB = addMetric(row4, z ? "ค่าไฟโดยประมาณ" : "ใช้พลังงานเฉลี่ย");
        this.body.addView(row4);
        space(this.body, 12);
        divider(this.body);
        space(this.body, 10);
        LinearLayout row5 = row();
        this.metricC = addMetric(row5, "อุณหภูมิแบต");
        this.metricD = addMetric(row5, z ? "แรงดันแพ็ก" : "แบต 12 V");
        this.body.addView(row5);
        if (z) {
            space(this.body, 12);
            divider(this.body);
            space(this.body, 10);
            this.body.addView(label("เวลาชาร์จโดยประมาณ", 12, this.muted, false));
            this.chargeTimes = label(EMPTY, 17, this.ink, true);
            this.body.addView(this.chargeTimes);
            this.body.addView(label("คิดจากกำลังชาร์จตอนนี้ ช่วงใกล้เต็มจะช้ากว่านี้", 12, this.muted, false));
        }
    }

    private TextView addMetric(LinearLayout linearLayout, String str) {
        LinearLayout column = column();
        column.setPadding(0, 0, dp(8.0f), 0);
        column.addView(label(str, 12, this.muted, false));
        TextView label = label(EMPTY, 17, this.ink, true);
        column.addView(label);
        linearLayout.addView(column, weighted());
        return label;
    }

    private void buildHistory() {
        Double distance;
        String str;
        this.model.checkpointTrip();
        this.history.checkpoint();
        List<RaceDashHistory.Entry> entries = this.history.entries(80);
        int i = 5;
        if (entries.isEmpty()) {
            this.body.addView(label("ยังไม่มีประวัติ", 19, this.ink, true));
            space(this.body, 5);
            this.body.addView(label("เชื่อมต่อ OBD แล้วขับหรือชาร์จเพื่อบันทึกข้อมูล", 15, this.muted, false));
            return;
        }
        this.body.addView(button("ส่งออกประวัติ CSV", new Runnable() { // from class: com.custom.obd2scanner.RaceDashActivity$$ExternalSyntheticLambda17
            @Override // java.lang.Runnable
            public final void run() {
                RaceDashActivity.this.m104lambda$1$comcustomobd2scannerRaceDashActivity();
            }
        }));
        Locale locale = THAI;
        SimpleDateFormat simpleDateFormat = new SimpleDateFormat("d MMMM yyyy", locale);
        SimpleDateFormat simpleDateFormat2 = new SimpleDateFormat("HH:mm", locale);
        String str2 = "";
        for (final RaceDashHistory.Entry entry : entries) {
            Date date = new Date(entry.started);
            String format = simpleDateFormat.format(date);
            if (!format.equals(str2)) {
                space(this.body, 12);
                this.body.addView(label(format, 13, this.muted, true));
                space(this.body, i);
                str2 = format;
            }
            LinearLayout row = row();
            row.setPadding(dp(11.0f), dp(10.0f), dp(11.0f), dp(10.0f));
            row.setGravity(16);
            row.setBackground(touch(this.panel, 10));
            row.setFocusable(true);
            row.setOnClickListener(new View.OnClickListener() { // from class: com.custom.obd2scanner.RaceDashActivity$$ExternalSyntheticLambda18
                @Override // android.view.View.OnClickListener
                public final void onClick(View view) {
                    RaceDashActivity.this.m111lambda$2$comcustomobd2scannerRaceDashActivity(entry, view);
                }
            });
            LinearLayout column = column();
            column.addView(label((entry.charge ? "ชาร์จ" : "ขับขี่") + " · " + simpleDateFormat2.format(date), 15, this.ink, true));
            column.addView(label(entry.charge ? format(entry.socStart, 0, "%") + " → " + format(entry.socEnd, 0, "%") : format((entry.charge || entry.energy == null || entry.distance.doubleValue() <= 0.0d) ? null : Double.valueOf((entry.energy.doubleValue() * 100.0d) / entry.distance.doubleValue()), CHARGE, " kWh/100 km"), 12, this.muted, false));
            row.addView(column, weighted());
            if (entry.charge) {
                distance = entry.energy;
                str = " kWh";
            } else {
                distance = entry.distance;
                str = " km";
            }
            row.addView(label(format(distance, CHARGE, str), 15, this.accent, true));
            this.body.addView(row);
            space(this.body, 5);
            i = 5;
        }
    }
    public /* synthetic */ void m104lambda$1$comcustomobd2scannerRaceDashActivity() {
        export("RaceDash-History.csv", this.history.csv());
    }
    public /* synthetic */ void m111lambda$2$comcustomobd2scannerRaceDashActivity(RaceDashHistory.Entry entry, View view) {
        showEntry(entry);
    }

    private void showEntry(RaceDashHistory.Entry entry) {
        String str;
        String str2 = "ระยะเวลา " + Math.max(0L, (entry.ended - entry.started) / 60000) + " นาที\nแบตเตอรี่  " + format(entry.socStart, 0, "%") + " → " + format(entry.socEnd, 0, "%") + "\nพลังงาน  " + format(entry.energy, HISTORY, " kWh");
        if (entry.charge) {
            str = str2 + "\nกำลังชาร์จสูงสุด  " + format(entry.peak, CHARGE, " kW") + "\nค่าไฟโดยประมาณ  " + format(entry.cost, 2, " บาท");
        } else {
            str = str2 + "\nระยะทาง  " + format(entry.distance, 2, " km");
        }
        dialog().setTitle(entry.charge ? "รายละเอียดการชาร์จ" : "รายละเอียดทริป").setMessage(str).setPositiveButton("ปิด", (DialogInterface.OnClickListener) null).show();
    }

    private void buildTools() {
        this.showingTools = true;
        this.shownDevices = null;
        this.shownScan = null;
        this.body.addView(label("อุปกรณ์ OBD", 16, this.ink, true));
        TextView label = label("", 13, this.muted, false);
        this.toolStatus = label;
        this.body.addView(label);
        actionRow(this.body, "ค้นหา Bluetooth", new Runnable() { // from class: com.custom.obd2scanner.RaceDashActivity$$ExternalSyntheticLambda1
            @Override // java.lang.Runnable
            public final void run() {
                RaceDashActivity.this.discover();
            }
        }, "เชื่อมต่อ Wi-Fi", new Runnable() { // from class: com.custom.obd2scanner.RaceDashActivity$$ExternalSyntheticLambda3
            @Override // java.lang.Runnable
            public final void run() {
                RaceDashActivity.this.wifiDialog();
            }
        });
        LinearLayout column = column();
        this.devices = column;
        this.body.addView(column);
        this.body.addView(button("ตัดการเชื่อมต่อ", new Runnable() { // from class: com.custom.obd2scanner.RaceDashActivity$$ExternalSyntheticLambda4
            @Override // java.lang.Runnable
            public final void run() {
                RaceDashActivity.this.m112lambda$5$comcustomobd2scannerRaceDashActivity();
            }
        }));
        space(this.body, 12);
        divider(this.body);
        space(this.body, 10);
        this.body.addView(label("ตั้งค่ารถ", 16, this.ink, true));
        actionRow(this.body, "รุ่นแบตเตอรี่", new Runnable() { // from class: com.custom.obd2scanner.RaceDashActivity$$ExternalSyntheticLambda5
            @Override // java.lang.Runnable
            public final void run() {
                RaceDashActivity.this.variantDialog();
            }
        }, "ค่าไฟและอัตราสิ้นเปลือง", new Runnable() { // from class: com.custom.obd2scanner.RaceDashActivity$$ExternalSyntheticLambda6
            @Override // java.lang.Runnable
            public final void run() {
                RaceDashActivity.this.costDialog();
            }
        });
        final Button screen = button("", null);
        screen.setText(screenLabel());
        screen.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View view) {
                ui.edit().putBoolean("keep_screen", !ui.getBoolean("keep_screen", true)).apply();
                screen.setText(screenLabel());
            }
        });
        this.body.addView(screen);
        this.body.addView(button("เปิดสิทธิ์ GPS", new Runnable() { // from class: com.custom.obd2scanner.RaceDashActivity$$ExternalSyntheticLambda7
            @Override // java.lang.Runnable
            public final void run() {
                RaceDashActivity.this.requestGps();
            }
        }));
        space(this.body, 12);
        divider(this.body);
        space(this.body, 10);
        this.body.addView(button("สุขภาพแบต", new Runnable() {
            @Override
            public void run() {
                show(BATTERY);
            }
        }));
        space(this.body, 12);
        divider(this.body);
        space(this.body, 10);
        this.body.addView(label("PID Scan", 16, this.ink, true));
        TextView label2 = label("", 13, this.muted, false);
        this.scanStatus = label2;
        this.body.addView(label2);
        LinearLayout linearLayout = this.body;
        Runnable runnable = new Runnable() { // from class: com.custom.obd2scanner.RaceDashActivity$$ExternalSyntheticLambda8
            @Override // java.lang.Runnable
            public final void run() {
                RaceDashActivity.this.pidDialog();
            }
        };
        final Obd2ViewModel obd2ViewModel = this.model;
        obd2ViewModel.getClass();
        actionRow(linearLayout, "ตั้งค่าการสแกน", runnable, "หยุดสแกน", new Runnable() { // from class: com.custom.obd2scanner.RaceDashActivity$$ExternalSyntheticLambda9
            @Override // java.lang.Runnable
            public final void run() {
                model.cancelPidScan();
            }
        });
        LinearLayout linearLayout2 = this.body;
        final Obd2ViewModel obd2ViewModel2 = this.model;
        obd2ViewModel2.getClass();
        actionRow(linearLayout2, "บันทึกค่าอ้างอิง", new Runnable() { // from class: com.custom.obd2scanner.RaceDashActivity$$ExternalSyntheticLambda10
            @Override // java.lang.Runnable
            public final void run() {
                model.setScanBaseline();
            }
        }, "ส่งออกผล CSV", new Runnable() { // from class: com.custom.obd2scanner.RaceDashActivity$$ExternalSyntheticLambda11
            @Override // java.lang.Runnable
            public final void run() {
                RaceDashActivity.this.exportScan();
            }
        });
        TextView label3 = label("", 12, this.muted, false);
        this.scanResults = label3;
        this.body.addView(label3);
        space(this.body, 12);
        divider(this.body);
        space(this.body, 10);
        this.body.addView(button("เครื่องมือขั้นสูงจาก v1.5.8", new Runnable() { // from class: com.custom.obd2scanner.RaceDashActivity$$ExternalSyntheticLambda2
            @Override // java.lang.Runnable
            public final void run() {
                RaceDashActivity.this.openLegacy();
            }
        }));
        this.body.addView(label("เวอร์ชัน 1.7.2 · BYD Atto 3 Extended", 12, this.muted, false));
    }
    public /* synthetic */ void m112lambda$5$comcustomobd2scannerRaceDashActivity() {
        this.userDisconnected = true;
        this.retryAt = 0L;
        this.model.disconnect();
        this.history.finish();
        updateReadouts();
    }

    private String screenLabel() {
        return "จอติดตลอดหน้าขับขี่: " + (this.ui.getBoolean("keep_screen", true) ? "เปิด" : "ปิด");
    }

    private void actionRow(LinearLayout linearLayout, String str, Runnable runnable, String str2, Runnable runnable2) {
        LinearLayout row = row();
        row.addView(button(str, runnable), weighted());
        row.addView(button(str2, runnable2), weighted());
        linearLayout.addView(row);
    }
    public void discover() {
        ArrayList<String> arrayList = new ArrayList<>();
        if (Build.VERSION.SDK_INT >= 31) {
            addPermission(arrayList, "android.permission.BLUETOOTH_CONNECT");
            addPermission(arrayList, "android.permission.BLUETOOTH_SCAN");
        } else {
            addPermission(arrayList, "android.permission.ACCESS_FINE_LOCATION");
        }
        if (!arrayList.isEmpty()) {
            this.scanAfterPermission = true;
            requestPermissions(arrayList.toArray(new String[0]), DEVICE_PERMISSION);
            return;
        }
        BluetoothManager manager = getSystemService(BluetoothManager.class);
        BluetoothAdapter adapter = manager == null ? null : manager.getAdapter();
        if (adapter == null) {
            notice("อุปกรณ์นี้ไม่มี Bluetooth");
        } else if (!adapter.isEnabled()) {
            startActivity(new Intent("android.bluetooth.adapter.action.REQUEST_ENABLE"));
        } else {
            this.model.refreshPairedDevices();
            this.model.startDiscovery();
        }
    }
    public void requestGps() {
        ArrayList<String> arrayList = new ArrayList<>();
        addPermission(arrayList, "android.permission.ACCESS_FINE_LOCATION");
        addPermission(arrayList, "android.permission.ACCESS_COARSE_LOCATION");
        if (arrayList.isEmpty()) {
            this.model.onPermissionsResult();
            notice("อนุญาต GPS แล้ว");
        } else {
            requestPermissions((String[]) arrayList.toArray(new String[0]), GPS_PERMISSION);
        }
    }

    private void addPermission(List<String> list, String str) {
        if (checkSelfPermission(str) != 0) {
            list.add(str);
        }
    }

    public void onRequestPermissionsResult(int i, String[] strArr, int[] iArr) {
        super.onRequestPermissionsResult(i, strArr, iArr);
        if (i == DEVICE_PERMISSION || i == GPS_PERMISSION) {
            if (!this.userDisconnected) {
                this.model.onPermissionsResult();
            }
            if (i == DEVICE_PERMISSION && this.scanAfterPermission) {
                this.scanAfterPermission = false;
                boolean z = iArr.length > 0;
                int length = iArr.length;
                for (int i2 = 0; i2 < length; i2 += CHARGE) {
                    z &= iArr[i2] == 0;
                }
                if (z) {
                    discover();
                } else {
                    notice("อนุญาต Bluetooth เพื่อค้นหากล่อง OBD");
                }
            }
        }
    }
    public void wifiDialog() {
        LinearLayout dialogFields = dialogFields();
        String str = this.wifiHost;
        if (str == null) {
            str = getSharedPreferences("obd_wifi", 0).getString("host", "192.168.0.10");
        }
        final EditText field = field(dialogFields, "IP ของกล่อง OBD", str, false);
        int i = this.wifiPort;
        if (i == 0) {
            i = 35000;
        }
        final EditText field2 = field(dialogFields, "พอร์ต", Integer.toString(i), true);
        inputDialog("เชื่อมต่อ Wi-Fi", dialogFields, "เชื่อมต่อ", new BooleanSupplier() { // from class: com.custom.obd2scanner.RaceDashActivity$$ExternalSyntheticLambda0
            @Override // java.util.function.BooleanSupplier
            public final boolean getAsBoolean() {
                return RaceDashActivity.this.m105lambda$14$comcustomobd2scannerRaceDashActivity(field, field2);
            }
        });
    }
    public /* synthetic */ boolean m105lambda$14$comcustomobd2scannerRaceDashActivity(EditText editText, EditText editText2) {
        String trim = editText.getText().toString().trim();
        String trim2 = editText2.getText().toString().trim();
        int parseInt = trim2.matches("[0-9]{1,5}") ? Integer.parseInt(trim2) : 0;
        if (trim.isEmpty()) {
            editText.setError("กรอก IP หรือชื่อโฮสต์");
            return false;
        }
        if (parseInt <= 0 || parseInt > 65535) {
            editText2.setError("กรอกพอร์ต 1–65535");
            return false;
        }
        manualConnect();
        this.wifiHost = trim;
        this.wifiPort = parseInt;
        getSharedPreferences("obd_wifi", 0).edit().putString("host", trim).putInt("port", parseInt).apply();
        this.ui.edit().putBoolean("last_wifi", true).apply();
        this.model.connectWifi(trim, parseInt);
        return true;
    }
    public void variantDialog() {
        final Atto3Variant[] values = Atto3Variant.values();
        String[] strArr = new String[values.length];
        int i = 0;
        for (int i2 = 0; i2 < values.length; i2 += CHARGE) {
            strArr[i2] = values[i2].name().equals("EXTENDED") ? "Extended Range · 60.48 kWh" : "Standard Range · 49.92 kWh";
            if (values[i2] == state().getVariant()) {
                i = i2;
            }
        }
        dialog().setTitle("รุ่นแบตเตอรี่").setSingleChoiceItems(strArr, i, new DialogInterface.OnClickListener() { // from class: com.custom.obd2scanner.RaceDashActivity$$ExternalSyntheticLambda12
            @Override // android.content.DialogInterface.OnClickListener
            public final void onClick(DialogInterface dialogInterface, int i3) {
                RaceDashActivity.this.m106lambda$15$comcustomobd2scannerRaceDashActivity(values, dialogInterface, i3);
            }
        }).setNegativeButton("ปิด", (DialogInterface.OnClickListener) null).show();
    }
    public /* synthetic */ void m106lambda$15$comcustomobd2scannerRaceDashActivity(Atto3Variant[] atto3VariantArr, DialogInterface dialogInterface, int i) {
        this.model.setVariant(atto3VariantArr[i]);
        dialogInterface.dismiss();
        updateReadouts();
    }
    public void costDialog() {
        LinearLayout dialogFields = dialogFields();
        final EditText field = field(dialogFields, "ค่าไฟ (บาท/kWh)", Float.toString(state().getPricePerKwh()), true);
        final EditText field2 = field(dialogFields, "อัตราสิ้นเปลืองอ้างอิง (kWh/100 km)", Float.toString(state().getDefaultConsumption()), true);
        final CheckBox checkBox = new CheckBox(this);
        checkBox.setText("กลับเครื่องหมายกระแสแบตเตอรี่");
        checkBox.setTextColor(this.ink);
        checkBox.setChecked(state().getInvertCurrent());
        dialogFields.addView(checkBox);
        inputDialog("ค่าไฟและอัตราสิ้นเปลือง", dialogFields, "บันทึก", new BooleanSupplier() { // from class: com.custom.obd2scanner.RaceDashActivity$$ExternalSyntheticLambda13
            @Override // java.util.function.BooleanSupplier
            public final boolean getAsBoolean() {
                return RaceDashActivity.this.m107lambda$16$comcustomobd2scannerRaceDashActivity(field, field2, checkBox);
            }
        });
    }
    public /* synthetic */ boolean m107lambda$16$comcustomobd2scannerRaceDashActivity(EditText editText, EditText editText2, CheckBox checkBox) {
        float decimal = decimal(editText);
        float decimal2 = decimal(editText2);
        if (!Float.isFinite(decimal) || decimal < 0.0f) {
            editText.setError("กรอกค่าไฟตั้งแต่ 0 ขึ้นไป");
            return false;
        }
        if (!Float.isFinite(decimal2) || decimal2 <= 0.0f) {
            editText2.setError("กรอกค่ามากกว่า 0");
            return false;
        }
        this.model.setPricePerKwh(decimal);
        this.model.setDefaultConsumption(decimal2);
        this.model.setInvertCurrent(checkBox.isChecked());
        return true;
    }
    public void pidDialog() {
        if (!state().getConnected()) {
            notice("เชื่อมต่อ OBD ก่อนสแกน");
            return;
        }
        LinearLayout dialogFields = dialogFields();
        final EditText field = field(dialogFields, "CAN header", Obd2ViewModel.BMS_HEADER, false);
        final EditText field2 = field(dialogFields, "DID เริ่มต้น", "F180", false);
        final EditText field3 = field(dialogFields, "DID สุดท้าย", "F18F", false);
        inputDialog("สแกน PID · อ่านข้อมูล", dialogFields, "เริ่มสแกน", new BooleanSupplier() { // from class: com.custom.obd2scanner.RaceDashActivity$$ExternalSyntheticLambda22
            @Override // java.util.function.BooleanSupplier
            public final boolean getAsBoolean() {
                return RaceDashActivity.this.m108lambda$17$comcustomobd2scannerRaceDashActivity(field, field2, field3);
            }
        });
    }
    public /* synthetic */ boolean m108lambda$17$comcustomobd2scannerRaceDashActivity(EditText editText, EditText editText2, EditText editText3) {
        String hex = hex(editText);
        String hex2 = hex(editText2);
        String hex3 = hex(editText3);
        if (!hex.matches("[0-9A-F]{3}|[0-9A-F]{8}")) {
            editText.setError("กรอก CAN header แบบฐาน 16");
            return false;
        }
        if (!hex2.matches("[0-9A-F]{4}")) {
            editText2.setError("กรอก DID 4 หลัก");
            return false;
        }
        if (!hex3.matches("[0-9A-F]{4}") || Integer.parseInt(hex3, 16) < Integer.parseInt(hex2, 16)) {
            editText3.setError("กรอก DID ท้ายช่วงให้ถูกต้อง");
            return false;
        }
        this.model.startPidScan(hex, hex2, hex3);
        return true;
    }
    public void exportScan() {
        if (state().getScan().getHits().isEmpty()) {
            notice("ยังไม่มีผลสแกนให้ส่งออก");
        } else {
            export("RaceDash-PID-Scan.csv", this.model.scanCsv());
        }
    }
    public void openLegacy() {
        dialog().setTitle("เครื่องมือขั้นสูง").setMessage("สำหรับคำสั่งดิบและ PID กำหนดเอง การเปิดหน้านี้จะตัดการเชื่อมต่อจากหน้าขับขี่ปัจจุบัน").setNegativeButton("ยกเลิก", (DialogInterface.OnClickListener) null).setPositiveButton("เปิด", new DialogInterface.OnClickListener() { // from class: com.custom.obd2scanner.RaceDashActivity$$ExternalSyntheticLambda20
            @Override // android.content.DialogInterface.OnClickListener
            public final void onClick(DialogInterface dialogInterface, int i) {
                RaceDashActivity.this.m109lambda$18$comcustomobd2scannerRaceDashActivity(dialogInterface, i);
            }
        }).show();
    }
    public /* synthetic */ void m109lambda$18$comcustomobd2scannerRaceDashActivity(DialogInterface dialogInterface, int i) {
        this.userDisconnected = true;
        this.retryAt = 0L;
        this.model.disconnect();
        this.history.finish();
        startActivity(new Intent().setClassName((Context) this, "com.custom.obd2scanner.MainActivity"));
    }

    private void manualConnect() {
        if (state().getConnected()) {
            this.model.disconnect();
            this.history.finish();
        }
        this.userDisconnected = false;
        this.hadConnection = false;
        this.retryAt = 0L;
        this.retryCount = 0;
    }

    private void retry(boolean z) {
        if (z) {
            this.hadConnection = true;
            this.retryAt = 0L;
            this.retryCount = 0;
            return;
        }
        if (!this.hadConnection || this.userDisconnected || connecting()) {
            return;
        }
        if (this.retryCount < RETRY_DELAYS.length) {
            long elapsedRealtime = SystemClock.elapsedRealtime();
            long j = this.retryAt;
            if (j == 0) {
                this.retryAt = elapsedRealtime + RETRY_DELAYS[this.retryCount];
                return;
            }
            if (elapsedRealtime >= j) {
                this.retryAt = 0L;
                this.retryCount += CHARGE;
                String str = this.wifiHost;
                if (str != null) {
                    this.model.connectWifi(str, this.wifiPort);
                    return;
                }
                SharedPreferences sharedPreferences = getSharedPreferences("obd_settings", 0);
                String string = sharedPreferences.getString("last_connected_bluetooth_address", null);
                if (BluetoothAdapter.checkBluetoothAddress(string)) {
                    String string2 = sharedPreferences.getString("last_connected_bluetooth_name", string);
                    Obd2ViewModel obd2ViewModel = this.model;
                    if (string2 == null) {
                        string2 = string;
                    }
                    obd2ViewModel.connectBluetooth(string, string2, sharedPreferences.getBoolean("last_connected_bluetooth_is_ble", false));
                }
            }
        }
    }
    /* JADX WARN: Code restructure failed: missing block: B:51:0x00f7, code lost:
    
        r1 = move-exception;
     */
    /* JADX WARN: Code restructure failed: missing block: B:52:0x00f8, code lost:
    
        android.util.Log.w("RaceDash", "Could not persist charging history", r1);
     */
    /*
        Code decompiled incorrectly, please refer to instructions dump.
    */
    public void updateReadouts() {
        UiState state = state();
        Atto3Data data = state.getData();
        long sampleTime = sampleTime();
        long nanoTime = System.nanoTime();
        boolean connected = state.getConnected();
        if (!connected || sampleTime == 0) {
            this.latestGoodSample = 0L;
            this.lastObservedSample = 0L;
        } else if (sampleTime != this.lastObservedSample) {
            this.lastObservedSample = sampleTime;
            if (data.getStatus().startsWith("Connected (BYD Atto 3)") && (usable(data.getSoc()) || usable(data.getVoltage()))) {
                this.latestGoodSample = sampleTime;
            }
        }
        boolean live = connected && this.latestGoodSample != 0 && nanoTime - this.latestGoodSample < STALE_NANOS;
        retry(connected);
        String str;
        if (live) {
            str = "●  ข้อมูล OBD สด";
        } else if (connected && this.latestGoodSample != 0) {
            str = "ข้อมูลค้าง · " + Math.max(0L, (nanoTime - this.latestGoodSample) / 1000000000) + " วิ";
        } else if (connected) {
            str = "เชื่อมต่อแล้ว · รอรถ";
        } else {
            str = this.retryAt > 0 ? "กำลังลองเชื่อมต่อใหม่" : "ยังไม่เชื่อมต่อ OBD";
        }
        setText(this.status, str);
        this.status.setTextColor(live ? this.accent : (connected || this.retryAt > 0) ? this.warning : this.muted);
        boolean charging = live && data.isCharging() && usable(data.getPowerKw()) && data.getPowerKw() < 0.0f;
        if (live || !connected) {
            try {
                this.history.sample(charging, data, state.getPricePerKwh(), System.currentTimeMillis());
            } catch (SQLiteException e) {
                Log.w("RaceDash", "Could not persist charging history", e);
            }
        }
        Atto3Derived derived = Atto3Calc.INSTANCE.derive(data, state.getVariant().getCapacityKwh(), state.getDefaultConsumption(), state.getPricePerKwh());
        Float moving = gpsSpeed();
        boolean inUse = live && (charging || (usable(moving) && moving >= 3.0f) || (usable(data.getPowerKw()) && Math.abs(data.getPowerKw()) >= 0.5f));
        if (this.visible || !connected || inUse) {
            this.activeAt = SystemClock.elapsedRealtime();
        } else if (SystemClock.elapsedRealtime() - this.activeAt >= IDLE_STOP_MS) {
            this.idleStopped = true;
            this.userDisconnected = true;
            this.retryAt = 0L;
            this.model.disconnect();
            this.history.finish();
            connected = false;
        }
        keepRecording(connected, live, charging, data, derived);
        holdScreen(connected && this.currentTab == DRIVE && this.ui.getBoolean("keep_screen", true));
        if (!this.visible) {
            return;
        }
        if (this.currentTab == DRIVE || this.currentTab == CHARGE) {
            renderDashboard(state, data, derived, live, charging);
        }
        if (this.showingTools) {
            renderTools(state);
        }
    }

    /** Runs the foreground service while connected or while trying to get the connection back. */
    private void keepRecording(boolean connected, boolean live, boolean charging, Atto3Data data, Atto3Derived derived) {
        boolean wanted = connected || (this.hadConnection && !this.userDisconnected && this.retryCount < RETRY_DELAYS.length) || (this.serviceWanted && !this.userDisconnected && connecting());
        if (!wanted) {
            if (this.serviceWanted) {
                this.serviceWanted = false;
                RaceDashService.stop(this);
            }
            return;
        }
        if (!this.serviceWanted && this.visible) {
            this.serviceWanted = RaceDashService.start(this);
            this.noticeText = "";
            askNotifications();
        }
        String text;
        if (!connected) {
            text = "การเชื่อมต่อหลุด กำลังลองใหม่";
        } else if (!live) {
            text = "รอข้อมูลจากรถ";
        } else if (charging) {
            text = "ชาร์จ " + format(data.getSoc(), 0, "%") + " · " + format(-data.getPowerKw(), 1, " kW") + " · ถึง 80% " + duration(derived.getHoursTo80());
        } else {
            text = "แบต " + format(data.getSoc(), 0, "%") + " · " + format(data.getDistanceKm(), 1, " km");
        }
        if (RaceDashService.running && !text.equals(this.noticeText)) {
            this.noticeText = text;
            RaceDashService.update(this, text);
        }
    }

    private void askNotifications() {
        if (Build.VERSION.SDK_INT >= 33 && !this.ui.getBoolean("asked_notifications", false) && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != 0) {
            this.ui.edit().putBoolean("asked_notifications", true).apply();
            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, NOTIFY_PERMISSION);
        }
    }

    private void holdScreen(boolean hold) {
        if (hold == this.screenHeld) {
            return;
        }
        this.screenHeld = hold;
        if (hold) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        } else {
            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        }
    }

    private boolean connecting() {
        try {
            Job job = this.connectJobField == null ? null : (Job) this.connectJobField.get(this.model);
            return job != null && job.isActive();
        } catch (IllegalAccessException e) {
            return false;
        }
    }

    static String duration(Float hours) {
        if (!usable(hours)) {
            return EMPTY;
        }
        int minutes = Math.round(hours * 60);
        if (minutes <= 0) {
            return "ถึงแล้ว";
        }
        return minutes < 60 ? minutes + " นาที" : (minutes / 60) + " ชม. " + (minutes % 60) + " นาที";
    }

    private void buildHealth() {
        this.body.addView(button("‹ กลับไปเครื่องมือ", new Runnable() {
            @Override
            public void run() {
                show(TOOLS);
            }
        }));
        space(this.body, 10);
        this.healthStatus = label("", 13, this.muted, false);
        this.body.addView(this.healthStatus);
        actionRow(this.body, "อ่านค่าใหม่", new Runnable() {
            @Override
            public void run() {
                health.readSummary();
                renderHealth();
            }
        }, "อ่านราย 10 โมดูล", new Runnable() {
            @Override
            public void run() {
                modulesShown = true;
                health.readModules();
                renderHealth();
            }
        });
        space(this.body, 12);
        this.healthBody = column();
        this.body.addView(this.healthBody);
        if (state().getConnected() && System.currentTimeMillis() - this.health.readAt > 60000) {
            this.health.readSummary();
        }
        renderHealth();
    }

    private void renderHealth() {
        if (this.healthBody == null) {
            return;
        }
        RaceDashHealth h = this.health;
        String message = h.message();
        if (message.isEmpty()) {
            message = h.readAt == 0 ? "กดอ่านค่าใหม่เมื่อเชื่อมต่อ OBD แล้ว" : "อ่านล่าสุด " + new SimpleDateFormat("HH:mm", THAI).format(new Date(h.readAt));
        }
        setText(this.healthStatus, message);
        this.healthBody.removeAllViews();
        double nominal = state().getVariant().getCapacityKwh();
        RaceDashHistory.Capacity capacity = this.history.capacity(nominal);
        fact("ความจุที่ประเมินได้", capacity == null ? "รอการชาร์จต่อเนื่องตั้งแต่ 20% ขึ้นไป" : format(capacity.kwh, 1, " kWh") + " (" + format(capacity.kwh * 100 / nominal, 0, "%") + ")",
                "เทียบกับแบตใหม่ " + format(nominal, 2, " kWh") + (capacity == null ? "" : " จากการชาร์จ " + capacity.sessions + " ครั้ง"));
        Integer low = h.millivolts(RaceDashHealth.CELL_MIN);
        Integer high = h.millivolts(RaceDashHealth.CELL_MAX);
        boolean cells = low != null && high != null && high >= low;
        fact("ความต่างแรงดันเซลล์", cells ? (high - low) + " mV" : EMPTY, cells ? format(low / 1000.0, 3, "") + "–" + format(high / 1000.0, 3, " V") : null);
        Integer cold = h.temperature(RaceDashHealth.TEMP_MIN);
        Integer hot = h.temperature(RaceDashHealth.TEMP_MAX);
        fact("อุณหภูมิเซลล์ ต่ำสุด–สูงสุด", cold == null || hot == null ? EMPTY : cold + "–" + hot + " °C", null);
        fact("กำลังชาร์จสูงสุดที่ BMS รับตอนนี้", format(h.chargeLimitKw(), 1, " kW"), null);
        fact("พลังงานสะสม เข้า / ออก", format(h.word(RaceDashHealth.TOTAL_IN), 0, "") + " / " + format(h.word(RaceDashHealth.TOTAL_OUT), 0, " kWh"), null);
        fact("จำนวนครั้งที่ชาร์จ", format(h.word(RaceDashHealth.CHARGE_COUNT), 0, " ครั้ง"), null);
        List<String> codes = h.codes();
        fact("รหัสแจ้งเตือน BMS", codes == null ? EMPTY : codes.isEmpty() ? "ไม่มีรหัส" : TextUtils.join("\n", codes), null);
        if (this.modulesShown) {
            this.healthBody.addView(label("รายโมดูล (ค่าทดลอง ยังไม่ยืนยันกับทุกรุ่น)", 14, this.ink, true));
            space(this.healthBody, 5);
            for (int m = 0; m < RaceDashHealth.MODULES; m++) {
                Integer min = h.millivolts(RaceDashHealth.moduleCommand(m, 1));
                Integer max = h.millivolts(RaceDashHealth.moduleCommand(m, 3));
                Integer warm = h.temperature(RaceDashHealth.moduleCommand(m, 5));
                Integer cool = h.temperature(RaceDashHealth.moduleCommand(m, 7));
                LinearLayout row = row();
                row.setPadding(0, dp(4.0f), 0, dp(4.0f));
                row.addView(label("โมดูล " + (m + 1), 14, this.muted, false), weighted());
                row.addView(label((min == null || max == null ? EMPTY : min + "–" + max + " mV") + "   " + (warm == null || cool == null ? EMPTY : cool + "–" + warm + " °C"), 14, this.ink, false));
                this.healthBody.addView(row);
            }
        }
    }

    private void fact(String name, String value, String note) {
        this.healthBody.addView(label(name, 12, this.muted, false));
        this.healthBody.addView(label(value, 17, this.ink, true));
        if (note != null) {
            this.healthBody.addView(label(note, 12, this.muted, false));
        }
        space(this.healthBody, 8);
        divider(this.healthBody);
        space(this.healthBody, 8);
    }

    private void renderDashboard(UiState uiState, Atto3Data d, Atto3Derived derived, boolean live, boolean charging) {
        boolean chargeTab = this.currentTab == CHARGE;
        Float gps = gpsSpeed();
        if (this.cockpitShown) {
            this.cockpit.setLink(live, uiState.getConnected() || this.retryAt > 0 || connecting());
            this.cockpit.setValues(live ? d.getSoc() : null, gps, live ? derived.getRangeKm() : null, live ? d.getPowerKw() : null, FULL_SCALE_KW,
                    format(live ? d.getTempC() : null, 0, " °C"), format(d.getDistanceKm(), 1, " km"),
                    format(live ? d.getVoltage() : null, 1, " V"), format(live ? d.getAux12V() : null, 1, " V"));
            return;
        }
        setText(this.batteryNote, chargeTab ? "เริ่ม " + format(charging ? this.history.currentStartSoc() : null, 0, "%") : live && derived.getRangeKm() != null ? "≈ " + format(derived.getRangeKm(), 0, " km") : "ระยะโดยประมาณ");
        setText(this.battery, format(live ? d.getSoc() : null, 0, "%"));
        setText(this.metricC, format(live ? d.getTempC() : null, 0, " °C"));
        if (chargeTab) {
            setText(this.speed, format(charging ? -d.getPowerKw() : null, 1, ""));
            setText(this.power, charging ? "กำลังชาร์จ" : live ? "ไม่ได้ชาร์จ" : "รอข้อมูลจากรถ");
            Float soc = live ? d.getSoc() : null;
            setText(this.meterNumber, format(soc, 0, "%"));
            this.meter.setValue(usable(soc) ? soc / 100.0f : 0.0f);
            setText(this.metricA, format(charging ? this.history.currentEnergy() : null, 2, " kWh"));
            setText(this.metricB, format(charging ? this.history.currentCost() : null, 2, " บาท"));
            setText(this.metricD, format(live ? d.getVoltage() : null, 1, " V"));
            setText(this.chargeTimes, charging ? "80%  " + duration(derived.getHoursTo80()) + "\n100%  " + duration(derived.getHoursTo100()) : EMPTY);
            return;
        }
        setText(this.speed, format(gps, 0, ""));
        setText(this.power, usable(gps) ? "ข้อมูลความเร็วจาก GPS" : "รอข้อมูลความเร็วจาก GPS");
        Float power = live ? d.getPowerKw() : null;
        setText(this.meterNumber, format(power, 1, " kW"));
        this.meter.setValue(usable(power) ? power / FULL_SCALE_KW : 0.0f);
        double km = d.getDistanceKm();
        setText(this.metricA, format(km > 0 ? km : null, 1, " km"));
        setText(this.metricB, format(km > 0.1 ? (d.getEnergyUsedKwh() - d.getRegenKwh()) * 100.0 / km : null, 1, " kWh/100 km"));
        setText(this.metricD, format(live ? d.getAux12V() : null, 1, " V"));
    }

    private void renderTools(UiState uiState) {
        String status = uiState.getStatus();
        TextView textView = this.toolStatus;
        if (uiState.getScanning()) {
            status = "กำลังค้นหากล่อง OBD…";
        } else if (status == null || status.isEmpty()) {
            status = "เลือกกล่อง OBD เพื่อเชื่อมต่อ";
        }
        setText(textView, status);
        List<ScannedDevice> devices = uiState.getDevices();
        if (!devices.equals(this.shownDevices)) {
            this.shownDevices = new ArrayList(devices);
            this.devices.removeAllViews();
            for (final ScannedDevice scannedDevice : devices) {
                this.devices.addView(button(scannedDevice.getName() + (scannedDevice.isBle() ? " · BLE" : " · Bluetooth"), new Runnable() { // from class: com.custom.obd2scanner.RaceDashActivity$$ExternalSyntheticLambda15
                    @Override // java.lang.Runnable
                    public final void run() {
                        RaceDashActivity.this.m110lambda$19$comcustomobd2scannerRaceDashActivity(scannedDevice);
                    }
                }));
            }
        }
        ScanState scan = uiState.getScan();
        if (scan.equals(this.shownScan)) {
            return;
        }
        this.shownScan = scan;
        String message = scan.getMessage();
        TextView textView2 = this.scanStatus;
        if (scan.getRunning()) {
            message = "กำลังสแกน " + scan.getDone() + "/" + scan.getTotal();
        } else if (message == null || message.isEmpty()) {
            message = "พร้อมสแกนเมื่อเชื่อมต่อ OBD";
        }
        setText(textView2, message);
        StringBuilder sb = new StringBuilder();
        int min = Math.min(scan.getHits().size(), 24);
        for (int i = 0; i < min; i += CHARGE) {
            PidHit pidHit = scan.getHits().get(i);
            if (i != 0) {
                sb.append('\n');
            }
            sb.append(pidHit.getPid()).append("   ").append(pidHit.getDataHex());
            if (pidHit.getChanged()) {
                sb.append("  ·  เปลี่ยน");
            }
        }
        if (scan.getHits().size() > min) {
            sb.append("\nผลทั้งหมดอยู่ในไฟล์ CSV");
        }
        setText(this.scanResults, sb.toString());
    }
    public /* synthetic */ void m110lambda$19$comcustomobd2scannerRaceDashActivity(ScannedDevice scannedDevice) {
        manualConnect();
        this.wifiHost = null;
        this.ui.edit().putBoolean("last_wifi", false).apply();
        this.model.connectBluetooth(scannedDevice.getAddress(), scannedDevice.getName(), scannedDevice.isBle());
    }

    private long sampleTime() {
        try {
            Field field = this.lastSampleField;
            if (field == null) {
                return 0L;
            }
            return field.getLong(this.model);
        } catch (IllegalAccessException unused) {
            return 0L;
        }
    }

    private Float gpsSpeed() {
        try {
            Method method = this.gpsSpeedMethod;
            if (method == null) {
                return null;
            }
            return (Float) method.invoke(this.model, new Object[0]);
        } catch (ReflectiveOperationException unused) {
            return null;
        }
    }

    private void export(String str, String str2) {
        this.pendingCsv = str2;
        try {
            startActivityForResult(new Intent("android.intent.action.CREATE_DOCUMENT").setType("text/csv").addCategory("android.intent.category.OPENABLE").putExtra("android.intent.extra.TITLE", str), EXPORT);
        } catch (ActivityNotFoundException unused) {
            this.pendingCsv = null;
            notice("ไม่พบแอปสำหรับบันทึกไฟล์");
        }
    }

    protected void onActivityResult(int i, int i2, Intent intent) {
        super.onActivityResult(i, i2, intent);
        if (i != EXPORT) {
            return;
        }
        String str = this.pendingCsv;
        this.pendingCsv = null;
        Uri data = intent == null ? null : intent.getData();
        if (i2 != -1 || data == null || str == null) {
            return;
        }
        try (OutputStream out = getContentResolver().openOutputStream(data)) {
            if (out == null) {
                throw new IOException("No output stream");
            }
            out.write(str.getBytes(StandardCharsets.UTF_8));
            notice("บันทึก CSV แล้ว");
        } catch (IOException | SecurityException e) {
            notice("บันทึกไฟล์ไม่สำเร็จ");
        }
    }
    private AlertDialog.Builder dialog() {
        return new AlertDialog.Builder(this, (getResources().getConfiguration().uiMode & 48) == 32 ? android.R.style.Theme_Material_Dialog_Alert : android.R.style.Theme_Material_Light_Dialog_Alert);
    }

    private void inputDialog(String str, LinearLayout linearLayout, String str2, final BooleanSupplier booleanSupplier) {
        final AlertDialog create = dialog().setTitle(str).setView(linearLayout).setNegativeButton("ยกเลิก", (DialogInterface.OnClickListener) null).setPositiveButton(str2, (DialogInterface.OnClickListener) null).create();
        create.setOnShowListener(new DialogInterface.OnShowListener() { // from class: com.custom.obd2scanner.RaceDashActivity$$ExternalSyntheticLambda16
            @Override // android.content.DialogInterface.OnShowListener
            public final void onShow(DialogInterface dialogInterface) {
                create.getButton(-1).setOnClickListener(new View.OnClickListener() { // from class: com.custom.obd2scanner.RaceDashActivity$$ExternalSyntheticLambda14
                    @Override // android.view.View.OnClickListener
                    public final void onClick(View view) {
                        RaceDashActivity.lambda$21(booleanSupplier, create, view);
                    }
                });
            }
        });
        create.show();
    }
    public static /* synthetic */ void lambda$21(BooleanSupplier booleanSupplier, AlertDialog alertDialog, View view) {
        if (booleanSupplier.getAsBoolean()) {
            alertDialog.dismiss();
        }
    }

    private LinearLayout dialogFields() {
        LinearLayout column = column();
        column.setPadding(dp(22.0f), dp(6.0f), dp(22.0f), dp(10.0f));
        return column;
    }
    private EditText field(LinearLayout linearLayout, String str, String str2, boolean z) {
        linearLayout.addView(label(str, 13, this.muted, true));
        EditText editText = new EditText(this);
        editText.setSingleLine(true);
        editText.setTextColor(this.ink);
        editText.setText(str2);
        editText.setInputType(z ? 8194 : 524289);
        linearLayout.addView(editText, new LinearLayout.LayoutParams(-1, -2));
        space(linearLayout, 8);
        return editText;
    }

    private UiState state() {
        return (UiState) this.model.getUi().getValue();
    }
    private LinearLayout column() {
        LinearLayout linearLayout = new LinearLayout(this);
        linearLayout.setOrientation(CHARGE);
        return linearLayout;
    }
    private LinearLayout row() {
        return new LinearLayout(this);
    }

    private LinearLayout.LayoutParams weighted() {
        return new LinearLayout.LayoutParams(0, -2, 1.0f);
    }

    private int dp(float f) {
        return Math.round(getResources().getDisplayMetrics().density * f);
    }
    private TextView label(String str, int i, int i2, boolean z) {
        TextView textView = new TextView(this);
        textView.setText(str);
        textView.setTextSize(i);
        textView.setTextColor(i2);
        if (z) {
            textView.setTypeface(Typeface.DEFAULT, CHARGE);
        }
        return textView;
    }
    private Button button(String str, final Runnable runnable) {
        Button button = new Button(this);
        button.setAllCaps(false);
        button.setText(str);
        button.setTextSize(13.0f);
        button.setTextColor(this.ink);
        button.setMinHeight(dp(48.0f));
        button.setMinimumWidth(0);
        button.setPadding(dp(5.0f), dp(4.0f), dp(5.0f), dp(4.0f));
        button.setBackground(touch(this.panel, 10));
        button.setOnClickListener(new View.OnClickListener() { // from class: com.custom.obd2scanner.RaceDashActivity$$ExternalSyntheticLambda19
            @Override // android.view.View.OnClickListener
            public final void onClick(View view) {
                runnable.run();
            }
        });
        LinearLayout.LayoutParams layoutParams = new LinearLayout.LayoutParams(-1, -2);
        layoutParams.topMargin = dp(4.0f);
        button.setLayoutParams(layoutParams);
        return button;
    }

    private GradientDrawable shape(int i, int i2) {
        GradientDrawable gradientDrawable = new GradientDrawable();
        gradientDrawable.setColor(i);
        gradientDrawable.setCornerRadius(dp(i2));
        return gradientDrawable;
    }

    private RippleDrawable touch(int i, int i2) {
        return new RippleDrawable(ColorStateList.valueOf((this.accent & 16777215) | 620756992), shape(i, i2), null);
    }
    private void divider(LinearLayout linearLayout) {
        View view = new View(this);
        view.setBackgroundColor(this.line);
        linearLayout.addView(view, new LinearLayout.LayoutParams(-1, dp(1.0f)));
    }
    private void space(LinearLayout linearLayout, int i) {
        linearLayout.addView(new View(this), new LinearLayout.LayoutParams(CHARGE, dp(i)));
    }
    private void notice(String str) {
        Toast.makeText((Context) this, (CharSequence) str, 0).show();
    }

    private static boolean usable(Number number) {
        return number != null && Double.isFinite(number.doubleValue());
    }

    private static String format(Number number, int i, String str) {
        if (!usable(number)) {
            return EMPTY;
        }
        return String.format(Locale.US, "%." + i + "f", Double.valueOf(number.doubleValue())) + str;
    }

    private static void setText(TextView textView, String str) {
        if (str.contentEquals(textView.getText())) {
            return;
        }
        textView.setText(str);
    }

    private static float decimal(EditText editText) {
        try {
            return Float.parseFloat(editText.getText().toString().trim());
        } catch (NumberFormatException unused) {
            return Float.NaN;
        }
    }

    private static String hex(EditText editText) {
        return editText.getText().toString().trim().toUpperCase(Locale.ROOT);
    }
}
