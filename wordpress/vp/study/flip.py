from coarse import *
m=load('../xau1m_all.json'); full=[(a,z) for a,z in days(m,17) if z-a>=1300]; g=agg(m,300)
for a,z in full:
    p=prof(m,a,z,.001); d0,d1=np.searchsorted(g['t'],m['t'][a]//300*300),np.searchsorted(g['t'],m['t'][z-1]//300*300)+1; q=prof(g,d0,d1,.001)
    if abs(p['poc']-q['poc'])>5:
        t=p['up']+p['dn']; r=lambda x:int((x-p['lo'])/p['step']); i,j=r(p['poc']),r(q['poc'])
        tq=q['up']+q['dn']; s=lambda x:int((x-q['lo'])/q['step'])
        print(dt.datetime.fromtimestamp(m['t'][z-1],NY).strftime('%a %d %b'),'range %.1f to %.1f'%(m['l'][a:z].min(),m['h'][a:z].max()),'M1 POC %.2f with %.0f ticks'%(p['poc'],t[i]),'| M5 POC %.2f'%q['poc'],'which has %.0f in the M1 profile (%.1f%% less)'%(t[j],100*(1-t[j]/t[i])),'| in the M5 profile %.0f against %.0f'%(tq[s(q['poc'])],tq[s(p['poc'])]))
