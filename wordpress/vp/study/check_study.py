# second, separate implementation in plain Python of the two one-year tests
import json,datetime as dt
from zoneinfo import ZoneInfo
NY=ZoneInfo('America/New_York')
def vp(bars,tick,prev):
    hi=max(b[2] for b in bars)+tick/2; lo=min(b[3] for b in bars)-tick/2; st=(hi-lo)/100; row=[0.0]*100
    for b in bars:
        t,u=b[2]+tick/2,b[3]-tick/2
        for r in range(100):
            x=min(t,lo+(r+1)*st)-max(u,lo+r*st)
            if x>0: row[r]+=b[5]*x/(t-u)
    m=max(row); p=min((r for r in range(100) if row[r]==m),key=lambda r:abs(r-49.5)); up=dn=p; s=m; g=.7*sum(row)
    while s<g:
        a=row[up+1] if up<99 else -1; b=row[dn-1] if dn>0 else -1
        if a>=b: up+=1; s+=a
        else: dn-=1; s+=b
    return lo+(p+.5)*st, lo+(up+1)*st-tick/2, lo+dn*st+tick/2
R=[0]*8
for f,tick,cut in (('OANDA_XAUUSD',.001,17),('OANDA_EURUSD',.00001,17),('OANDA_USDJPY',.001,17),('CME_MINI_ES1',.25,17),('COINBASE_BTCUSD',.01,0)):
    b=json.load(open(f+'.json'))['bars']; D={}
    for t,o,h,l,c,v in zip(*[b[k] for k in 'tohlcv']):
        if cut: x=dt.datetime.fromtimestamp(t,NY); d=x.date()+dt.timedelta(days=1 if x.hour>=17 else 0)
        else: d=dt.datetime.fromtimestamp(t,dt.timezone.utc).date()
        D.setdefault(d,[]).append((t,o,h,l,c,v))
    K=[D[k] for k in sorted(D) if len(D[k])>=48]; L=[vp(x,tick,0) for x in K]; one=[0]*7
    for i in range(len(K)-1):
        p,H,Lw=L[i]; n=K[i+1]; O=n[0][1]; one[0]+=1
        one[1]+=any(x[3]<=p<=x[2] for x in n); one[2]+=any(x[3]<=2*O-p<=x[2] for x in n)
        if Lw<=O<=H: continue
        half=[n[j+1][4] for j in range(0,len(n)-1,2)]; e=None
        for j in range(1,len(half)):
            if Lw<=half[j]<=H and Lw<=half[j-1]<=H: e=(j+1)*2; break
        if e is None: continue
        one[3]+=1
        if e>=len(n): continue
        E=n[e-1][4]; X=Lw if O>H else H; Y=2*E-X; rest=n[e:]
        one[4]+=any((x[3]<=X) if O>H else (x[2]>=X) for x in rest); one[5]+=any((x[2]>=Y) if O>H else (x[3]<=Y) for x in rest)
    print(f,one); R=[a+b_ for a,b_ in zip(R,one)]
print('all',R)
