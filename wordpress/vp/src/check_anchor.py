import json,numpy as np,datetime as dt,sys
from ref import profile
U=lambda x:dt.datetime.fromtimestamp(x,dt.timezone.utc).strftime('%d %b %H:%M')
b=json.load(open(sys.argv[1])); m={k:np.array(v,float) for k,v in b['bars'].items()}
print(b['symbol'],b['interval'],b['count'],U(m['t'][0]),U(m['t'][-1]),'first',b.get('session'))
a=1797206400; k=np.flatnonzero(m['t']>=a); pc=np.r_[np.nan,m['c'][:-1]][k]
r=profile(*[m[x][k] for x in 'ohlcv'],pc,rows=100,va=70,tick=0.01)
print('small bars',len(k),'ref  %.4f %.4f %.4f'%(r['poc'],r['vah'],r['val']),'row %.4f'%r['step'],'volume %.0f'%r['total'])
print('pine 328.7418 337.9060 323.4264')
