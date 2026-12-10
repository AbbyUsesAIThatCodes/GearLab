from pathlib import Path
from datetime import datetime,timezone
import os, subprocess, json, shutil, fcntl
here=Path(__file__).resolve().parent
os.chdir(here)
with open('.build-ordinal','a+') as f:
 fcntl.flock(f,fcntl.LOCK_EX)
 f.seek(0)
 n=int(f.read().strip() or 0)+1
 f.seek(0);f.truncate();f.write(str(n));f.flush()
 sha=subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()
 assert not subprocess.check_output(['git','status','--porcelain'],text=True).strip(), 'Commit source before generating a review build'
 utc=datetime.now(timezone.utc)
 stamp=utc.strftime('%Y%m%dT%H%M%SZ')
 ident=f'0.1.0_ToothTinker_review-build-{n:03d}_{stamp}_g{sha[:12]}'
 print(ident,flush=True)
 shutil.copytree('src','dist',dirs_exist_ok=True)
 m=dict(id=ident,version='0.1.0',codename='Tooth Tinker',scope='review',ordinal=n,built_at=utc.isoformat(),source=sha,target='static-web')
 Path('dist/build-manifest.json').write_text(json.dumps(m,indent=2)+'\n')
 Path('dist/identity.mjs').write_text('export const identity='+json.dumps(ident)+';\n')
 Path('dist/BUILD.txt').write_text(ident+'\n')
 print('Built '+ident)
