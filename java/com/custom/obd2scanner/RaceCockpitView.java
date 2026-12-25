package com.custom.obd2scanner;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.DashPathEffect;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.view.MotionEvent;
import android.view.View;

/** Full-screen landscape dashboard for the car display. Drawn in units of a 1280-wide layout, scaled to fit. */
final class RaceCockpitView extends View {
    static final int TOP = 0xFF13233A;
    static final int BOTTOM = 0xFF070D17;
    private static final int PANEL = 0xFF14263C;
    private static final int CYAN = 0xFF45DDF0;
    private static final int GREEN = 0xFF45E07A;
    private static final int AMBER = 0xFFFFC24A;
    private static final int WHITE = 0xFFF4F8FC;
    private static final int SOFT = 0xFFB4C4D6;
    private static final int OFF = 0xFF2C445E;
    private static final float MAX_KMH = 180f;
    private static final float START = 150f;
    private static final float SWEEP = 240f;
    private static final int SEGMENTS = 25;

    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path path = new Path();
    private final RectF rect = new RectF();
    private final Typeface bold = Typeface.create("sans-serif-condensed", Typeface.BOLD);
    private final Typeface plain = Typeface.create("sans-serif-medium", Typeface.NORMAL);
    private final Runnable close;
    private final RectF closeArea = new RectF();

    private String link = "";
    private int linkColor = SOFT;
    private Float soc;
    private Float speed;
    private Float range;
    private Float power;
    private float fullScale = 150f;
    private final String[] cells = {"—", "—", "—", "—"};
    private static final String[] CELL_NAMES = {"อุณหภูมิแบต", "ระยะทริป (GPS)", "แรงดันแพ็ก", "แบตเตอรี่ 12V"};

    RaceCockpitView(Context context, Runnable close) {
        super(context);
        this.close = close;
        setContentDescription("หน้าปัด Race Dash");
    }

    void setLink(boolean live, boolean waiting) {
        link = live ? "OBD พร้อม" : waiting ? "รอข้อมูล OBD" : "ไม่ได้ต่อ OBD";
        linkColor = live ? GREEN : waiting ? AMBER : SOFT;
    }

    void setValues(Float soc, Float speed, Float range, Float power, float fullScale, String temperature, String trip, String volts, String aux) {
        this.soc = soc;
        this.speed = speed;
        this.range = range;
        this.power = power;
        this.fullScale = fullScale;
        cells[0] = temperature;
        cells[1] = trip;
        cells[2] = volts;
        cells[3] = aux;
        invalidate();
    }

    @Override
    protected void onDraw(Canvas c) {
        float scale = Math.min(getWidth() / 1280f, getHeight() / 620f);
        if (scale <= 0) {
            return;
        }
        paint.setStyle(Paint.Style.FILL);
        paint.setShader(new LinearGradient(0, 0, 0, getHeight(), TOP, BOTTOM, Shader.TileMode.CLAMP));
        c.drawRect(0, 0, getWidth(), getHeight(), paint);
        paint.setShader(null);
        c.save();
        c.scale(scale, scale);
        float w = getWidth() / scale;
        float h = getHeight() / scale;
        float mid = w / 2;

        text(c, "ATTO 3  /  RACE DASH", 36, 40, 19, SOFT, plain, Paint.Align.LEFT, false);
        text(c, "ปิด ×", w - 36, 42, 24, CYAN, plain, Paint.Align.RIGHT, false);
        closeArea.set((w - 170) * scale, 0, w * scale, 84 * scale);

        float cellsTop = h - 128;
        float strip = cellsTop - 52;
        float radius = Math.min(212, (strip - 74) / 1.62f);
        float cy = 52 + radius;
        gauge(c, mid, cy, radius);

        float side = Math.max(190, (mid - radius) / 2);
        float base = cy - radius * 0.42f;
        status(c, side, base, link, linkColor);
        text(c, "แบตคงเหลือ", side, base + 52, 25, SOFT, plain, Paint.Align.CENTER, false);
        int batteryColor = soc != null && soc < 15 ? AMBER : GREEN;
        text(c, soc == null ? "—" : Math.round(soc) + "%", side, base + 128, 82, batteryColor, bold, Paint.Align.CENTER, true);
        int lit = soc == null ? 0 : Math.round(Math.max(0, Math.min(100, soc)) / 5);
        for (int i = 0; i < 20; i++) {
            paint.setColor(i < lit ? batteryColor : OFF);
            float x = side - 110 + i * 11;
            c.drawRect(x, base + 150, x + 8, base + 172, paint);
        }

        float right = w - side;
        status(c, right, base, speed == null ? "รอ GPS" : "GPS พร้อม", speed == null ? AMBER : GREEN);
        text(c, "ระยะทางโดยประมาณ", right, base + 52, 25, SOFT, plain, Paint.Align.CENTER, false);
        text(c, range == null ? "—" : Math.round(range) + " km", right, base + 128, 78, CYAN, bold, Paint.Align.CENTER, true);
        paint.setColor(0xFF9DB4C8);
        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeWidth(3);
        paint.setPathEffect(new DashPathEffect(new float[]{12, 8}, 0));
        path.reset();
        path.moveTo(right - 92, base + 161);
        path.lineTo(right + 92, base + 161);
        c.drawPath(path, paint);
        paint.setPathEffect(null);
        paint.setColor(CYAN);
        paint.setStrokeWidth(4);
        c.drawCircle(right - 102, base + 161, 7, paint);
        paint.setStyle(Paint.Style.FILL);
        c.drawCircle(right + 102, base + 161, 9, paint);

        strip(c, w, strip);

        rect.set(28, cellsTop, w - 28, h - 16);
        paint.setColor(PANEL);
        c.drawRoundRect(rect, 14, 14, paint);
        float cell = rect.width() / 4;
        for (int i = 0; i < 4; i++) {
            float x = rect.left + cell * (i + 0.5f);
            text(c, CELL_NAMES[i], x, cellsTop + 42, 23, SOFT, plain, Paint.Align.CENTER, false);
            text(c, cells[i], x, cellsTop + 91, 42, WHITE, bold, Paint.Align.CENTER, true);
            if (i > 0) {
                paint.setColor(OFF);
                c.drawRect(rect.left + cell * i, cellsTop + 20, rect.left + cell * i + 1.5f, h - 36, paint);
            }
        }
        c.restore();
    }

    private void gauge(Canvas c, float x, float y, float r) {
        paint.setShader(new RadialGradient(x, y + r * 0.1f, r, 0xFF17456B, 0x0017456B, Shader.TileMode.CLAMP));
        c.drawCircle(x, y, r, paint);
        paint.setShader(null);
        float ratio = speed == null ? 0 : Math.max(0, Math.min(1, speed / MAX_KMH));
        rect.set(x - r, y - r, x + r, y + r);
        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeWidth(9);
        paint.setColor(0xFF2B5878);
        c.drawArc(rect, START, SWEEP, false, paint);
        if (ratio > 0) {
            paint.setColor(CYAN);
            c.drawArc(rect, START, SWEEP * ratio, false, paint);
        }
        paint.setStyle(Paint.Style.FILL);
        for (int kmh = 0; kmh <= 180; kmh += 5) {
            boolean major = kmh % 30 == 0;
            double a = Math.toRadians(START + SWEEP * kmh / MAX_KMH);
            float cos = (float) Math.cos(a);
            float sin = (float) Math.sin(a);
            float inner = r - (major ? 32 : 20);
            paint.setColor(major ? WHITE : 0xFF7F9BB3);
            paint.setStrokeWidth(major ? 4.5f : 2);
            c.drawLine(x + cos * inner, y + sin * inner, x + cos * (r - 10), y + sin * (r - 10), paint);
            if (major) {
                text(c, Integer.toString(kmh), x + cos * (r - 55), y + sin * (r - 55) + 8, 22, WHITE, plain, Paint.Align.CENTER, false);
            }
        }
        c.save();
        c.rotate(START + SWEEP * ratio, x, y);
        path.reset();
        path.moveTo(x + r - 14, y);
        path.lineTo(x + r + 16, y - 12);
        path.lineTo(x + r + 16, y + 12);
        path.close();
        paint.setColor(WHITE);
        c.drawPath(path, paint);
        c.restore();
        text(c, speed == null ? "—" : Integer.toString(Math.round(speed)), x, y + r * 0.24f, r * 0.68f, WHITE, bold, Paint.Align.CENTER, true);
        text(c, "km/h", x, y + r * 0.46f, 31, CYAN, bold, Paint.Align.CENTER, true);
    }

    private void strip(Canvas c, float w, float y) {
        float mid = w / 2;
        text(c, "รับคืน / ชาร์จ", 36, y - 14, 24, GREEN, plain, Paint.Align.LEFT, false);
        text(c, "จ่ายไฟ", w - 36, y - 14, 24, CYAN, plain, Paint.Align.RIGHT, false);
        text(c, power == null ? "— kW" : String.format(java.util.Locale.US, "%.1f kW", power), mid, y - 14, 38, WHITE, bold, Paint.Align.CENTER, true);
        float step = (mid - 40) / SEGMENTS;
        // Below 0.3 kW is standby noise, the same limit the app uses to detect charging.
        int lit = power == null || Math.abs(power) < 0.3f ? 0 : Math.min(SEGMENTS, (int) Math.ceil(Math.abs(power) / fullScale * SEGMENTS));
        for (int i = 0; i < SEGMENTS; i++) {
            float gap = step * 0.16f;
            paint.setColor(i < lit && power > 0 ? CYAN : OFF);
            c.drawRect(mid + 4 + i * step + gap, y, mid + 4 + (i + 1) * step, y + 24, paint);
            paint.setColor(i < lit && power < 0 ? GREEN : OFF);
            c.drawRect(mid - 4 - (i + 1) * step, y, mid - 4 - i * step - gap, y + 24, paint);
        }
        paint.setColor(WHITE);
        c.drawRect(mid - 2, y - 5, mid + 2, y + 29, paint);
    }

    private void status(Canvas c, float x, float y, String value, int color) {
        text(c, value, x + 14, y, 29, WHITE, plain, Paint.Align.CENTER, false);
        float half = paint.measureText(value) / 2;
        paint.setColor(color);
        c.drawCircle(x + 14 - half - 22, y - 10, 9, paint);
    }

    private void text(Canvas c, String value, float x, float y, float size, int color, Typeface face, Paint.Align align, boolean slanted) {
        paint.setStyle(Paint.Style.FILL);
        paint.setTypeface(face);
        paint.setTextSize(size);
        paint.setTextSkewX(slanted ? -0.12f : 0);
        paint.setTextAlign(align);
        paint.setColor(color);
        c.drawText(value, x, y, paint);
    }

    @Override
    public boolean onTouchEvent(MotionEvent event) {
        boolean onClose = closeArea.contains(event.getX(), event.getY());
        if (event.getAction() == MotionEvent.ACTION_DOWN) {
            return onClose;
        }
        if (event.getAction() == MotionEvent.ACTION_UP && onClose) {
            performClick();
        }
        return true;
    }

    @Override
    public boolean performClick() {
        super.performClick();
        close.run();
        return true;
    }
}
