# independent reference in numpy, written apart from the Pine and MQL code
import json, numpy as np
def load(p):
    b=json.load(open(p))['bars']; return {k:np.array(v,float) for k,v in b.items()}
def profile(o,h,l,c,v,pc,rows=100,va=70,tick=0.005,per=0,maxrows=500):
    m=(v>0)&(h>=l); o,h,l,c,v,pc=[np.asarray(x,float)[m] for x in (o,h,l,c,v,pc)]
    u=np.where(c>o,v,np.where(c<o,0,np.where(c>pc,v,np.where(c<pc,0,v*.5)))); d=v-u
    H=h+tick/2; L=l-tick/2; lo,hi=L.min(),H.max(); step=(hi-lo)/rows
    if per:
        step=per*tick
        while (hi-lo)/step>maxrows: step*=2
        lo=np.floor((lo+tick/2)/step+1e-6)*step-tick/2; rows=int(np.ceil((hi-lo)/step-1e-6))
    # share of every bar in every row = difference of clipped edges
    e=lo+np.arange(rows+1)*step
    up=np.zeros(rows); dn=np.zeros(rows)
    for s in range(0,len(v),4000):
        z=slice(s,s+4000); f=np.clip((e[None,:]-L[z,None])/(H[z,None]-L[z,None]),0,1); w=np.diff(f,axis=1)
        w[:,0]+=f[:,0]; w[:,-1]+=1-f[:,-1]     # rounding at the outer edges
        up+=u[z]@w; dn+=d[z]@w
    t=up+dn; mid=(rows-1)/2; best=t.max(); cand=np.flatnonzero(t==best); poc=int(cand[np.argmin(abs(cand-mid))])
    hiR=loR=poc; s=t[poc]; goal=t.sum()*va/100
    while s<goal and (hiR<rows-1 or loR>0):
        A=t[hiR+1] if hiR<rows-1 else -1; B=t[loR-1] if loR>0 else -1
        if A>=B: hiR+=1; s+=A
        else: loR-=1; s+=B
    return dict(lo=lo,step=step,rows=rows,up=up,dn=dn,poc=lo+(poc+.5)*step,vah=lo+(hiR+1)*step-tick/2,val=lo+loR*step+tick/2,total=t.sum(),raw=v.sum(),n=len(v),share=s/t.sum())
def line(r):
    i=np.arange(1,r['rows']+1)
    return 'n %d rows %d poc %.6f vah %.6f val %.6f total %.2f raw %.2f up %.6f dn %.6f share %.4f'%(r['n'],r['rows'],r['poc'],r['vah'],r['val'],r['total'],r['raw'],(r['up']*i).sum(),(r['dn']*i).sum(),r['share'])
def cut(m,a,b): 
    k=(m['t']>=a)&(m['t']<b); pc=np.r_[np.nan,m['c'][:-1]]; return [m[x][k] for x in 'ohlcv']+[pc[k]]
