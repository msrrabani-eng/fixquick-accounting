from pathlib import Path
import re,shutil,json
p=Path('android/app/build.gradle')
old='ir.fixquick.accounting'
s=p.read_text()
assert 'applicationId "'+old+'"' in s
p.write_text(s.replace('applicationId "'+old+'"','applicationId "'+old+'.bank"'))
root=Path('android/app/src/main')
p=root/'AndroidManifest.xml'
s=p.read_text().replace('android:name=".','android:name="'+old+'.')
p.write_text('\n'.join(l for l in s.splitlines() if not re.search('permission.(CAMERA|USE_BIOMETRIC|WRITE_EXTERNAL_STORAGE|READ_EXTERNAL_STORAGE)',l)))
p=root/'res/values/strings.xml'
p.write_text(p.read_text().replace('فیکس کوییک','مکمل بانکی فیکس کوییک'))
p=root/'assets/capacitor.config.json'
cfg=json.loads(p.read_text());cfg.update(appId=old+'.bank',appName='مکمل بانکی فیکس کوییک')
p.write_text(json.dumps(cfg))
dest=root/'assets/public'
shutil.rmtree(dest);shutil.copytree('companion',dest)
for name in ['core.js','bank-engine.js','bank-sync.js']:shutil.copy('www/'+name,dest/name)
