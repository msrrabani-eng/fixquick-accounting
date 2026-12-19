package ir.fixquick.accounting;

import android.Manifest;
import android.content.*;
import android.content.pm.PackageManager;
import android.app.*;
import android.os.Build;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import org.json.*;
import java.util.*;

@CapacitorPlugin(name="BankInbox", permissions={
 @Permission(alias="sms",strings={Manifest.permission.RECEIVE_SMS}),
 @Permission(alias="alerts",strings={"android.permission.POST_NOTIFICATIONS"})
})
public class BankPlugin extends Plugin {
    static final String CHANNEL = "bank_review_v1";
    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("bank_profiles",0); }
    static boolean allowed(Context c) {
        return androidx.core.content.ContextCompat.checkSelfPermission(c,Manifest.permission.RECEIVE_SMS)==PackageManager.PERMISSION_GRANTED;
    }
    static NotificationManager manager(Context c){ return (NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE); }
    static void stop(Context c) {
        prefs(c).edit().remove("active").remove("senders").commit();
        manager(c).cancel("bank",1); BankAlerts.schedule(c,"");
    }
    @PluginMethod public void enable(PluginCall call) {
        if (!allowed(getContext())) requestPermissionForAlias("sms",call,"afterSms");
        else afterSms(call);
    }
    @PermissionCallback private void afterSms(PluginCall call) {
        if(!allowed(getContext())) { call.reject("مجوز پیامک داده نشد. ورود دستی همچنان فعال است.");return; }
        if(Build.VERSION.SDK_INT>=33 && getPermissionState("alerts")!=PermissionState.GRANTED)
            requestPermissionForAlias("alerts",call,"granted");
        else granted(call);
    }
    @PermissionCallback private void granted(PluginCall call) {
        JSObject r=new JSObject();
        r.put("alerts",Build.VERSION.SDK_INT<33 || getPermissionState("alerts")==PermissionState.GRANTED);
        call.resolve(r);
    }
    @PluginMethod public void select(PluginCall call) {
        synchronized(BankReceiver.class){
            Context c=getContext();
            String key=call.getString("profile","");
            if(!key.matches("[a-f0-9]{32}") || !allowed(c) || Build.VERSION.SDK_INT<23) stop(c);
            else {
                if(!key.equals(prefs(c).getString("active",""))) stop(c);
                Set<String> senders=new HashSet<>();
                JSArray a=call.getArray("senders",new JSArray());
                for(int i=0;i<a.length();i++) if(!a.optString(i).trim().isEmpty())senders.add(a.optString(i).trim());
                String time=call.getString("reminder","");
                BankAlerts.schedule(c,time);
                if(!prefs(c).edit().putString("mode",call.getString("mode","all")).putString("reminder",time)
                    .putBoolean("hide",call.getBoolean("hide",true)).putLong("minimum",Long.parseLong(call.getString("minimum","0")))
                    .putInt("pending",call.getInt("pending",0)).putString("active",key).putStringSet("senders",senders).commit()){
                    stop(c);call.reject("ذخیره تنظیمات انجام نشد");return;
                }
            }
            JSObject r=new JSObject();r.put("sms",allowed(c));call.resolve(r);
        }
    }
    @PluginMethod public void read(PluginCall call) {
        synchronized(BankReceiver.class) {
            try {
                String k=call.getString("profile","");
                if(k.isEmpty() || !k.equals(prefs(getContext()).getString("active",""))) {call.resolve();return;}
                JSONArray all=BankReceiver.queue(getContext(),k);
                JSArray ids=call.getArray("ack",new JSArray());
                Set<String> saved=new HashSet<>();
                for(int i=0;i<ids.length();i++)saved.add(ids.optString(i));
                for(int i=all.length()-1;i>=0;i--)if(saved.contains(all.getJSONObject(i).getString("id")))all.remove(i);
                if(ids.length()>0) BankReceiver.write(getContext(),k,all);
                if(all.length()==0)manager(getContext()).cancel("bank",1);
                JSObject r=new JSObject(); r.put("items",all);
                Intent it=getActivity().getIntent();
                if(it!=null && k.equals(it.getStringExtra("bankProfile"))){
                    r.put("open",it.getStringExtra("bankOpen"));it.removeExtra("bankProfile");it.removeExtra("bankOpen");
                }
                call.resolve(r);
            } catch(Exception e){call.reject("صندوق پیامک قابل خواندن نیست.");}
        }
    }
    @Override protected void handleOnNewIntent(Intent it) {
        if(it.hasExtra("bankOpen")){getActivity().setIntent(it);notifyListeners("refresh",new JSObject());}
    }
    @Override protected void handleOnResume(){notifyListeners("refresh",new JSObject());}
}
