from pathlib import Path
import shutil
root=Path('android/app/src/main')
src=root/'java/ir/fixquick/accounting'
for f in Path('native').glob('*.java'):shutil.copy(f,src/f.name)
p=src/'MainActivity.java'
p.write_text('''package ir.fixquick.accounting;
public class MainActivity extends com.getcapacitor.BridgeActivity {
    @Override protected void onCreate(android.os.Bundle state) {
        registerPlugin(BankPlugin.class);
        super.onCreate(state);
    }
}
''')
p=root/'AndroidManifest.xml'
s=p.read_text()
if 'BankReceiver' not in s:
 s=s.replace('<application','''<uses-permission android:name="android.permission.RECEIVE_SMS"/>
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED"/>
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS"/>
    <uses-feature android:name="android.hardware.telephony" android:required="false"/>
    <application''',1).replace('</application>','''<receiver android:name=".BankAlerts" android:exported="false"><intent-filter><action android:name="android.intent.action.BOOT_COMPLETED"/></intent-filter></receiver>
        <receiver android:name=".BankReceiver" android:enabled="true" android:exported="true" android:permission="android.permission.BROADCAST_SMS">
          <intent-filter><action android:name="android.provider.Telephony.SMS_RECEIVED"/></intent-filter>
        </receiver>
    </application>''')
 p.write_text(s)
p.write_text(p.read_text().replace('android:allowBackup="true"','android:allowBackup="false"'))
