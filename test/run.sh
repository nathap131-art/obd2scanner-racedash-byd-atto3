#!/usr/bin/env bash
# Run the Robolectric tests against a fake ELM327 adapter, in parallel. Usage: test/run.sh [testName...]
# Run tools/build.sh first. Screenshots go to work/test/shots.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
export LC_ALL=C.UTF-8
unset JAVA_TOOL_OPTIONS _JAVA_OPTIONS
cd "$root/work/test"
apk=$(ls -t "$root"/work/dist/*.apk | head -1)
android="$root/work/lib/android-all.jar"
rm -rf out stub; mkdir -p out/com/android/tools shots
python3 "$root/test/stubs.py"
printf 'android_merged_manifest=%s\nandroid_resource_apk=%s\nandroid_custom_package=com.custom.obd2scanner.racedash\n' \
  "$root/work/apk/AndroidManifest.xml" "$apk" > out/com/android/tools/test_config.properties
cp="out:$root/work/classes:$root/work/lib/app.jar:$(ls lib/*.jar | tr '\n' ':')"
cat > One.java <<'J'
import org.junit.runner.*;
public class One { public static void main(String[] x) throws Exception {
  Result r = new JUnitCore().run(Request.method(Class.forName("com.custom.obd2scanner.AppTest"), x[0]));
  for (org.junit.runner.notification.Failure f : r.getFailures()) System.out.println("FAIL " + x[0] + " " + f.getTrace());
  if (r.wasSuccessful()) System.out.println("PASS " + x[0]);
  System.exit(r.wasSuccessful() ? 0 : 1); } }
J
javac -nowarn -encoding UTF-8 -cp "$cp:$android" -d out $(find stub -name '*.java') "$root/test/AppTest.java" One.java
[ $# -gt 0 ] || set -- offlineScreens chargeAndHealth reconnectsAndIdleStops history cockpit
port=35100; pids=()
for t in "$@"; do
  port=$((port+1)); echo drive > "st$port"; rm -f "st$port.log"
  ( python3 "$root/test/elm.py" $port "$PWD/st$port" & elm=$!
    trap 'kill $elm' EXIT
    timeout 170 java -XX:+UnlockDiagnosticVMOptions -XX:-BytecodeVerificationRemote -XX:-BytecodeVerificationLocal \
      -Dport=$port -Dstate="$PWD/st$port" -Drobolectric.offline=true -Drobolectric.usePreinstrumentedJars=false \
      -Drobolectric.dependency.dir="$PWD/deps" -cp "$cp:$android" One "$t" > "log.$t" 2>&1 ) & pids+=($!)
done
failed=0
for p in "${pids[@]}"; do wait "$p" || failed=1; done
for t in "$@"; do grep -A12 -E '^(PASS|FAIL)' "log.$t" || tail -15 "log.$t"; done
exit $failed
