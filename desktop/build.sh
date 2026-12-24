#!/bin/bash
# Makes the Windows installer on Linux, without Wine: desktop/build.sh <work folder>
# Needs node, python3 with Pillow, unzip, makensis (apt install nsis). Everything downloaded is free and open source.
set -euo pipefail
EV=45.8.2; ES=995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3; VER=1.1.1
D=$(cd "$(dirname "$0")" && pwd); R=$(dirname "$D"); W=$(mkdir -p "$1" && cd "$1" && pwd); A=$W/app
cd "$W"; [ -f package.json ] || npm init -y >/dev/null; [ -d node_modules/firebase ] && [ -d node_modules/resedit ] || npm i --ignore-scripts --no-audit --no-fund three@0.170.0 firebase@13.5.1 resedit@2 pe-library >/dev/null
[ -f e-win32-x64.zip ] || curl -fsSLo e-win32-x64.zip "https://github.com/electron/electron/releases/download/v$EV/electron-v$EV-win32-x64.zip"
echo "$ES  e-win32-x64.zip" | sha256sum -c --quiet
# ---- the program and the game
rm -rf "$A"; mkdir -p "$A/game/vendor"; cp "$D"/{main.js,preload.js,launch.html} "$A/"; echo "{\"name\":\"yerevan-the-return\",\"productName\":\"Yerevan The Return\",\"version\":\"$VER\",\"main\":\"main.js\"}" > "$A/package.json"
python3 - "$R" "$A/game" <<'P'
import json,shutil,pathlib,sys,hashlib
r,o=map(pathlib.Path,sys.argv[1:]);l=json.loads((r/'files.json').read_text())
for p,(h,n) in l['files'].items():
    b=(r/p).read_bytes();assert hashlib.sha256(b).hexdigest()==h,('run tools/stamp.py first',p);(o/p).parent.mkdir(parents=True,exist_ok=True);(o/p).write_bytes(b)
shutil.copy(r/'files.json',o)
P
V=$A/game/vendor; cp node_modules/three/build/three.module.js "$V/"
for f in app auth database; do sed -E 's#https://www\.gstatic\.com/firebasejs/[0-9.]+/#./#g; /^\/\/# sourceMappingURL/d' node_modules/firebase/firebase-$f.js > "$V/firebase-$f.js"; done
python3 - "$R/index.html" "$V" "$W/fonts" <<'P'
import re,sys,pathlib,urllib.request
s=open(sys.argv[1]).read();v=pathlib.Path(sys.argv[2]);c=pathlib.Path(sys.argv[3]);c.mkdir(exist_ok=True)
u=re.search(r'https://fonts\.googleapis\.com/css2[^"]*',s)[0].replace('&amp;','&');get=lambda u:urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36'}),timeout=30).read()
css=get(u).decode();out=[]
for name,b in re.findall(r'/\* ([\w-]+) \*/\s*(@font-face \{.*?\})',css,re.S):
    if name not in('armenian','cyrillic','latin','latin-ext'):continue
    f=re.search(r'url\((https://fonts\.gstatic\.com/[^)]+)\)',b)[1];n=re.sub(r'\W','_',f.rsplit('/',1)[1][:-6])[-40:]+'.woff2'
    if not(c/n).exists():(c/n).write_bytes(get(f))
    (v/n).write_bytes((c/n).read_bytes());out.append(b.replace(f,n))
(v/'fonts.css').write_text('\n'.join(out));print(len(out),'fonts')
P
{ echo "Used in this program: three.js (MIT), Firebase JavaScript SDK (Apache-2.0), Noto Sans, Noto Sans Armenian and Saira fonts (SIL Open Font License 1.1), Electron (MIT) with Chromium (see LICENSES.chromium.html)."; echo; cat node_modules/three/LICENSE; } > "$V/LICENSES.txt"
[ "${2:-}" = app ] && exit 0
# ---- Windows folder, name and icon
rm -rf win; mkdir win; unzip -q e-win32-x64.zip -d win; find win/locales -name '*.pak' ! -name en-US.pak ! -name ru.pak -delete; rm -f win/resources/default_app.asar; cp -r "$A" win/resources/app; mv win/electron.exe "win/Yerevan The Return.exe"
python3 "$D/icon.py" icon "$W/icon.ico"
cat > res.mjs <<'P'
import {NtExecutable,NtExecutableResource,Data,Resource} from 'resedit';import fs from 'fs';const f='win/Yerevan The Return.exe',v=process.argv[2].split('.').map(Number);
const e=NtExecutable.from(fs.readFileSync(f)),r=NtExecutableResource.from(e),i=Data.IconFile.from(fs.readFileSync('icon.ico'));for(const g of Resource.IconGroupEntry.fromEntries(r.entries))Resource.IconGroupEntry.replaceIconsForResource(r.entries,g.id,g.lang,i.icons.map(x=>x.data));
const q=Resource.VersionInfo.fromEntries(r.entries)[0],L=q.getAllLanguagesForStringValues()[0];q.setFileVersion(...v,0);q.setProductVersion(...v,0);q.setStringValues(L,{ProductName:'Yerevan: The Return',FileDescription:'Yerevan: The Return',CompanyName:'Yerevan: The Return',LegalCopyright:'Map data OpenStreetMap contributors, Overture Maps',OriginalFilename:'Yerevan The Return.exe',InternalName:'yerevan'});q.outputToResourceEntries(r.entries);r.outputResource(e);fs.writeFileSync(f,Buffer.from(e.generate()));
P
node res.mjs $VER; du -sh win
[ "${2:-}" = folder ] && exit 0
makensis -V2 -DVER=$VER -DWORK="$W" "$D/setup.nsi"; ls -la "$W"/*Setup*.exe; sha256sum "$W"/*Setup*.exe
