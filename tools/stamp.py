"""Give every script a new address when its content changes, so browsers never mix old and new files.
Run before each commit that touches js/:  python3 tools/stamp.py"""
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
