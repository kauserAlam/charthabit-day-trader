from study import *
import glob
D0='/tmp/claude-tool-results/dc867d46-f0d3-5c36-9981-bf3c3a92c6f0/'
B={}
for f in glob.glob(D0+'*.txt'):
    try: d=json.load(open(f))
    except Exception: continue
    if isinstance(d,dict) and d.get('symbol')=='OANDA:EURUSD' and d.get('interval') in('1m','1') and isinstance(d.get('bars'),dict):
        b=d['bars']
        for i,t in enumerate(b['t']): B[t]=[b[k][i] for k in 'ohlcv']
T=sorted(B); json.dump({'bars':dict(t=T,**{k:[B[t][j] for t in T] for j,k in enumerate('ohlcv')})},open('eur1m.json','w'))
def agg(b,s):
    k=b['t']//s*s; u,i=np.unique(k,return_index=True); j=np.r_[i[1:],len(k)]-1
    return dict(t=u,o=b['o'][i],h=np.maximum.reduceat(b['h'],i),l=np.minimum.reduceat(b['l'],i),c=b['c'][j],v=np.add.reduceat(b['v'],i))
if __name__=='__main__':
    for name,path,tick,unit,un in (('Gold','../xau1m_all.json',.001,1,'$'),('EUR/USD','eur1m.json',.00001,.0001,'pips')):
        m=load(path); full=[(a,z) for a,z in days(m,17) if z-a>=1300]
        print(name,len(full),'full days',dt.datetime.fromtimestamp(m['t'][full[0][0]],dt.timezone.utc),dt.datetime.fromtimestamp(m['t'][full[-1][1]-1],dt.timezone.utc),'median range %.1f %s'%(np.median([(m['h'][a:z].max()-m['l'][a:z].min())/unit for a,z in full]),un))
        base=[prof(m,a,z,tick) for a,z in full]; rg=np.array([m['h'][a:z].max()-m['l'][a:z].min() for a,z in full])
        for s in (300,900,1800,3600,14400):
            g=agg(m,s); dd=[(np.searchsorted(g['t'],m['t'][a]//s*s),np.searchsorted(g['t'],m['t'][z-1]//s*s)+1) for a,z in full]
            P=[prof(g,a,z,tick) for a,z in dd]
            e=lambda k: np.array([abs(p[k]-q[k]) for p,q in zip(P,base)])
            same=np.mean(e('poc')<=np.array([q['step']*1.5 for q in base]))
            print('  %3d min: POC off by median %.2f, mean %.2f, worst %.2f %s | mean %.1f%% of the range | same or next row %d of %d | VAH mean %.2f VAL mean %.2f'%(s/60,np.median(e('poc'))/unit,e('poc').mean()/unit,e('poc').max()/unit,un,100*(e('poc')/rg).mean(),round(same*len(P)),len(P),e('vah').mean()/unit,e('val').mean()/unit))
