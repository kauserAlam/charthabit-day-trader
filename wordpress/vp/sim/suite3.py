exec(open('suite.py').read().split('FAR=4e9')[0]); FAR=4e9
import concurrent.futures as cf
def one(a):
    v,i=a; R=random.Random(i*7+v); tf=R.choice((1,5,15,30,60,240)); rng=R.choice((0,1,5,6)); g=G[tf]['t']
    k=dict(range=rng,tf=tf,rows=R.choice((20,50,100,150,300,500)),ticks=R.choice((0,0,0,50,500,2000)),va=R.choice((68,70,70,80)))
    if rng==1: k['bars']=R.randrange(10,min(3000,len(g)))
    if rng==0: k['scroll']=R.randrange(0,max(1,len(g)-170)); k['scale']=R.choice((2,3,4))
    if rng in(5,6): a1,b1=sorted(R.randrange(1796100000,1798130000) for _ in 'ab'); k['from'],k['to']=a1,b1
    q=run(v,**k)
    if not q['vp']: return None
    p=q['vp'][0]
    if rng==1: a,b=g[-k['bars']],FAR
    elif rng==0:
        f=q['view']['first']; ri=max(0,f-q['view']['wbars']+1); a=g[len(g)-1-f]; b=g[len(g)-1-ri+1] if ri>0 else FAR
    else:
        z=g[g>=a1]; a=z[0]; z=g[g>=b1]; b=z[0] if rng==6 and len(z) else FAR
        if rng==6 and a==b: return None
    w=want(a,b,p['tf'] or tf,rows=k['rows'],per=k['ticks'],va=k['va'])
    d=max(abs(p[x]-w[x]) for x in('poc','vah','val')); ok=d<1e-6 and abs(p['total']-w['total'])<1e-3 and p['rows']==w['rows']
    return (v,ok,k,p,{x:w[x] for x in('poc','vah','val','total','rows')})
with cf.ThreadPoolExecutor(2) as ex: res=[r for r in ex.map(one,[(v,i) for i in range(150) for v in(5,4)]) if r]
print({v:sum(r[0]==v for r in res) for v in(5,4)},'differences',sum(not r[1] for r in res)); print([r for r in res if not r[1]][:2])
