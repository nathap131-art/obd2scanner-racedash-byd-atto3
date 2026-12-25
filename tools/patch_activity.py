import re
S='work/src/sources/com/custom/obd2scanner/RaceDashActivity.java'
t=open(S).read()
# --- tidy decompiler output
t=re.sub(r'\n\s*/\* (JADX|renamed|loaded|JADX INFO).*?\*/','',t)
t=t.replace('m103lambda$0$comcustomobd2scannerRaceDashActivity','show')
def method(name_regex,new):
    global t
    m=re.search(r'\n    (?:@Override[^\n]*\n    )?(?:public|private|protected)[^\n;=]*\b'+name_regex+r'\([^\n]*\{\n',t)
    assert m,name_regex
    e=t.index('\n    }\n',m.start())+7
    t=t[:m.start()]+'\n'+new.strip('\n')+'\n'+t[e:]
def rep(a,b,n=1):
    global t
    assert t.count(a)>=1,a
    t=t.replace(a,b) if n==0 else t.replace(a,b,n)
# constants the decompiler substituted for literals
rep('i == CHARGE ? CHARGE : false','i == CHARGE')
rep('iArr.length > 0 ? CHARGE : false','iArr.length > 0')
rep('iArr[i2] == 0 ? CHARGE : false','iArr[i2] == 0')
rep('DEVICE_PERMISSION);\n        LinearLayout row5','10);\n        LinearLayout row5')
rep('space(this.body, DEVICE_PERMISSION)','space(this.body, 10)',0)
rep('touch(this.panel, DEVICE_PERMISSION)','touch(this.panel, 10)',0)
# tabs
rep('TOOLS = 3;','TOOLS = 3;\n    /** Opened from the tools tab; it has no tab of its own. */\n    private static final int BATTERY = 4;')
t=t.replace('37, 76, CHARGE, HISTORY','37, 76, 1, 2').replace('entry.cost(), HISTORY','entry.cost(), 2').replace('entry.distance(), HISTORY','entry.distance(), 2')
rep('{3000, 8000, 15000}','{3000, 8000, 15000, 30000, 60000, 60000, 60000, 60000, 60000, 60000}')
rep('        if (i == 0 || i == CHARGE) {\n            buildDashboard(i == CHARGE);','        this.chargeTimes = null;\n        this.healthBody = null;\n        if (i == 0 || i == CHARGE) {\n            buildDashboard(i == CHARGE);\n        } else if (i == BATTERY) {\n            buildHealth();')
rep('    private int accent;','''    private int accent;
    private boolean visible;
    private boolean serviceWanted;
    private boolean screenHeld;
    private boolean wifiTried;
    private String noticeText = "";
    private SharedPreferences ui;
    private Field connectJobField;
    private RaceDashHealth health;
    private LinearLayout healthBody;
    private TextView healthStatus;
    private TextView chargeTimes;
    private boolean modulesShown;''')
rep('RaceDashActivity.this.handler.postDelayed(this, 350L);','RaceDashActivity.this.handler.postDelayed(this, RaceDashActivity.this.visible ? 350L : 1000L);')
rep('(Obd2ViewModel) ','',0) if '(Obd2ViewModel) ' in t else None
rep('this.history = new RaceDashHistory(this);','''this.history = RaceDashHistory.get(this);
        this.ui = getSharedPreferences("racedash_ui", 0);
        SharedPreferences wifi = getSharedPreferences("obd_wifi", 0);
        this.wifiHost = this.ui.getBoolean("last_wifi", false) ? wifi.getString("host", null) : null;
        this.wifiPort = wifi.getInt("port", 35000);
        this.health = new RaceDashHealth(this.model, new Runnable() {
            @Override
            public void run() {
                renderHealth();
            }
        });''')
rep('            Method declaredMethod =','''            this.connectJobField = Obd2ViewModel.class.getDeclaredField("connectJob");
            this.connectJobField.setAccessible(true);
            Method declaredMethod =''')
method('onStart','''
    @Override
    protected void onStart() {
        super.onStart();
        this.visible = true;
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
''')
method('onStop','''
    @Override
    protected void onStop() {
        this.visible = false;
        if (!RaceDashService.running) {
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
''')
method('onDestroy','''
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
''')
# dashboard
rep('''        this.body.addView(row5);
''','''        this.body.addView(row5);
        if (z) {
            space(this.body, 12);
            divider(this.body);
            space(this.body, 10);
            this.body.addView(label("เวลาชาร์จโดยประมาณ", 12, this.muted, false));
            this.chargeTimes = label(EMPTY, 17, this.ink, true);
            this.body.addView(this.chargeTimes);
            this.body.addView(label("คิดจากกำลังชาร์จตอนนี้ ช่วงใกล้เต็มจะช้ากว่านี้", 12, this.muted, false));
        }
''')
t=t.replace('entry.started()','entry.started').replace('entry.ended()','entry.ended')
for f in 'charge distance energy socStart socEnd peak cost'.split(): t=t.replace('entry.%s()'%f,'entry.%s'%f)
method('discover','''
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
''')
rep('ArrayList arrayList = new ArrayList();','ArrayList<String> arrayList = new ArrayList<>();',0)
rep('        this.model.connectWifi(trim, parseInt);\n        return true;','''        getSharedPreferences("obd_wifi", 0).edit().putString("host", trim).putInt("port", parseInt).apply();
        this.ui.edit().putBoolean("last_wifi", true).apply();
        this.model.connectWifi(trim, parseInt);
        return true;''')
rep('        this.wifiHost = null;\n','        this.wifiHost = null;\n        this.ui.edit().putBoolean("last_wifi", false).apply();\n')
rep('''        String str = this.wifiHost;
        if (str == null) {
            str = "192.168.0.10";
        }''','''        String str = this.wifiHost;
        if (str == null) {
            str = getSharedPreferences("obd_wifi", 0).getString("host", "192.168.0.10");
        }''')
rep('''        if (!this.hadConnection || this.userDisconnected) {
            return;
        }''','''        if (!this.hadConnection || this.userDisconnected || connecting()) {
            return;
        }''')
# readouts
method('updateReadouts','''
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
                if (!this.visible) {
                    this.handler.removeCallbacksAndMessages(null);
                }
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
        fact("รหัสแจ้งเตือน BMS", codes == null ? EMPTY : codes.isEmpty() ? "ไม่มีรหัส" : TextUtils.join("\\n", codes), null);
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
''')
method('renderDashboard','''
    private void renderDashboard(UiState uiState, Atto3Data d, Atto3Derived derived, boolean live, boolean charging) {
        boolean chargeTab = this.currentTab == CHARGE;
        Float gps = gpsSpeed();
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
            setText(this.chargeTimes, charging ? "80%  " + duration(derived.getHoursTo80()) + "\\n100%  " + duration(derived.getHoursTo100()) : EMPTY);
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
''')
rep('    private static final int TOOLS','    private static final int NOTIFY_PERMISSION = 12;\n    /** Atto 3 motor peak. */\n    private static final float FULL_SCALE_KW = 150.0f;\n    private static final int TOOLS')
# keep-screen setting + version
rep('''        this.body.addView(button("เปิดสิทธิ์ GPS"''','''        final Button screen = button("", null);
        screen.setText(screenLabel());
        screen.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View view) {
                ui.edit().putBoolean("keep_screen", !ui.getBoolean("keep_screen", true)).apply();
                screen.setText(screenLabel());
            }
        });
        this.body.addView(screen);
        this.body.addView(button("เปิดสิทธิ์ GPS"''')
rep('    private void actionRow(','    private String screenLabel() {\n        return "จอติดตลอดหน้าขับขี่: " + (this.ui.getBoolean("keep_screen", true) ? "เปิด" : "ปิด");\n    }\n\n    private void actionRow(')
rep('"เวอร์ชัน 1.6"','"เวอร์ชัน 1.7.2 · BYD Atto 3 Extended"')
# export writer
m=re.search(r'        try \{\n            OutputStream openOutputStream',t); e=t.index('\n    }\n',m.start())
t=t[:m.start()]+'''        try (OutputStream out = getContentResolver().openOutputStream(data)) {
            if (out == null) {
                throw new IOException("No output stream");
            }
            out.write(str.getBytes(StandardCharsets.UTF_8));
            notice("บันทึก CSV แล้ว");
        } catch (IOException | SecurityException e) {
            notice("บันทึกไฟล์ไม่สำเร็จ");
        }'''+t[e:]
t=t.replace('        Throwable th = null;\n','')
# dialog show-listener: restore captured variables
t=t.replace('r0.getButton','create.getButton').replace('lambda$21(r1, r2, view)','lambda$21(booleanSupplier, create, view)')
t=t.replace('import android.net.Uri;','import android.database.sqlite.SQLiteException;\nimport android.net.Uri;').replace('import android.util.Log;','import android.text.TextUtils;\nimport android.util.Log;').replace('import android.view.View;','import android.view.View;\nimport android.view.WindowManager;').replace('import java.util.function.BooleanSupplier;','import java.util.function.BooleanSupplier;\nimport kotlinx.coroutines.Job;')
m=re.search(r'        while \(true\) \{\n            String\[\] strArr = TABS;.*?\n        \}\n    \}\n',t,re.S)
t=t[:m.start()]+'''        for (int n = 0; n < TABS.length; n++) {
            final int tab = n;
            this.navigation.addView(button(TABS[n], new Runnable() {
                @Override
                public void run() {
                    show(tab);
                }
            }), weighted());
        }
        this.root.addView(this.navigation);
        setContentView(this.root);
    }
'''+t[m.end():]
rep('        final int i = 0;\n','')
rep('Obd2ViewModel.this.cancelPidScan','model.cancelPidScan'); rep('Obd2ViewModel.this.setScanBaseline','model.setScanBaseline')
rep('r4[this.retryCount]','RETRY_DELAYS[this.retryCount]')
rep('Theme.Material.Dialog.Alert','Theme_Material_Dialog_Alert'); rep('Theme.Material.Light.Dialog.Alert','Theme_Material_Light_Dialog_Alert')
rep('RaceDashActivity.this.handler.postDelayed(this, RaceDashActivity.this.visible ? 350L : 1000L);','if (RaceDashActivity.this.visible || RaceDashActivity.this.serviceWanted) {\n                RaceDashActivity.this.handler.postDelayed(this, RaceDashActivity.this.visible ? 350L : 1000L);\n            }')
rep("""                if (!this.visible) {
                    this.handler.removeCallbacksAndMessages(null);
                }
""","")
rep('        if (!RaceDashService.running) {\n            this.handler.removeCallbacks','        if (!this.serviceWanted) {\n            this.handler.removeCallbacks')
rep('    private String noticeText','    private boolean idleStopped;\n    private long activeAt;\n    private String noticeText')
rep('    private static final int TOOLS','    /** In the background, stop talking to a parked car after this long so the 12 V battery is not drained. */\n    private static final long IDLE_STOP_MS = 30 * 60 * 1000L;\n    private static final int TOOLS')
rep('        this.visible = true;\n','''        this.visible = true;
        if (this.idleStopped) {
            this.idleStopped = false;
            this.userDisconnected = false;
            this.hadConnection = true;
            this.retryCount = 0;
            this.retryAt = SystemClock.elapsedRealtime();
        }
''')
rep('        keepRecording(connected','''        Float moving = gpsSpeed();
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
        keepRecording(connected''')
rep('        this.battery = label3;\n','        this.battery = label3;\n        label3.setSingleLine(true);\n        label3.setMinWidth(dp(60.0f));\n')
rep('        this.body.addView(label(strArr[i], 23, this.ink, true));','        this.body.addView(label(i == BATTERY ? "สุขภาพแบต" : strArr[i], 23, this.ink, true));')
rep('            button.setSelected(i2 == i);','            boolean selected = i2 == (i == BATTERY ? TOOLS : i);\n            button.setSelected(selected);')
rep('touch(i2 == i ?','touch(selected ?'); rep('setTextColor(i2 == i ?','setTextColor(selected ?')
rep('        this.body.addView(label("PID Scan"',"""        this.body.addView(button("สุขภาพแบต", new Runnable() {
            @Override
            public void run() {
                show(BATTERY);
            }
        }));
        space(this.body, 12);
        divider(this.body);
        space(this.body, 10);
        this.body.addView(label("PID Scan\"""")
rep('    private void buildHealth() {\n',"""    private void buildHealth() {
        this.body.addView(button("‹ กลับไปเครื่องมือ", new Runnable() {
            @Override
            public void run() {
                show(TOOLS);
            }
        }));
        space(this.body, 10);
""")
rep('    private boolean idleStopped;','    private RaceCockpitView cockpit;\n    private boolean cockpitClosed;\n    private boolean cockpitShown;\n    private boolean idleStopped;')
rep('        setContentView(this.root);\n',"""        this.cockpit = new RaceCockpitView(this, new Runnable() {
            @Override
            public void run() {
                cockpitClosed = true;
                show(DRIVE);
            }
        });
        setContentView(this.root);
""")
rep('                    show(tab);','                    if (tab == DRIVE) {\n                        cockpitClosed = false;\n                    }\n                    show(tab);')
rep('            buildDashboard(i == CHARGE);\n',"""            if (i == DRIVE && landscape()) {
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
""")
rep('        updateReadouts();\n    }\n','        placeCockpit();\n        updateReadouts();\n    }\n')
rep('    private void buildDashboard(',"""    private boolean landscape() {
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

    private void buildDashboard(""")
rep('        Float gps = gpsSpeed();\n',"""        Float gps = gpsSpeed();
        if (this.cockpitShown) {
            this.cockpit.setLink(live, uiState.getConnected() || this.retryAt > 0 || connecting());
            this.cockpit.setValues(live ? d.getSoc() : null, gps, live ? derived.getRangeKm() : null, live ? d.getPowerKw() : null, FULL_SCALE_KW,
                    format(live ? d.getTempC() : null, 0, " °C"), format(d.getDistanceKm(), 1, " km"),
                    format(live ? d.getVoltage() : null, 1, " V"), format(live ? d.getAux12V() : null, 1, " V"));
            return;
        }
""")
rep('import android.content.res.ColorStateList;','import android.content.res.ColorStateList;\nimport android.content.res.Configuration;')
rep('bundle.putInt("tab", this.currentTab);','bundle.putInt("tab", this.currentTab);\n        bundle.putBoolean("cockpitClosed", this.cockpitClosed);')
rep('            this.pendingCsv = bundle.getString("csv");','            this.cockpitClosed = bundle.getBoolean("cockpitClosed");\n            this.pendingCsv = bundle.getString("csv");')
open('java/com/custom/obd2scanner/RaceDashActivity.java','w').write(t)
