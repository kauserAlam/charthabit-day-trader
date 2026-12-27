from study import *
from math import comb
only_p=only_m=0
for name,f,tick,cut_ in M:
    b=load(f+'.json'); D=[d for d in days(b,cut_) if d[1]-d[0]>=48]; P=[prof(b,a,z,tick) for a,z in D]
    for k in range(len(D)-1):
        a,z=D[k+1]; O=b['o'][a]; L=P[k]['poc']; X=2*O-L; t=lambda q: bool(((b['h'][a:z]>=q)&(b['l'][a:z]<=q)).any())
        p,m=t(L),t(X); only_p+=p and not m; only_m+=m and not p
n=only_p+only_m; k=max(only_p,only_m); pv=2*sum(comb(n,i) for i in range(k,n+1))/2**n
print('only the POC',only_p,'only the mirror',only_m,'two-sided sign test p = %.3f'%pv)
