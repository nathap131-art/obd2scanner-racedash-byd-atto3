import os
R='androidx.test.runner.lifecycle.'; P='androidx.test.runner.intent.'
f={
R+'Stage':'public enum Stage {PRE_ON_CREATE,CREATED,STARTED,RESUMED,PAUSED,STOPPED,RESTARTED,DESTROYED}',
R+'ApplicationStage':'public enum ApplicationStage {PRE_ON_CREATE,CREATED}',
R+'ActivityLifecycleCallback':'public interface ActivityLifecycleCallback { void onActivityLifecycleChanged(android.app.Activity a, Stage s); }',
R+'ActivityLifecycleMonitor':'public interface ActivityLifecycleMonitor { void addLifecycleCallback(ActivityLifecycleCallback c); void removeLifecycleCallback(ActivityLifecycleCallback c); Stage getLifecycleStageOf(android.app.Activity a); java.util.Collection<android.app.Activity> getActivitiesInStage(Stage s); }',
R+'ApplicationLifecycleMonitor':'public interface ApplicationLifecycleMonitor {}',
R+'ActivityLifecycleMonitorRegistry':'public class ActivityLifecycleMonitorRegistry { static ActivityLifecycleMonitor i; public static ActivityLifecycleMonitor getInstance(){return i;} public static void registerInstance(ActivityLifecycleMonitor m){i=m;} }',
R+'ApplicationLifecycleMonitorRegistry':'public class ApplicationLifecycleMonitorRegistry { public static void registerInstance(ApplicationLifecycleMonitor m){} }',
P+'IntentMonitor':'public interface IntentMonitor {}',
P+'IntentMonitorRegistry':'public class IntentMonitorRegistry { public static void registerInstance(IntentMonitor m){} }',
P+'IntentStubber':'public interface IntentStubber { android.app.Instrumentation.ActivityResult getActivityResultForIntent(android.content.Intent i); }',
P+'IntentStubberRegistry':'public class IntentStubberRegistry { public static boolean isLoaded(){return false;} public static IntentStubber getInstance(){return null;} }',
'androidx.test.internal.runner.intent.IntentMonitorImpl':'public class IntentMonitorImpl implements androidx.test.runner.intent.IntentMonitor { public void signalIntent(android.content.Intent i){} }',
'androidx.test.internal.runner.lifecycle.ApplicationLifecycleMonitorImpl':'public class ApplicationLifecycleMonitorImpl implements androidx.test.runner.lifecycle.ApplicationLifecycleMonitor { public void signalLifecycleChange(android.app.Application a, androidx.test.runner.lifecycle.ApplicationStage s){} }',
'androidx.test.internal.runner.lifecycle.ActivityLifecycleMonitorImpl':'''import androidx.test.runner.lifecycle.*; import android.app.Activity; import java.util.*; public class ActivityLifecycleMonitorImpl implements ActivityLifecycleMonitor { Map<Activity,Stage> m=new HashMap<>();
 public void signalLifecycleChange(Stage s, Activity a){m.put(a,s);} public void addLifecycleCallback(ActivityLifecycleCallback c){} public void removeLifecycleCallback(ActivityLifecycleCallback c){} public Stage getLifecycleStageOf(Activity a){return m.get(a);} public Collection<Activity> getActivitiesInStage(Stage s){List<Activity> l=new ArrayList<>(); for(Map.Entry<Activity,Stage> e:m.entrySet()) if(e.getValue()==s) l.add(e.getKey()); return l;} }''',
'androidx.test.internal.platform.util.TestOutputEmitter':'public class TestOutputEmitter { public static void dumpThreadStates(String s){} }',
'androidx.test.internal.platform.app.ActivityInvoker':'public interface ActivityInvoker {}',
'androidx.test.platform.app.InstrumentationRegistry':'public class InstrumentationRegistry { static android.app.Instrumentation i; public static android.app.Instrumentation getInstrumentation(){return i;} public static void registerInstance(android.app.Instrumentation x, android.os.Bundle b){i=x;} }',
'androidx.test.espresso.IdlingResource':'public interface IdlingResource { String getName(); boolean isIdleNow(); void registerIdleTransitionCallback(ResourceCallback c); interface ResourceCallback { void onTransitionToIdle(); } }',
'androidx.test.espresso.IdlingRegistry':'public class IdlingRegistry { static IdlingRegistry i=new IdlingRegistry(); public static IdlingRegistry getInstance(){return i;} public java.util.Collection<IdlingResource> getResources(){return new java.util.ArrayList<>();} public java.util.Collection<android.os.Looper> getLoopers(){return new java.util.ArrayList<>();} }'}
for k,v in f.items():
    p,_=k.rsplit('.',1); d='stub/'+p.replace('.','/'); os.makedirs(d,exist_ok=True); open('stub/'+k.replace('.','/')+'.java','w').write('package '+p+';\n'+v)
