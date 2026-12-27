from study import *
def rth(b):
    # regular session of US stocks and stock futures, 9:30 to 16:00 New York
    L=[dt.datetime.fromtimestamp(t,NY) for t in b['t']]
    k=np.array([(x.hour*60+x.minute>=570) and (x.hour*60+x.minute<960) and x.weekday()<5 for x in L]); d=np.array([x.toordinal() for x in L])
    out=[]
    for u in np.unique(d[k]):
        i=np.flatnonzero(k&(d==u))
        if len(i)==26: out.append((i[0],i[-1]+1))
    return out
def run(b,D,P,tick):
    r=dict(days=0,outside=0,entry=0,hit=0,mirror=0,backout=0,first=0)
    for k in range(len(D)-1):
        a,z=D[k+1]; O=b['o'][a]; H,L=P[k]['vah'],P[k]['val']; r['days']+=1
        if L<=O<=H: continue
        r['outside']+=1; above=O>H; m=(z-a)//2
        c=b['c'][a:a+2*m].reshape(m,2)[:,1]; ins=(c<=H)&(c>=L)
        j=[i for i in range(1,m) if ins[i] and ins[i-1]]
        if not j: continue
        e=a+2*(j[0]+1); r['entry']+=1
        if e>=z: continue
        E=b['c'][e-1]; X=L if above else H; Y=2*E-X
        hi,lo=b['h'][e:z],b['l'][e:z]
        t=np.flatnonzero((lo<=X) if above else (hi>=X)); y=np.flatnonzero((hi>=Y) if above else (lo<=Y))
        r['hit']+=len(t)>0; r['mirror']+=len(y)>0
        r['first']+=len(t)>0 and (len(y)==0 or t[0]<y[0])
    return r
T={}
print('market | days | opened outside | back inside for two half hours | reached the other side | same distance the other way')
for name,f,tick,cut_ in M+[('S&P 500 futures, 9:30 to 16:00','CME_MINI_ES1',.25,'rth')]:
    b=load(f+'.json'); D=rth(b) if cut_=='rth' else [d for d in days(b,cut_) if d[1]-d[0]>=48]
    P=[prof(b,a,z,tick) for a,z in D]; r=run(b,D,P,tick)
    print(name,'|',r['days'],'|',r['outside'],'|',r['entry'],'| %d (%.0f%%) | %d (%.0f%%)'%(r['hit'],100*r['hit']/r['entry'],r['mirror'],100*r['mirror']/r['entry']))
    if cut_!='rth':
        for k,v in r.items(): T[k]=T.get(k,0)+v
print('all five',T,'%.1f%% %.1f%%'%(100*T['hit']/T['entry'],100*T['mirror']/T['entry']))
