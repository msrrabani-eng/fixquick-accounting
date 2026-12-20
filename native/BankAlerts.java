package ir.fixquick.accounting;
import android.app.*;
import android.content.*;
import java.util.*;
import java.util.regex.*;

public class BankAlerts extends BroadcastReceiver {
    static PendingIntent alarm(Context c){
        return PendingIntent.getBroadcast(c,410,new Intent(c,BankAlerts.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    }
    static void schedule(Context c,String time){
        AlarmManager a=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
        a.cancel(alarm(c));
        if(!time.matches("([01][0-9]|2[0-3]):[0-5][0-9]"))return;
        Calendar t=Calendar.getInstance();t.set(Calendar.HOUR_OF_DAY,Integer.parseInt(time.substring(0,2)));
        t.set(Calendar.MINUTE,Integer.parseInt(time.substring(3)));t.set(Calendar.SECOND,0);
        if(t.getTimeInMillis()<=System.currentTimeMillis())t.add(Calendar.DATE,1);
        a.set(AlarmManager.RTC_WAKEUP,t.getTimeInMillis(),alarm(c));
    }
    @Override public void onReceive(Context c,Intent it){
        synchronized(BankReceiver.class){
            SharedPreferences p=BankPlugin.prefs(c);String k=p.getString("active","");
            if(k.isEmpty()||!BankPlugin.allowed(c))return;
            schedule(c,p.getString("reminder",""));
            if(Intent.ACTION_BOOT_COMPLETED.equals(it.getAction()))return;
            try {
                if(p.getInt("pending",0)>0||BankReceiver.queue(c,k).length()>0)
                    BankReceiver.alert(c,k,"","تراکنش‌های منتظر بررسی را ببینید");
            }catch(Exception ignored){}
        }
    }
    static String preview(String msg,SharedPreferences p){
        String mode=p.getString("mode","all");
        StringBuilder d=new StringBuilder();
        for(char ch:msg.toCharArray())d.append(Character.isDigit(ch)?Character.forDigit(Character.digit(ch,10),10):ch);
        String main=d.toString().split("مانده|موجودی|باقیمانده",-1)[0];
        boolean in=main.matches("(?s).*(واریز|دریافت|بستانکار|افزایش|برگشت وجه|وصول|[+]\\s*[0-9]).*");
        boolean out=main.matches("(?s).*(برداشت|پرداخت|خرید|بدهکار|کاهش|کارمزد|(?:^|\\s)-\\s*[0-9]).*");
        if(mode.equals("mute")||mode.equals("in")&&(!in||out)||mode.equals("out")&&(!out||in))return null;
        Matcher m=Pattern.compile("([0-9]+(?:[٬،,.٫ ][0-9]{3})*)\\s*(ریال|تومان|تومن)").matcher(main);
        long amount=0;
        if(m.find()){
            try{long n=Long.parseLong(m.group(1).replaceAll("[^0-9]",""));if(n<=9000000000000L)amount=n*(m.group(2).equals("ریال")?1:10);}catch(Exception ignored){}
            if(m.find())amount=0;
        }
        if(mode.equals("min") && amount<=p.getLong("minimum",0))return null;
        if(in==out||amount==0)return "پیام بانکی تازه • مبلغ و جهت را بررسی کنید";
        return (in==out?"تراکنش":in?"واریز":"برداشت")+(amount>0?String.format(Locale.US," %,d ریال",amount):"")+" • بررسی کنید";
    }
}
