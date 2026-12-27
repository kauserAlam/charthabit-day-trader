# texts + picture ids -> post content, and one JSON file with everything the browser needs
import re,json,hashlib,html
from posts import P
U='https://charthabit.com/wp-content/uploads/2026/12/'
M={'volume-profile-indicator-tradingview':(1003590,1200,675),'volume-profile-indicator-mt5':(1003591,1200,675),'volume-profile-indicator-mt4':(1003592,1200,675),'volume-profile-how-to-read':(1003593,1350,1068),'volume-profile-gold-each-day':(1003594,1350,1035),'volume-profile-poc-magnet-test':(1003600,1350,963),'volume-profile-mt5-each-day':(1003601,1350,800),'volume-profile-mt5-fixed-range-lines':(1003602,1350,800),'volume-profile-80-percent-rule-test':(1003603,1350,891),'volume-profile-mt4-visible-range':(1003604,1350,800),'volume-profile-m1-against-m5':(1003605,1350,1035)}
R='/home/claude/charthabit-day-trader/wordpress/vp/'
h=lambda s: hashlib.sha256(s.encode()).hexdigest()[:12]
def fig(m):
    n,alt,cap=m.group(1),m.group(2),m.group(3); i,w,hh=M[n]
    return '<figure class="wp-block-image size-full"><img class="wp-image-%d" src="%s%s.webp" alt="%s" width="%d" height="%d" /><figcaption>%s</figcaption></figure>'%(i,U,n,html.escape(alt),w,hh,cap)
out=[]
for p in P:
    t=open(p['key']+'.html').read().strip()+'\n'
    t=re.sub(r'\{\{([^|}]+)\|([^|]*)\|([^}]*)\}\}',fig,t)
    t=t.replace('href="/','href="https://charthabit.com/')
    t=re.sub(r'<a href="(https://(?!charthabit\.com)[^"]+)">',r'<a href="\1" target="_blank" rel="noopener">',t)
    t=t.replace('<table>','<figure class="wp-block-table"><table>').replace('</table>','</table></figure>')
    assert '{{' not in t and '—' not in t and '–' not in t
    open(R+'post-%s.html'%p['key'],'w').write(t)
    code=open(R+'code/'+p['code']).read()
    out.append({**{k:p[k] for k in('key','slug','title','cat','tags','excerpt','rank')},'img':M[p['cover'][0]][0],'ch':{k:(v if isinstance(v,str) else '\n'.join(v)) for k,v in p['ch'].items()},'html':'post-%s.html'%p['key'],'hash':h(t),'code':'code/'+p['code'],'codehash':h(code)})
json.dump(out,open(R+'posts.json','w'),ensure_ascii=False,indent=1)
for o in out: print(o['key'],o['hash'],o['codehash'],len(open(R+o['html']).read()))
