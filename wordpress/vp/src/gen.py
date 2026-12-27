# makes the .mq5 and the .mq4 file from the shared source: only #ifdef __MQL5__ / __MQL4__ / #else / #endif are resolved
import sys
def make(src, on):
    out=[]; st=[]
    for l in src.split('\n'):
        t=l.strip()
        if t.startswith('#ifdef __MQL'): st.append(('__MQL5__' if '5' in t else '__MQL4__')==on); continue
        if t=='#else' and st: st[-1]=not st[-1]; continue
        if t=='#endif' and st: st.pop(); continue
        if all(st): out.append(l)
    assert not st
    return '\n'.join(out)
s=open('vp.master.mqh').read()
for on,name in (('__MQL5__','ChartHabit_Volume_Profile.mq5'),('__MQL4__','ChartHabit_Volume_Profile.mq4')):
    t=make(s,on); open(name,'w').write(t); print(name,len(t),t.count('\n'))
