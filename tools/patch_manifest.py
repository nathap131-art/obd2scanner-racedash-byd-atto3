import re,os,shutil
d='work/apk/'; p=d+'AndroidManifest.xml'; m=open(p).read()
OLD='com.custom.obd2scanner.racedash16'; NEW='com.custom.obd2scanner.racedash'
if 'RaceDashService' not in m:
    m=re.sub(re.escape(OLD)+r'\b',NEW,m)
    perms=''.join('<uses-permission android:name="android.permission.%s"/>\n    '%x for x in ['FOREGROUND_SERVICE','FOREGROUND_SERVICE_CONNECTED_DEVICE','FOREGROUND_SERVICE_LOCATION','POST_NOTIFICATIONS','WAKE_LOCK'])
    m=m.replace('<application',perms+'<application',1)
    m=m.replace('</application>','    <service android:name="com.custom.obd2scanner.RaceDashService" android:exported="false" android:foregroundServiceType="connectedDevice|location"/>\n    </application>')
    open(p,'w').write(m)
y=open(d+'apktool.yml').read(); y=re.sub(r"versionCode: .*","versionCode: 18",y); y=re.sub(r"versionName: .*","versionName: '1.7.2'",y); open(d+'apktool.yml','w').write(y)
