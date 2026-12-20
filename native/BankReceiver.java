package ir.fixquick.accounting;

import android.content.*;
import android.os.Build;
import android.provider.Telephony;
import android.telephony.SmsMessage;
import android.app.*;
import android.util.AtomicFile;
import android.security.keystore.*;
import androidx.core.app.NotificationCompat;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import java.util.*;
import org.json.*;

public class BankReceiver extends BroadcastReceiver {
    static final java.util.regex.Pattern BLOCK=java.util.regex.Pattern.compile("(?i)رمز|پویا|کد\\s*(ورود|تایید|تأیید|فعال|امنیت|یکبار)|اعتبارسنجی|otp|pass(word|code)?|cvv|login|verification|https?:|ورود|ت[اأ]یید|تائید|خوش\\s*آمد|درخواست|ناموفق|نا\\s*موفق|انجام\\s*نشد|نشد|نگردید|نشده|عدم\\s*(پرداخت|واریز|برداشت|موفقیت)|لغو|ابطال|خطا|موفق\\s*نبود|در\\s*(انتظار|حال\\s*پردازش)|وارد\\s*کنید|وارد\\s*نمایید|اعتبار\\s*کد|کد\\s*[:：]?\\s*[0-9]{4,8}(?:\\D|$)|فعال\\s*سازی|یک\\s*بار\\s*مصرف|سررسید|مسدود|غیرمجاز|تبلیغ|کافی\\s*نیست|واریز\\s*کنید|پرداخت\\s*کنید|خواهد\\s*شد|انجام\\s*نپذیرفت");
    static final java.util.regex.Pattern EVENT=java.util.regex.Pattern.compile("واریز|برداشت|افزایش|کاهش|بستانکار|بدهکار|انتقال|خرید|دریافت|پرداخت|کارمزد|وصول|برگشت وجه|پایا|ساتنا|نشست|پرید|(?:^|\\s)[+-]\\s*[0-9]");
    static final java.util.regex.Pattern NUMBER=java.util.regex.Pattern.compile("[0-9]");
    private static final String KEY="fq.bank.queue.1";
    private static AtomicFile file(Context c,String k) throws Exception {
        if(!k.matches("[a-f0-9]{32}"))throw new IOException();
        return new AtomicFile(new File(c.getNoBackupFilesDir(), "bank-"+k));
    }
    private static SecretKey secret() throws Exception {
        KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);
        if(ks.containsAlias(KEY))return (SecretKey)ks.getKey(KEY,null);
        KeyGenerator g=KeyGenerator.getInstance("AES","AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(KEY,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return g.generateKey();
    }
    static JSONArray queue(Context c,String k) throws Exception {
        AtomicFile f=file(c,k);
        byte[] raw;
        try {raw=f.readFully();}catch(FileNotFoundException e){return new JSONArray();}
        Cipher a=Cipher.getInstance("AES/GCM/NoPadding");
        a.init(Cipher.DECRYPT_MODE,secret(),new GCMParameterSpec(128,raw,0,12));
        a.updateAAD(k.getBytes(StandardCharsets.UTF_8));
        return new JSONArray(new String(a.doFinal(raw,12,raw.length-12),StandardCharsets.UTF_8));
    }
    static void write(Context c,String k,JSONArray items) throws Exception {
        Cipher a=Cipher.getInstance("AES/GCM/NoPadding"); a.init(Cipher.ENCRYPT_MODE,secret());
        a.updateAAD(k.getBytes(StandardCharsets.UTF_8));
        byte[] data=a.doFinal(items.toString().getBytes(StandardCharsets.UTF_8));
        AtomicFile f=file(c,k);FileOutputStream stream=f.startWrite();
        try {stream.write(a.getIV());stream.write(data);f.finishWrite(stream);}
        catch(Exception e){f.failWrite(stream);throw e;}
    }
    static void alert(Context c,String k,String id,String message){
        NotificationManager m=BankPlugin.manager(c);
        if(Build.VERSION.SDK_INT>=26)m.createNotificationChannel(new NotificationChannel(BankPlugin.CHANNEL,"بررسی تراکنش بانکی",NotificationManager.IMPORTANCE_DEFAULT));
        Intent it=new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP)
            .putExtra("bankProfile",k).putExtra("bankOpen",id);
        PendingIntent pi=PendingIntent.getActivity(c,407,it,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        try {m.notify("bank",1,new NotificationCompat.Builder(c,BankPlugin.CHANNEL)
            .setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle("دستیار بانکی فیکس کوییک")
            .setVisibility(BankPlugin.prefs(c).getBoolean("hide",true)?NotificationCompat.VISIBILITY_SECRET:NotificationCompat.VISIBILITY_PUBLIC).setContentText(message)
            .setAutoCancel(true).setContentIntent(pi).build());} catch(SecurityException ignored){}
    }
    @Override public void onReceive(Context c,Intent it) {
        if (!Telephony.Sms.Intents.SMS_RECEIVED_ACTION.equals(it.getAction()) || Build.VERSION.SDK_INT<23)return;
        synchronized(BankReceiver.class){
            String k=BankPlugin.prefs(c).getString("active","");
            if(k.isEmpty() || !BankPlugin.allowed(c))return;
            try {
                SmsMessage[] parts=Telephony.Sms.Intents.getMessagesFromIntent(it);
                if(parts==null || parts.length==0)return;
                String from=parts[0].getOriginatingAddress();
                if(from==null || !BankPlugin.prefs(c).getStringSet("senders",Collections.emptySet()).contains(from))return;
                StringBuilder body=new StringBuilder();
                for(SmsMessage p:parts){
                    if(!from.equals(p.getOriginatingAddress()) || p.getMessageBody()==null)return;
                    body.append(p.getMessageBody());
                }
                String msg=body.toString();
                if(msg.length()>4096)return;
                String normalized=msg.replace('ي','ی').replace('ك','ک').replace('−','-')
                    .replaceAll("[\\u200c\\u200e\\u200f]"," ").replaceAll("[\\u202a-\\u202e\\u2066-\\u2069\\u200b\\u0640\\u064b-\\u065f]","");
                StringBuilder digits=new StringBuilder();
                for(char ch:normalized.toCharArray())digits.append(Character.isDigit(ch)?Character.forDigit(Character.digit(ch,10),10):ch);
                normalized=digits.toString();
                if(BLOCK.matcher(normalized).find() || !EVENT.matcher(normalized).find() || !NUMBER.matcher(normalized).find())return;
                JSONArray q=queue(c,k);
                if(q.length()>=300){alert(c,k,"","صندوق پر است؛ پیام جدید ذخیره نشد. دستی بررسی کنید.");return;}
                MessageDigest digest=MessageDigest.getInstance("SHA-256");
                digest.update(from.getBytes(StandardCharsets.UTF_8));
                Object[] pdus=(Object[])it.getExtras().get("pdus");
                for(Object pdu:pdus)digest.update((byte[])pdu);
                String id=android.util.Base64.encodeToString(digest.digest(),android.util.Base64.NO_WRAP);
                for(int i=0;i<q.length();i++)if(q.getJSONObject(i).getString("id").equals(id))return;
                q.put(new JSONObject().put("id",id).put("sender",from).put("body",msg).put("at",System.currentTimeMillis()));
                write(c,k,q);
                String preview=BankAlerts.preview(normalized,BankPlugin.prefs(c));
                if(preview!=null)alert(c,k,id,preview);
            } catch(Exception e){alert(c,k,"","خطای دریافت؛ پیام بانک را دستی بررسی کنید.");}
        }
    }
}
