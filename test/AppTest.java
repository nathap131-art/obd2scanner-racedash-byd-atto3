package com.custom.obd2scanner;
import static org.junit.Assert.*;
import android.app.*; import android.content.*; import android.graphics.*; import android.view.*; import android.widget.*; import android.os.*;
import java.io.*; import java.nio.file.*; import java.util.*;
import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.android.controller.ActivityController; import org.robolectric.annotation.*; import org.robolectric.shadows.*;
@RunWith(RobolectricTestRunner.class) @Config(sdk=34, qualifiers="w411dp-h891dp-xhdpi") @GraphicsMode(GraphicsMode.Mode.NATIVE) @LooperMode(LooperMode.Mode.PAUSED)
public class AppTest {
  static final int PORT=Integer.getInteger("port"); static final String STATE=System.getProperty("state");
  Application app; ActivityController<RaceDashActivity> c; RaceDashActivity a;
  void dbg(String w) throws Exception { StringBuilder b=new StringBuilder("STATUS "+w); for(String n:"visible serviceWanted idleStopped activeAt retryAt retryCount hadConnection userDisconnected latestGoodSample lastObservedSample".split(" ")){ java.lang.reflect.Field f=RaceDashActivity.class.getDeclaredField(n); f.setAccessible(true); b.append(" "+n+"="+f.get(a)); } UiState u=(UiState)new androidx.lifecycle.ViewModelProvider(a).get(Obd2ViewModel.class).getUi().getValue(); System.out.println(b+" now="+SystemClock.elapsedRealtime()+" nano="+System.nanoTime()+" conn="+u.getConnected()+" p="+u.getData().getPowerKw()+" st="+u.getData().getStatus()+" chg="+u.getData().isCharging()); }
  static void state(String s) throws Exception { Files.write(Paths.get(STATE),(s+"\n").getBytes()); }
  void pump(double sec) throws Exception { android.net.ConnectivityManager cm=app.getSystemService(android.net.ConnectivityManager.class); long end=System.nanoTime()+(long)(sec*1e9); while(System.nanoTime()<end){ Thread.sleep(40); for(android.net.ConnectivityManager.NetworkCallback n:new ArrayList<>(Shadows.shadowOf(cm).getNetworkCallbacks())) n.onUnavailable(); ShadowSystemClock.advanceBy(java.time.Duration.ofMillis(40)); ShadowLooper.idleMainLooper(); } }
  String texts(){ StringBuilder b=new StringBuilder(); walk(a.getWindow().getDecorView(),b); return b.toString(); }
  void walk(View v,StringBuilder b){ if(v instanceof TextView) b.append(((TextView)v).getText()).append('|'); if(v instanceof ViewGroup) for(int i=0;i<((ViewGroup)v).getChildCount();i++) walk(((ViewGroup)v).getChildAt(i),b); }
  void shot(String n) throws Exception { View d=a.getWindow().getDecorView(); d.measure(View.MeasureSpec.makeMeasureSpec(822,1<<30),View.MeasureSpec.makeMeasureSpec(1782,1<<30)); d.layout(0,0,822,1782); Bitmap b=Bitmap.createBitmap(822,1782,Bitmap.Config.ARGB_8888); d.draw(new Canvas(b)); try(OutputStream o=new FileOutputStream("shots/"+n+".png")){b.compress(Bitmap.CompressFormat.PNG,100,o);} }
  void has(String s){ String t=texts(); if(!t.contains(s)){ UiState u=(UiState)new androidx.lifecycle.ViewModelProvider(a).get(Obd2ViewModel.class).getUi().getValue(); System.out.println("STATUS "+u.getStatus()+" LOGS "+u.getLogs()); } assertTrue("missing "+s+" in "+t, t.contains(s)); }
  void open(boolean wifi){ app=RuntimeEnvironment.getApplication();
    Shadows.shadowOf(app).grantPermissions("android.permission.ACCESS_FINE_LOCATION","android.permission.BLUETOOTH_CONNECT","android.permission.BLUETOOTH_SCAN","android.permission.POST_NOTIFICATIONS");
    if(wifi){ app.getSharedPreferences("obd_wifi",0).edit().putString("host","127.0.0.1").putInt("port",PORT).commit(); app.getSharedPreferences("racedash_ui",0).edit().putBoolean("last_wifi",true).commit(); }
    c=Robolectric.buildActivity(RaceDashActivity.class).setup(); a=c.get(); }
  @After public void done(){ if(c!=null) try{ c.pause().stop().destroy(); }catch(Throwable t){} }
  @Test public void offlineScreens() throws Exception { open(false); for(int i=0;i<5;i++){ a.show(i); pump(.2); shot("offline"+i);} a.show(3); has("1.7.2"); assertNull(Shadows.shadowOf(app).getNextStartedService()); }
  @Test public void chargeAndHealth() throws Exception {
    state("charge"); open(true); pump(9); has("ข้อมูล OBD สด"); shot("drive-parked");
    Intent s=Shadows.shadowOf(app).getNextStartedService(); assertNotNull(s); assertTrue(s.getComponent().getClassName().endsWith("RaceDashService"));
    assertTrue((a.getWindow().getAttributes().flags&128)!=0);
    org.robolectric.android.controller.ServiceController<RaceDashService> sc=Robolectric.buildService(RaceDashService.class,s).create().startCommand(0,1); assertTrue(RaceDashService.running);
    a.show(1); pump(2); shot("charge"); has("|6.9|"); has("80%  "); has("กำลังชาร์จ"); assertEquals(0,a.getWindow().getAttributes().flags&128);
    a.show(4); pump(7); shot("battery"); has("9 mV"); has("88.2 kW"); has("5210 / 4980 kWh"); has("143 ครั้ง"); has("28–35 °C"); has("ไม่มีรหัส");
    a.show(2); a.show(4); for(View v: a.getWindow().getDecorView().getTouchables()) if(v instanceof Button && ((Button)v).getText().toString().contains("โมดูล")) v.performClick();
    pump(14); shot("modules"); has("3319–3329 mV");
    // recording with the app in the background
    c.pause().stop(); double before=RaceDashHistory.get(app).currentEnergy(); pump(4); assertTrue(RaceDashHistory.get(app).currentEnergy()>before);
    assertNotNull(app.getSystemService(NotificationManager.class)); c.start().resume(); sc.destroy(); assertFalse(RaceDashService.running); }
  @Test public void reconnectsAndIdleStops() throws Exception {
    state("drive"); open(true); pump(9); has("ข้อมูล OBD สด"); has("51.6 kW"); shot("drive");
    a.show(0); state("dead"); c.pause().stop(); pump(9); dbg("bg"); 
    ShadowSystemClock.advanceBy(java.time.Duration.ofMinutes(31)); ShadowLooper.idleMainLooper(); dbg("jump"); pump(2); dbg("after");
    assertFalse(((UiState)new androidx.lifecycle.ViewModelProvider(a).get(Obd2ViewModel.class).getUi().getValue()).getConnected());
    state("drive"); c.start().resume(); pump(9); has("ข้อมูล OBD สด"); }
  View content(){ return ((ViewGroup)a.findViewById(android.R.id.content)).getChildAt(0); }
  void wide(String n,int w,int h) throws Exception { View d=content(); d.measure(View.MeasureSpec.makeMeasureSpec(w,1<<30),View.MeasureSpec.makeMeasureSpec(h,1<<30)); d.layout(0,0,w,h); Bitmap b=Bitmap.createBitmap(w,h,Bitmap.Config.ARGB_8888); d.draw(new Canvas(b)); try(OutputStream o=new FileOutputStream("shots/"+n+".png")){b.compress(Bitmap.CompressFormat.PNG,100,o);} }
  @Test @Config(sdk=34,qualifiers="w960dp-h540dp-land-xhdpi") public void cockpit() throws Exception { state("drive"); open(true); assertTrue(content() instanceof RaceCockpitView); wide("cockpit-off",1920,940);
    android.location.LocationManager lm=app.getSystemService(android.location.LocationManager.class); Shadows.shadowOf(lm).setProviderEnabled("gps",true); pump(9);
    android.location.Location l=new android.location.Location("gps"); l.setSpeed(49/3.6f); l.setTime(System.currentTimeMillis()); l.setElapsedRealtimeNanos(SystemClock.elapsedRealtimeNanos()); l.setAccuracy(3); l.setLatitude(13.7); l.setLongitude(100.5); Shadows.shadowOf(lm).simulateLocation(l); pump(1);
    wide("cockpit",1920,940); wide("cockpit-small",1280,620); assertTrue((a.getWindow().getAttributes().flags&128)!=0);
    View v=content(); v.dispatchTouchEvent(MotionEvent.obtain(0,0,0,1240,30,0)); v.dispatchTouchEvent(MotionEvent.obtain(0,5,1,1240,30,0)); assertFalse(content() instanceof RaceCockpitView); has("เปิดหน้าปัด"); wide("land-tabs",1920,940);
    a.show(1); a.show(0); assertFalse(content() instanceof RaceCockpitView);
    for(View b: content().getTouchables()) if(b instanceof Button && ((Button)b).getText().toString().contains("เปิดหน้าปัด")) { b.performClick(); break; } assertTrue(content() instanceof RaceCockpitView);
    state("charge"); pump(2); wide("cockpit-charge",1920,940);
    RuntimeEnvironment.setQualifiers("w540dp-h960dp-port-xhdpi"); a.onConfigurationChanged(a.getResources().getConfiguration()); assertFalse(content() instanceof RaceCockpitView); }
  @Test public void history() throws Exception { open(false); RaceDashHistory h=RaceDashHistory.get(app);
    Atto3Data d=new Atto3Data(); long t=1767000000000L; 
    for(int i=0;i<=400;i++){ float soc=40+i*0.1f; h.sample(true,data(soc,-7f,i*0.0585f),4.5,t+i*10000L);} h.finish();
    RaceDashHistory.Capacity cap=h.capacity(60.48); assertEquals(58.5,cap.kwh,0.1); assertEquals(1,cap.sessions);
    // regen blip is not a charge; a session with a gap is kept but not used for capacity
    h.sample(true,data(50,-30f,30f),4.5,t+9000000L); h.sample(true,data(50,-30f,30.1f),4.5,t+9003000L); h.finish();
    h.sample(true,data(30,-7f,31f),4.5,t+10000000L); h.sample(true,data(80,-7f,40f),4.5,t+10900000L); h.finish();
    assertEquals(2,h.entries(0).size()); assertEquals(1,h.capacity(60.48).sessions); assertEquals(3,h.csv().split("\n").length);
    a.show(2); pump(.2); shot("history"); a.show(4); a.onBackPressed(); has("PID Scan"); has("สุขภาพแบต"); a.show(4); pump(.2); has("58.5 kWh (97%)"); shot("capacity");
    assertEquals("1 ชม. 20 นาที",RaceDashActivity.duration(4/3f)); }
  static Atto3Data data(float soc,float kw,float in){ return new Atto3Data(soc,430f,-16f,kw,30,0f,30f,0f,0f,0f,0f,in,0f,true,13f,0f,0f,0f,0f,0f,null,"Connected (BYD Atto 3)"); }
}
