"""Give every script a new address when its content changes, so browsers never mix old and new files.
It also writes files.json, the list the Windows program (desktop/) uses to download only what changed.
Run before each commit that touches the game:  python3 tools/stamp.py"""
import hashlib,json,pathlib,re
root=pathlib.Path(__file__).resolve().parent.parent
page=root/'index.html';s=page.read_text()
v=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()[:8]
js=sorted((root/'js').glob('*.js'))
m=re.search(r'<script type="importmap">(.*?)</script>',s,re.S);im=json.loads(m[1])
im['imports']={k:u for k,u in im['imports'].items() if not k.startswith('./js/')}
im['imports'].update({f'./js/{f.name}':f'./js/{f.name}?v={v(f)}' for f in js})
s=s[:m.start(1)]+json.dumps(im,separators=(',',':'))+s[m.end(1):]
s,n=re.subn(r'src="js/main\.js[^"]*"',f'src="js/main.js?v={v(root/"js/main.js")}"',s);assert n==1
page.write_text(s);print(len(js),'scripts stamped')
for x in js:assert not re.search(r"^(?:import|export)\b[^;]*?\bfrom\s*'(?!\./|three')|\bimport\('https?:",x.read_text(),re.M),(x,'the Windows program cannot load scripts from other places')
lst=root/'files.json';old=json.loads(lst.read_text()) if lst.exists() else {'n':0,'files':{}}
f=[page]+js+[x for d in('data','img') for x in sorted((root/d).rglob('*')) if x.is_file()]
new={x.relative_to(root).as_posix():[hashlib.sha256(x.read_bytes()).hexdigest(),x.stat().st_size] for x in f}
if new!=old['files']:lst.write_text(json.dumps({'n':old['n']+1,'shell':1,'files':new},separators=(',',':'))+'\n')
print(len(new),'files listed')
