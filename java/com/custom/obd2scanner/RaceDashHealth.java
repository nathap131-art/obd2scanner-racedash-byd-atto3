package com.custom.obd2scanner;

import android.os.Handler;
import android.os.Looper;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import kotlin.coroutines.Continuation;
import kotlin.coroutines.CoroutineContext;
import kotlin.coroutines.EmptyCoroutineContext;
import kotlin.coroutines.intrinsics.IntrinsicsKt;

/** Reads battery details from the BMS (7E7), one request at a time. Only services 22 and 19 (read) are sent. */
final class RaceDashHealth {
    static final String CELL_MIN = "22002B";
    static final String CELL_MAX = "22002D";
    static final String TEMP_MIN = "22002F";
    static final String TEMP_MAX = "220031";
    static final String CHARGE_LIMIT = "22000A";
    static final String CHARGE_COUNT = "22000B";
    static final String TOTAL_IN = "220011";
    static final String TOTAL_OUT = "220012";
    static final String CODES = "1902FF";
    static final int MODULES = 10;
    private static final String[] SUMMARY = {CELL_MIN, CELL_MAX, TEMP_MIN, TEMP_MAX, CHARGE_LIMIT, CHARGE_COUNT, TOTAL_IN, TOTAL_OUT, CODES};

    private final Obd2ViewModel model;
    private final Runnable changed;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Map<String, String> replies = new LinkedHashMap<>();
    private boolean running;
    private boolean cancelled;
    private int done;
    private int total;
    private String message = "";
    long readAt;

    RaceDashHealth(Obd2ViewModel model, Runnable changed) {
        this.model = model;
        this.changed = changed;
    }

    /** DID of a module value; each module takes 8 ids from 016C: cell mV at +1 and +3, temperature at +5 and +7. */
    static String moduleCommand(int module, int offset) {
        return String.format(Locale.ROOT, "22%04X", 0x016C + module * 8 + offset);
    }

    void readSummary() {
        List<String> list = new ArrayList<>();
        for (String s : SUMMARY) {
            list.add(s);
        }
        start(list);
    }

    void readModules() {
        List<String> list = new ArrayList<>();
        for (int m = 0; m < MODULES; m++) {
            for (int offset = 1; offset <= 7; offset += 2) {
                list.add(moduleCommand(m, offset));
            }
        }
        start(list);
    }

    void cancel() {
        cancelled = true;
    }

    boolean running() {
        return running;
    }

    String message() {
        return running ? "กำลังอ่าน " + done + "/" + total : message;
    }

    private void start(List<String> commands) {
        if (running || cancelled) {
            return;
        }
        running = true;
        done = 0;
        total = commands.size();
        for (String c : commands) {
            replies.remove(c);
        }
        next(commands, 0);
    }

    private void stop(String text) {
        running = false;
        message = text;
        changed.run();
    }

    private void next(final List<String> commands, final int index) {
        if (cancelled) {
            running = false;
            return;
        }
        UiState state = (UiState) model.getUi().getValue();
        if (!state.getConnected()) {
            stop("เชื่อมต่อ OBD ก่อนอ่านค่า");
            return;
        }
        if (state.getScan().getRunning()) {
            stop("รอให้การสแกน PID เสร็จก่อน");
            return;
        }
        if (index == commands.size()) {
            boolean any = false;
            for (String c : commands) {
                any |= replies.get(c) != null && payload(c) != null;
            }
            if (any) {
                readAt = System.currentTimeMillis();
            }
            stop(any ? "" : "รถไม่ตอบค่าเหล่านี้ เปิดรถเป็น ON/READY แล้วลองใหม่");
            return;
        }
        done = index;
        changed.run();
        final String command = commands.get(index);
        Continuation<String> reply = new Continuation<String>() {
            @Override
            public CoroutineContext getContext() {
                return EmptyCoroutineContext.INSTANCE;
            }

            @Override
            public void resumeWith(final Object result) {
                main.post(new Runnable() {
                    @Override
                    public void run() {
                        replies.put(command, result instanceof String ? (String) result : null);
                        next(commands, index + 1);
                    }
                });
            }
        };
        Object sent;
        try {
            sent = model.diagnosticLink().send(command, 1800L, Obd2ViewModel.BMS_HEADER, reply);
        } catch (RuntimeException e) {
            sent = null;
        }
        if (sent != IntrinsicsKt.getCOROUTINE_SUSPENDED()) {
            reply.resumeWith(sent);
        }
    }

    private byte[] payload(String command) {
        String raw = replies.get(command);
        if (raw == null) {
            return null;
        }
        String marker = command.startsWith("19") ? "5902" : "62" + command.substring(2);
        try {
            return BatteryDiagnostics.payload(raw, marker);
        } catch (RuntimeException e) {
            return null;
        }
    }

    Integer word(String command) {
        byte[] p = payload(command);
        return p == null || p.length < 2 ? null : (p[0] & 255) | (p[1] & 255) << 8;
    }

    Integer millivolts(String command) {
        Integer v = word(command);
        return v == null || v < 1000 || v > 5000 ? null : v;
    }

    Integer temperature(String command) {
        byte[] p = payload(command);
        if (p == null || p.length == 0) {
            return null;
        }
        int t = (p[0] & 255) - 40;
        return t > 100 ? null : t;
    }

    Double chargeLimitKw() {
        Integer v = word(CHARGE_LIMIT);
        return v == null || v > 3000 ? null : v / 10.0;
    }

    /** Null when the BMS gave no usable answer; empty when it reported no codes. */
    List<String> codes() {
        String raw = replies.get(CODES);
        try {
            return raw == null ? null : BatteryDiagnostics.batteryCodes(raw);
        } catch (RuntimeException e) {
            return null;
        }
    }
}
