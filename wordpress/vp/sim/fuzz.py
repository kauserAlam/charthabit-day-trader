exec(open('suite.py').read().split('FAR=4e9')[0]); FAR=4e9
import concurrent.futures as cf
random.seed(7)
# a second data file with real volume in the last column
if True:
    with open('real.csv','w') as f:
        for i,t in enumerate(m['t']): f.write('%d,%r,%r,%r,%r,%d,%d\n'%(t,m['o'][i],m['h'][i],m['l'][i],m['c'][i],m['v'][i],m['v'][i]*3+1))
def one(i):
    rnd=random.Random(i); v=rnd.choice((5,4)); tf=rnd.choice((1,5,15,30,60,240,1440)); rng=rnd.randrange(7)
    k=dict(range=rng,tf=tf,bars=rnd.choice((2,3,17,200,900,5000)),count=rnd.choice((1,2,5,20)),rows=rnd.choice((2,7,100,333,500)),ticks=rnd.choice((0,0,0,1,40,5000,900000)),va=rnd.choice((5,50,70,100)),side=rnd.randrange(2),split=rnd.randrange(2),width=rnd.choice((1,30,100)),wpx=rnd.choice((60,333,1100,2560)),hpx=rnd.choice((55,240,900,1400)),scale=rnd.randrange(6),scroll=rnd.choice((0,0,50,3000)),shift=rnd.choice((0,20)),digits=rnd.choice((2,3)),timer=rnd.choice((0,2)))
    if rng>4 and rnd.random()<.6: k['from']=rnd.randrange(1796100000,1798137000); k['to']=rnd.randrange(1796100000,1798137000)
    r=subprocess.run(['./vp%d'%v,'data='+('real.csv' if i%3==0 else 'xau.csv')]+['%s=%s'%x for x in k.items()],capture_output=True,text=True)
    if r.returncode: return 'CRASH %s %s %s'%(v,k,r.stderr[:700])
    R=json.loads(r.stdout); out=[]
    for p in R['vp']:
        if not p['rows']: continue
        a,b=p['first'],p['end'] or FAR
        if rng in(0,6) and p['end']:
            g=G[tf]['t'] if tf in G else None; z=g[g>=b]; b=z[0] if len(z) else FAR
        kk=(m['t']>=a)&(m['t']<b); w=(m['v'][kk]*3+1).sum() if (i%3==0 and v==5) else m['v'][kk].sum()
        if abs(w-p['total'])>1e-3*max(1,w/1e6): out.append('TOTAL %s %s %s %s'%(v,k,p['total'],w))
    return (len(R['vp']),out)
with cf.ThreadPoolExecutor(2) as ex: res=list(ex.map(one,range(360)))
print('runs',len(res),'crashes',sum(isinstance(x,str) for x in res),'profiles',sum(x[0] for x in res if not isinstance(x,str)),'wrong totals',sum(len(x[1]) for x in res if not isinstance(x,str)))
for x in res:
    if isinstance(x,str): print(x); break
for x in [y for x in res if not isinstance(x,str) for y in x[1]][:4]: print(x)
