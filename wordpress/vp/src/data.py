# numbers for the pictures, all from the checked reference
import sys,json; sys.path.insert(0,'/home/claude/vp'); sys.path.insert(0,'/home/claude/vp/study')
from ref import *
import datetime as dt
from zoneinfo import ZoneInfo
NY=ZoneInfo('America/New_York'); u=lambda *a: int(dt.datetime(*a,tzinfo=dt.timezone.utc).timestamp())
m=load('/home/claude/vp/xau1m_all.json')
def agg(b,s):
    k=b['t']//s*s; U,i=np.unique(k,return_index=True); j=np.r_[i[1:],len(k)]-1
    return dict(t=U,o=b['o'][i],h=np.maximum.reduceat(b['h'],i),l=np.minimum.reduceat(b['l'],i),c=b['c'][j],v=np.add.reduceat(b['v'],i))
def bars(g,a,b): k=(g['t']>=a)&(g['t']<b); return [[int(t),*[round(float(g[x][i]),2) for x in 'ohlc']] for i,t in enumerate(g['t']) if k[i]]
def pj(r): return dict(lo=float(r['lo']),st=float(r['step']),up=[round(float(x),1) for x in r['up']],dn=[round(float(x),1) for x in r['dn']],poc=float(r['poc']),vah=float(r['vah']),val=float(r['val']),n=r['n'],total=float(r['total']))
g15=agg(m,900); g30=agg(m,1800)
out={}
a,b=u(2026,12,21,23),u(2026,12,24,18,45)
out['read']=dict(b=bars(agg(m,3600),a,b),p=pj(profile(*cut(m,a,b),rows=70,tick=.001)))
D=[u(2026,12,d,23) for d in (17,20,21,22,23)]+[u(2026,12,24,18,45)]
E=[u(2026,12,18,22)]+[u(2026,12,d,22) for d in (21,22,23)]+[D[-1]]
out['day']=dict(b=bars(g30,D[1],D[-1]),d=[dict(a=x,e=y,p=pj(profile(*cut(m,x,y),rows=60,tick=.001))) for x,y in zip(D[1:5],E[1:5])])
# 4 December, two versions of the same day
x,y=u(2026,12,3,23),u(2026,12,4,22); g5=agg(m,300); g60=agg(m,3600)
out['flip']=dict(b=bars(g30,x,y),m1=pj(profile(*cut(m,x,y),rows=100,tick=.001)),m5=pj(profile(*cut(g5,x,y),rows=100,tick=.001)),h1=pj(profile(*cut(g60,x,y),rows=100,tick=.001)))
json.dump(out,open('data.json','w'))
p=out['read']['p']; t=[a_+b_ for a_,b_ in zip(p['up'],p['dn'])]; M=max(t)
for r in range(len(t)-1,-1,-1): print('%8.1f %s'%(p['lo']+(r+.5)*p['st'],'#'*int(60*t[r]/M)), '<POC' if t[r]==M else '')
print({k:p[k] for k in('poc','vah','val','n')}); print([(k,round(out['flip'][k]['poc'],1),round(out['flip'][k]['val'],1),round(out['flip'][k]['vah'],1)) for k in('m1','m5','h1')])
