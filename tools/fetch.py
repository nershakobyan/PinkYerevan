import sys,time,re,urllib.request as u, pyarrow.parquet as pq, pyarrow.fs as fs, pyarrow as pa, pyarrow.compute as pc, os
from concurrent.futures import ThreadPoolExecutor
R='release/2026-12-16.0/';W,S,E,N=44.482,40.164,44.534,40.201
proxy=os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
s3=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=proxy,tls_ca_file_path='/root/.ccr/ca-bundle.crt') if 0 else None
class H:  # http range file
    def __init__(s,url,size): s.url=url;s.n=size;s.p=0;s.closed=False
    def seek(s,o,w=0): s.p=o if w==0 else (s.p+o if w==1 else s.n+o); return s.p
    def tell(s): return s.p
    def size(s): return s.n
    def read(s,k=-1):
        if k is None or k<0:k=s.n-s.p
        if k==0:return b''
        for a in range(5):
            try:
                d=u.urlopen(u.Request(s.url,headers={'Range':f'bytes={s.p}-{s.p+k-1}'}),timeout=60).read();break
            except Exception as e:
                if a==4: raise
                time.sleep(1)
        s.p+=len(d);return d
    def readable(s):return True
    def seekable(s):return True
    def writable(s):return False
    def close(s):s.closed=True
    def flush(s):pass
B='https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/'
def ls(p):
    x=u.urlopen(B+'?list-type=2&prefix='+p).read().decode()
    return [(k,int(n)) for k,n in re.findall(r'<Key>(.*?)</Key>.*?<Size>(\d+)</Size>',x) if k.endswith('parquet')]
def one(a):
    k,n=a
    f=pq.ParquetFile(pa.PythonFile(H(B+k,n),mode='r'));m=f.metadata;ix={m.schema.column(i).path:i for i in range(m.num_columns)}
    out=[]
    for g in range(m.num_row_groups):
        r=m.row_group(g);s=lambda c:r.column(ix['bbox.'+c]).statistics
        if s('xmin').min>E or s('xmax').max<W or s('ymin').min>N or s('ymax').max<S: continue
        t=f.read_row_group(g);b=t['bbox'].combine_chunks()
        q=pc.and_(pc.and_(pc.less(b.field('xmin'),E),pc.greater(b.field('xmax'),W)),pc.and_(pc.less(b.field('ymin'),N),pc.greater(b.field('ymax'),S)))
        t=t.filter(q)
        if t.num_rows: out.append(t)
    return out
for th,ty in [('transportation','segment'),('base','land_use'),('base','water'),('base','land'),('buildings','building'),('buildings','building_part')]:
    t0=time.time();L=ls(f'{R}theme={th}/type={ty}/')
    with ThreadPoolExecutor(24) as ex: r=[t for o in ex.map(one,L) for t in o]
    t=pa.concat_tables(r,promote_options='permissive');pq.write_table(t,f'data/{ty}.parquet');print(ty,len(L),t.num_rows,round(time.time()-t0),flush=True)
