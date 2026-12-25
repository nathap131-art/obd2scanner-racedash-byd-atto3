package com.custom.obd2scanner;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.view.View;

/* From the 1.6 APK, classes7.dex. */
final class RaceDashMeter extends View {
    private final int accent;
    private final boolean centered;
    private final Paint paint;
    private final int text;
    private final int track;
    private float value;

    /* JADX INFO: Access modifiers changed from: package-private */
    public RaceDashMeter(Context context, int i, int i2, int i3, boolean z) {
        super(context);
        this.paint = new Paint(1);
        this.track = i;
        this.accent = i2;
        this.text = i3;
        this.centered = z;
        setImportantForAccessibility(2);
    }

    /* JADX INFO: Access modifiers changed from: package-private */
    public void setValue(float f) {
        this.value = Math.max(this.centered ? -1 : 0, Math.min(1.0f, f));
        invalidate();
    }

    @Override // android.view.View
    protected void onDraw(Canvas canvas) {
        float width = getWidth();
        float height = getHeight();
        float f = height / 2.0f;
        this.paint.setColor(this.track);
        canvas.drawRoundRect(0.0f, 0.0f, width, height, f, f, this.paint);
        boolean z = this.centered;
        float f2 = z ? width / 2.0f : 0.0f;
        float f3 = this.value;
        if (f3 != 0.0f) {
            if (z) {
                width /= 2.0f;
            }
            float f4 = (f3 * width) + f2;
            this.paint.setColor(this.accent);
            canvas.drawRoundRect(Math.min(f2, f4), 0.0f, Math.max(f2, f4), height, f, f, this.paint);
        }
        if (this.centered) {
            this.paint.setColor(this.text);
            canvas.drawRect(f2 - 1.0f, 0.0f, f2 + 1.0f, height, this.paint);
        }
    }
}
