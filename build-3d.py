from pathlib import Path
from datetime import datetime,timezone
import fcntl, json, os, shutil, subprocess
os.chdir(Path(__file__).resolve().parent)
with open('.build-ordinal','a+') as f:
 fcntl.flock(f,fcntl.LOCK_EX); f.seek(0)
 ordinal=int(f.read() or 0)+1; f.seek(0);f.truncate();f.write(str(ordinal));f.flush()
 sha=subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()
 assert not subprocess.check_output(['git','status','--porcelain'],text=True).strip(), 'Commit the source before building'
 assert Path('dist/build-manifest.json').is_file(), 'Run python3 build.py first to produce the 2D baseline'
 utc=datetime.now(timezone.utc)
 ident=f'0.2.0_ToothTower_review-build-{ordinal:03d}_{utc:%Y%m%dT%H%M%SZ}_g{sha[:12]}'
 print(ident,flush=True)
 shutil.copytree('src/three','dist/three',dirs_exist_ok=True)
 meta=dict(id=ident,version='0.2.0',codename='Tooth Tower',scope='review',ordinal=ordinal,built_at=utc.isoformat(),source=sha,target='static-web-3d')
 Path('dist/three/build-manifest.json').write_text(json.dumps(meta,indent=2)+'\n')
 Path('dist/three/identity.mjs').write_text('export const identity='+json.dumps(ident)+';\n')
 Path('dist/three/BUILD.txt').write_text(ident+'\n')
 print('Built '+ident)
