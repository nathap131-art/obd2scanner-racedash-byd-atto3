package com.custom.obd2scanner;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;

/** Charging history. One instance per process, so rotating or a theme change does not split a session. */
final class RaceDashHistory extends SQLiteOpenHelper {
    /** Shorter "charging" is regen braking seen while GPS speed was missing. */
    static final long MIN_SESSION_MS = 60000L;
    /** A longer hole means energy was missed: the session cannot be used to estimate capacity. */
    static final long MAX_GAP_MS = 30000L;
    private static RaceDashHistory instance;

    private final Context context;
    private Session current;
    private long lastPersisted;

    static final class Entry {
        final long started;
        final long ended;
        final boolean charge;
        final Double distance;
        final Double energy;
        final Double socStart;
        final Double socEnd;
        final Double peak;
        final Double cost;

        Entry(long started, long ended, boolean charge, Double distance, Double energy, Double socStart, Double socEnd, Double peak, Double cost) {
            this.started = started;
            this.ended = ended;
            this.charge = charge;
            this.distance = distance;
            this.energy = energy;
            this.socStart = socStart;
            this.socEnd = socEnd;
            this.peak = peak;
            this.cost = cost;
        }
    }

    static final class Capacity {
        final double kwh;
        final int sessions;

        Capacity(double kwh, int sessions) {
            this.kwh = kwh;
            this.sessions = sessions;
        }
    }

    private static final class Session {
        long started;
        long ended;
        double startKwh;
        double energy;
        double peak;
        double price;
        Double socStart;
        Double socEnd;
        boolean complete = true;
    }

    static synchronized RaceDashHistory get(Context context) {
        if (instance == null) {
            instance = new RaceDashHistory(context.getApplicationContext());
        }
        return instance;
    }

    RaceDashHistory(Context context) {
        super(context, "racedash_charge_history.db", null, 1);
        this.context = context;
    }

    @Override
    public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE charges (started INTEGER PRIMARY KEY, ended INTEGER NOT NULL, energy REAL NOT NULL, soc_start REAL, soc_end REAL, peak REAL NOT NULL, cost REAL NOT NULL, complete INTEGER NOT NULL)");
    }

    @Override
    public void onUpgrade(SQLiteDatabase db, int from, int to) {
    }

    void sample(boolean charging, Atto3Data data, double price, long now) {
        if (!charging) {
            finish();
            return;
        }
        double total = data.getChargedKwh();
        if (!Double.isFinite(total) || !valid(data.getPowerKw())) {
            return;
        }
        if (current != null && total < current.startKwh) {
            finish();
        }
        Double soc = soc(data.getSoc());
        if (current == null) {
            current = new Session();
            current.started = now;
            current.ended = now;
            current.startKwh = total;
            current.price = price;
            lastPersisted = 0;
        }
        if (now - current.ended > MAX_GAP_MS) {
            current.complete = false;
        }
        current.ended = now;
        current.energy = Math.max(0, total - current.startKwh);
        current.peak = Math.max(current.peak, -data.getPowerKw());
        if (soc != null) {
            if (current.socStart == null) {
                current.socStart = soc;
            }
            current.socEnd = soc;
        }
        if (now - lastPersisted >= 10000) {
            checkpoint();
        }
    }

    void checkpoint() {
        Session s = current;
        if (s == null || s.energy < 0.01 || s.ended - s.started < MIN_SESSION_MS) {
            return;
        }
        ContentValues v = new ContentValues();
        v.put("started", s.started);
        v.put("ended", s.ended);
        v.put("energy", s.energy);
        v.put("soc_start", s.socStart);
        v.put("soc_end", s.socEnd);
        v.put("peak", s.peak);
        v.put("cost", s.energy * s.price);
        v.put("complete", s.complete ? 1 : 0);
        getWritableDatabase().insertWithOnConflict("charges", null, v, SQLiteDatabase.CONFLICT_REPLACE);
        lastPersisted = s.ended;
    }

    void finish() {
        checkpoint();
        current = null;
    }

    double currentEnergy() {
        return current == null ? 0 : current.energy;
    }

    double currentCost() {
        return current == null ? 0 : current.energy * current.price;
    }

    Double currentStartSoc() {
        return current == null ? null : current.socStart;
    }

    /** Median capacity from the last five unbroken charges that covered at least 20% of the battery. */
    Capacity capacity(double nominal) {
        List<Double> values = new ArrayList<>();
        try (Cursor c = getReadableDatabase().rawQuery("SELECT energy / (soc_end - soc_start) * 100 FROM charges WHERE complete = 1 AND soc_end - soc_start >= 20 ORDER BY started DESC LIMIT 5", null)) {
            while (c.moveToNext()) {
                double kwh = c.getDouble(0);
                if (kwh > nominal * 0.5 && kwh < nominal * 1.2) {
                    values.add(kwh);
                }
            }
        }
        if (values.isEmpty()) {
            return null;
        }
        Collections.sort(values);
        int n = values.size();
        double median = n % 2 == 1 ? values.get(n / 2) : (values.get(n / 2 - 1) + values.get(n / 2)) / 2;
        return new Capacity(median, n);
    }

    List<Entry> entries(int limit) {
        String tail = limit > 0 ? " LIMIT " + limit : "";
        List<Entry> out = new ArrayList<>();
        try (Cursor c = TripHistory.get(context).getReadableDatabase().rawQuery("SELECT started, ended, distance, energy, soc_start, soc_end FROM trips ORDER BY started DESC" + tail, null)) {
            while (c.moveToNext()) {
                out.add(new Entry(c.getLong(0), c.getLong(1), false, real(c, 2), real(c, 3), real(c, 4), real(c, 5), null, null));
            }
        }
        try (Cursor c = getReadableDatabase().rawQuery("SELECT started, ended, energy, soc_start, soc_end, peak, cost FROM charges ORDER BY started DESC" + tail, null)) {
            while (c.moveToNext()) {
                out.add(new Entry(c.getLong(0), c.getLong(1), true, null, real(c, 2), real(c, 3), real(c, 4), real(c, 5), real(c, 6)));
            }
        }
        Collections.sort(out, new Comparator<Entry>() {
            @Override
            public int compare(Entry a, Entry b) {
                return Long.compare(b.started, a.started);
            }
        });
        return limit > 0 && out.size() > limit ? new ArrayList<>(out.subList(0, limit)) : out;
    }

    String csv() {
        StringBuilder sb = new StringBuilder("type,started_utc,ended_utc,distance_km,energy_kwh,soc_start_percent,soc_end_percent,peak_kw,estimated_cost_thb\n");
        for (Entry e : entries(0)) {
            sb.append(e.charge ? "charge" : "drive").append(',').append(Instant.ofEpochMilli(e.started)).append(',').append(Instant.ofEpochMilli(e.ended));
            for (Double d : new Double[]{e.distance, e.energy, e.socStart, e.socEnd, e.peak, e.cost}) {
                sb.append(',').append(d == null ? "" : d.toString());
            }
            sb.append('\n');
        }
        return sb.toString();
    }

    private static Double real(Cursor c, int i) {
        return c.isNull(i) ? null : c.getDouble(i);
    }

    private static boolean valid(Float f) {
        return f != null && !f.isNaN() && !f.isInfinite();
    }

    private static Double soc(Float f) {
        return !valid(f) || f < 0 || f > 100 ? null : f.doubleValue();
    }
}
