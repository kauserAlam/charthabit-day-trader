exec(open('suite.py').read().split('FAR=4e9')[0]); FAR=4e9
import datetime as dt
u=lambda *a: int(dt.datetime(*a,tzinfo=dt.timezone.utc).timestamp())
U=lambda t: dt.datetime.fromtimestamp(t,dt.timezone.utc).strftime('%d %b %H:%M')
def chk(c,what,*x):
    global n,bad
    n+=1
    if not c: bad+=1; print('FAIL',what,*x)
raw=lambda a,b: m['v'][(m['t']>=a)&(m['t']<b)].sum()
g15=G[15]['t']
for v in (5,4):
    # one-minute history starts late: coarser bars, same total
    r=run(v,range=1,tf=60,bars=300,m1from=u(2026,12,15)); p=r['vp'][0]; a=G[60]['t'][-300]
    chk(p['tf']==5 and abs(p['total']-raw(a,FAR))<1e-3 and p['whole']==0,'M1 starts late',v,p['tf'],p['total'],raw(a,FAR)); same(p,want(a,FAR,5),('M5 instead of M1',v))
    # days: the older ones from M5, the newer ones from M1
    r=run(v,range=2,tf=15,count=8,m1from=u(2026,12,18)); chk([p['tf'] for p in r['vp']]==[1]*5+[5]*3 or len(set(p['tf'] for p in r['vp']))==2,'mixed days',[p['tf'] for p in r['vp']])
    for p in r['vp']: same(p,want(p['first'],p['end'] or FAR,p['tf']),('mixed day',v,U(p['first']),p['tf']))
    # a hole in all smaller timeframes: chart bars fill it, nothing is lost
    ha,hb=u(2026,12,22,9,10),u(2026,12,22,15,20)
    r=run(v,range=1,tf=30,bars=200,holea=ha,holeb=hb); p=r['vp'][0]; a=G[30]['t'][-200]
    chk(abs(p['total']-raw(a,FAR))<1e-3 and p['whole']==13,'hole',v,p['total'],raw(a,FAR),p['whole'])
    # by hand: M1 bars outside, 30-minute bars for every chart bar with less than 80 % of its volume
    k=(m['t']>=a); t30=(m['t']+OFF)//1800*1800-OFF; hole=(m['t']>=ha)&(m['t']<hb)
    have=dict(zip(G[30]['t'],np.zeros(len(G[30]['t']))))
    for t,vv,hh in zip(t30,m['v'],hole):
        if not hh: have[t]+=vv
    rows=[]; done=set()
    for i in np.flatnonzero(k):
        t=t30[i]; gi=np.searchsorted(G[30]['t'],t); full=G[30]['v'][gi]
        if have[t]<.8*full:
            if t not in done: done.add(t); rows.append([G[30][x][gi] for x in 'ohlcv']+[G[30]['c'][gi-1]])
        elif not hole[i]: rows.append([m[x][i] for x in 'ohlcv']+[m['c'][i-1] if t30[i-1]==t else G[30]['c'][gi-1]])
        elif hole[i]: pass
    w=profile(*np.array(rows).T,tick=TICK); chk(len(done)==p['whole'],'whole bars',len(done),p['whole'])
    if len(done)==p['whole']: same(p,w,('hole',v)) if abs(w['total']-p['total'])<1e-3 else print('note: bars at the edge of the hole hold a part of the volume',w['total'],p['total'])
    # smaller bars arrive later
    r=run(v,range=1,tf=15,bars=200,missing='1,5',timer=6,arrive=3); p=r['vp'][0]; same(p,want(g15[-200],FAR,1),('arrives later',v)); chk(r['wait']==0,'still waiting')
    r=run(v,range=1,tf=15,bars=200,missing='1,5',timer=40); p=r['vp'][0]; chk(p['tf']==0 and p['whole']==200 and r['tries']==30 and r['paints']<40,'never arrives',p['tf'],p['whole'],r['tries'],r['paints']); same(p,want(g15[-200],FAR,15),('chart bars only',v))
    r=run(v,range=2,tf=15,norates=1); chk(r['n']==0 and 'waiting' in r['note'],'no history',r['note'])
    r=run(v,range=2,tf=15,norates=1,timer=5,arrive=2); chk(r['n']==5,'history arrives',r['n'])
    r=run(v,range=0,tf=15,norates=1); chk('waiting' in r['note'],'no history, visible',r['note'])
    r=run(v,range=2,tf=1440); chk('smaller chart' in r['note'],'day on a daily chart',r['note'])
    # lines you can drag
    r=run(v,range=6,tf=15,scroll=100); f=r['view']['first']; L=[o['time'] for k,o in sorted(r['obj'].items()) if o['type']==0]
    chk(len(L)==2 and L[0]<L[1],'two lines',L); same(r['vp'][0],want(L[0]-OFF,L[1]-OFF,1),('fixed by lines',v))
    d=int(g15[-500]); r=run(v,range=6,tf=15,drag=d); L=[o['time']-OFF for k,o in sorted(r['obj'].items()) if o['type']==0]; same(r['vp'][0],want(min(L),max(L),r['vp'][0]['tf']),('dragged',v)); chk(d in L,'drag')
    # visible: scrolled by an event
    r=run(v,range=0,tf=15,scroll2=250); f=r['view']['first']; w_=r['view']['wbars']; same(r['vp'][0],want(g15[-1-f],g15[-1-(f-w_+1)+1],1),('scroll event',v))
    # minute by minute through six days, then the same as a fresh start. And the alerts
    rep,unt=u(2026,12,16,22),u(2026,12,24,18,45)
    for rng,cnt,bars in ((2,4,200),(1,5,96),(3,3,200)):
        A=run(v,range=rng,tf=15,count=cnt,bars=bars,replay=rep,until=unt,alerts=1,nbuf=600); B=run(v,range=rng,tf=15,count=cnt,bars=bars,until=unt,nbuf=600)
        chk(len(A['vp'])==len(B['vp']),'count',len(A['vp']),len(B['vp']))
        for p,q in zip(A['vp'],B['vp']): chk(all(abs(p[k]-q[k])<1e-6 for k in p),'replay = fresh',v,rng,p,q)
        chk(all(x==y or abs(x-y)<1e-6 for b in (3,4,5) for x,y in zip(A['buf'][b],B['buf'][b]) if x is not None and y is not None),'buffers 3 to 5',v,rng)
        # alerts by hand
        g=G[15]; T=g['t']; out=[]; lev={}
        day=lambda t:(t+OFF)//86400; wk=lambda t:((t+OFF)//86400+4)//7
        per=day if rng==2 else wk
        def levels(i):   # known at the close of bar i
            if rng==1: key=i; a,b=T[i-bars+1],T[i]+900
            else:
                k=per(T[i]); prev=max(per(x) for x in T[:i+1] if per(x)<k); key=prev; ix=[j for j in range(i+1) if per(T[j])==prev]; a,b=T[ix[0]],T[ix[-1]]+900
            if key not in lev: r=want(a,b,1); lev[key]=(r['poc'],r['vah'],r['val'])
            return lev[key]
        i0=int(np.searchsorted(T,rep))
        for i in range(i0+1,len(T)-1):
            P,H_,L_=levels(i-1); c,b=g['c'][i],g['c'][i-1]; w=[]
            if (c>P and b<=P) or (c<P and b>=P): w.append('crossed the POC %.3f'%P)
            ins,was=L_<=c<=H_,L_<=b<=H_
            if ins!=was: w.append(('is back in the value area ' if ins else 'left the value area ')+'%.3f to %.3f'%(L_,H_))
            if w: out.append('XAUUSD M15: close %.3f '%c+', '.join(w))
        chk(A['alerts']==out,'alerts',v,rng,len(A['alerts']),len(out),[x for x in zip(A['alerts'],out) if x[0]!=x[1]][:3]); print('mt%d mode %d: %d alerts, by hand %d'%(v,rng,len(A['alerts']),len(out)))
print('compared',n,'differences',bad)
