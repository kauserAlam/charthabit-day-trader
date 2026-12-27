import sys,json,datetime as dt; sys.path.insert(0,'/home/claude/vp')
from ref import *
from zoneinfo import ZoneInfo
NY=ZoneInfo('America/New_York')
M=[('Gold','OANDA_XAUUSD',.001,17),('EUR/USD','OANDA_EURUSD',.00001,17),('USD/JPY','OANDA_USDJPY',.001,17),('S&P 500 futures','CME_MINI_ES1',.25,17),('Bitcoin','COINBASE_BTCUSD',.01,None)]
def days(b,cut_):
    # index ranges of the trading days
    if cut_ is None: key=[int(t//86400) for t in b['t']]
    else: key=[(dt.datetime.fromtimestamp(t,NY)+dt.timedelta(hours=24-cut_)).date().toordinal() for t in b['t']]
    key=np.array(key); u,i=np.unique(key,return_index=True); j=np.r_[i[1:],len(key)]
    return [(a,z) for a,z in zip(i,j)]
def prof(b,a,z,tick):
    pc=np.r_[b['o'][a] if a==0 else b['c'][a-1],b['c'][a:z-1]]
    return profile(*[b[k][a:z] for k in 'ohlcv'],pc,tick=tick)
if __name__=='__main__':
    tot=dict(n=0,p=0,m=0,p5=0,m5=0); allr=[]
    print('market | days | window | POC touched next day | mirror level | within 5 days POC | mirror | median distance in % of the day range')
    for name,f,tick,cut_ in M:
        b=load(f+'.json'); D=[d for d in days(b,cut_) if d[1]-d[0]>=48]
        P=[prof(b,a,z,tick) for a,z in D]; n=p=m=p5=m5=0; dist=[]
        for k in range(len(D)-1):
            a,z=D[k+1]; O=b['o'][a]; L=P[k]['poc']; X=2*O-L; hi,lo=b['h'][a:z],b['l'][a:z]
            t=lambda q,u,v: bool(((b['h'][u:v]>=q)&(b['l'][u:v]<=q)).any())
            n+=1; p+=t(L,a,z); m+=t(X,a,z); dist.append(abs(L-O)/(b['h'][D[k][0]:D[k][1]].max()-b['l'][D[k][0]:D[k][1]].min()))
            if k+5<len(D): e=D[k+5][1]; p5+=t(L,a,e); m5+=t(X,a,e)
        n5=len(D)-5
        U=lambda t: dt.datetime.fromtimestamp(t,dt.timezone.utc).strftime('%d %b %Y')
        print(name,'|',n,'|',U(b['t'][D[0][0]]),'to',U(b['t'][D[-1][1]-1]),'| %d (%.0f%%) | %d (%.0f%%) | %.0f%% | %.0f%% | %.0f%%'%(p,100*p/n,m,100*m/n,100*p5/n5,100*m5/n5,100*np.median(dist)))
        for k,v in zip(('n','p','m'),(n,p,m)): tot[k]+=v
        tot['p5']+=p5; tot['m5']+=m5; tot['n5']=tot.get('n5',0)+n5
    print('all',tot['n'],'POC %d (%.1f%%) mirror %d (%.1f%%)'%(tot['p'],100*tot['p']/tot['n'],tot['m'],100*tot['m']/tot['n']),'five days %.1f%% %.1f%%'%(100*tot['p5']/tot['n5'],100*tot['m5']/tot['n5']))
