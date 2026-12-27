import json,sys,numpy as np,datetime as dt
from ref import profile,load
F=sys.argv[1]
d=json.load(open(F)); v=d['values']; t=np.array(v['t']); P=[np.array([np.nan if x is None else x for x in v['plots'][k]],float) for k in ('plot_3','plot_4','plot_5')]
print('bars',len(t),'first',dt.datetime.utcfromtimestamp(t[0]),'last',dt.datetime.utcfromtimestamp(t[-1]))
print('plots',[p['title'] for p in d['metainfo']['plots']], 'notice',d.get('notice'))
print({i['id']:(i['name'],i['defval']) for i in d['metainfo']['inputs'][:4]})
# bars where the finished levels change = first daily bar of a new month
ch=[i for i in range(1,len(t)) if not np.isnan(P[0][i]) and (P[0][i]!=P[0][i-1] or P[1][i]!=P[1][i-1] or P[2][i]!=P[2][i-1])]
print('changes at',[dt.datetime.utcfromtimestamp(t[i]).strftime('%d %b %Y %H:%M') for i in ch])
m=load('study/OANDA_XAUUSD.json'); print('15m data',dt.datetime.utcfromtimestamp(m['t'][0]),dt.datetime.utcfromtimestamp(m['t'][-1]),len(m['t']))
bad=0;n=0
for a,b in zip(ch[:-1],ch[1:]):
    if t[a]<m['t'][0]: continue
    k=(m['t']>=t[a])&(m['t']<t[b]); idx=np.flatnonzero(k)
    pc=np.r_[np.nan,m['c'][:-1]][idx]
    r=profile(*[m[x][idx] for x in 'ohlcv'],pc,rows=100,va=70,tick=0.001)
    ref=(r['poc'],r['vah'],r['val']); got=(P[0][b],P[1][b],P[2][b])
    dif=max(abs(x-y) for x,y in zip(ref,got)); n+=1; bad+=dif>0.0006
    print(dt.datetime.utcfromtimestamp(t[a]+86400*3).strftime('%b %Y'),'small bars',len(idx),'ref %.4f %.4f %.4f'%ref,'pine %.4f %.4f %.4f'%got,'max diff %.6f'%dif, 'row %.3f'%r['step'])
print('months',n,'different',bad)
