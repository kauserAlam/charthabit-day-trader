import sys,json,subprocess,random; sys.path.insert(0,'/home/claude/vp')
from ref import *
OFF=7200; TICK=.001
m=load('/home/claude/vp/xau1m_all.json')
def run(v,**k):
    r=subprocess.run(['./vp%d'%v,'data=xau.csv']+['%s=%s'%i for i in k.items()],capture_output=True,text=True)
    if r.returncode: print('CRASH',v,k,r.stderr[:1500]); sys.exit(1)
    return json.loads(r.stdout)
def agg(tf,until=None):
    t=m['t']; k=((t+OFF)//(tf*60)*(tf*60)-OFF).astype(np.int64) if tf<1440 else ((t+OFF)//86400*86400-OFF).astype(np.int64)
    u,i=np.unique(k,return_index=True); j=np.r_[i[1:],len(t)]-1
    return dict(t=u.astype(float),o=m['o'][i],h=np.maximum.reduceat(m['h'],i),l=np.minimum.reduceat(m['l'],i),c=m['c'][j],v=np.add.reduceat(m['v'],i))
G={tf:agg(tf) for tf in (1,5,15,30,60,240,1440)}
bad=0; n=0
def same(a,b,what,keys=('poc','vah','val'),tol=1e-6):
    global bad,n
    n+=1
    d=max(abs(a[k]-b[k]) for k in keys); w=abs(a['total']-b['total']); s=abs(a['up']-(b['up']*np.arange(1,b['rows']+1)).sum())+abs(a['dn']-(b['dn']*np.arange(1,b['rows']+1)).sum())
    ok=d<tol and w<1e-3 and s<1e-1*max(1,b['total']/1e6) and a['rows']==b['rows']
    if not ok: bad+=1; print('DIFF',what,{k:(a[k],b[k]) for k in keys},a['total'],b['total'],s,a['rows'],b['rows'])
    return ok
def want(a,b,src=1,**k): return profile(*cut(G[src],a,b),tick=TICK,**k)
FAR=4e9
for v in (5,4):
    # last bars
    for tf,bars,rows in ((15,200,100),(15,1330,300),(5,500,50),(30,64,100),(60,300,120),(1,900,100),(240,60,100)):
        r=run(v,range=1,tf=tf,bars=bars,rows=rows)['vp'][0]; src=r['tf'] or tf
        same(r,want(G[tf]['t'][-bars],FAR,src,rows=rows),('bars',v,tf,bars,rows,src))
    # ticks per row, other value areas
    for ticks,va in ((500,70),(1000,68),(1,70),(250,80)):
        r=run(v,range=1,tf=15,bars=300,ticks=ticks,va=va)['vp'][0]
        same(r,want(G[15]['t'][-300],FAR,r['tf'],per=ticks,va=va),('ticks',v,ticks,va,r['rows']))
    # days, weeks
    for rng,tf,cnt in ((2,15,5),(2,60,12),(2,5,3),(3,60,4),(3,240,3),(4,60,2)):
        R=run(v,range=rng,tf=tf,count=cnt)
        for p in R['vp']:
            e=p['end'] or FAR; src=p['tf'] or tf
            same(p,want(p['first'],e,src),('period',rng,v,tf,p['first'],src))
            if p['end']:
                g=G[tf]; k=np.flatnonzero((g['t']>=p['end'])&(g['l']<=p['poc'])&(g['h']>=p['poc'])); w=int(g['t'][k[0]]) if len(k) else 0
                n+=1
                if w!=p['touch']: bad+=1; print('TOUCH',rng,v,tf,p['touch'],w)
    # anchored and fixed range by date
    for a,b in ((1797811200,1797984000),(1796770800,1797000000),(1798000000,1798070000)):
        up=lambda x,tf: G[tf]['t'][G[tf]['t']>=x][0]
        for tf in (15,60,240):
            r=run(v,range=6,tf=tf,**{'from':a,'to':b})['vp'][0]; same(r,want(up(a,tf),up(b,tf),r['tf']),('fixed',v,a,b,tf,r['tf']))
        r=run(v,range=6,tf=15,**{'from':b,'to':a})['vp'][0]; same(r,want(up(a,15),up(b,15),r['tf']),('fixed, lines crossed',v))
        r=run(v,range=5,tf=60,**{'from':a})['vp'][0]; same(r,want(up(a,60),FAR,r['tf']),('anchored',v,a,r['tf']))
    # visible chart, scrolled back
    for sc in (0,37,300,900):
        R=run(v,range=0,tf=15,scroll=sc); r=R['vp'][0]; g=G[15]['t']; f=R['view']['first']; w=R['view']['wbars']; ri=max(0,f-w+1)
        a=g[len(g)-1-f]; b=g[len(g)-1-ri+1] if ri>0 else FAR
        same(r,want(a,b,r['tf']),('visible',v,sc,r['tf']))
print('compared',n,'differences',bad)
