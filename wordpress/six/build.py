import re,html,json,hashlib,subprocess
from edits import E
from links import L,RISK
from bs4 import BeautifulSoup
def txt(h): return re.sub(r'\s+',' ',BeautifulSoup(h,'html.parser').get_text(' ',strip=True))
live=json.load(open('live.json')); out={}; allint=set(); allext=set()
for k,v in E.items():
    t=live[k]['content']; old=t
    for o,n in v['edits']+L[k]:
        assert t.count(o)==1,(k,t.count(o),o[:80]); t=t.replace(o,n)
    t=t.rstrip()+v['tail']+'\n<p><em>'+RISK[k]+'</em></p>'
    s=BeautifulSoup(t,'html.parser')
    I=[x['href'] for x in s.find_all('a') if x['href'].startswith('/')]; X=[x['href'] for x in s.find_all('a') if x['href'].startswith('http')]
    assert len(I)==len(set(I)),(k,'double link',[i for i in I if I.count(i)>1])
    allint|=set(I); allext|=set(X)
    wo,wn=len(txt(old).split()),len(txt(t).split())
    # words of the old text without the new Sources part
    wb=len(txt(t[:t.index('<h2>Sources</h2>')]).split())
    P=txt(t); bad=re.findall(r'—|–|\b(?:crucial|robust|delve|navigate|unlock|seamless|leverage your|landscape|Here is|Here are|Here\'s|Moreover|Furthermore|Additionally)\b',P)
    for tag in ('p','li','ul','ol','a','em','strong','h2','h3','figure','table'): assert len(re.findall('<%s[ >]'%tag,t))==t.count('</%s>'%tag),(k,tag)
    open(f'new/{k}.html','w').write(t)
    h=hashlib.sha256(t.encode()).hexdigest()[:12]; out[k]=dict(hash=h,tags=v['tags'],desc=v['desc'],focus=v['focus'],slug=live[k]['slug'])
    fk=[f for f in v['focus'].split(',') if f not in (P+' '+live[k]['title']).lower()]
    print(k,live[k]['slug'],'words',wo,'->',wb,'+ sources =',wn,'| internal',len(I),'| external',len(X),'| tags',len(set(v['tags'])),'| desc',len(v['desc']),'| bad',bad,'| focus not in text',fk,'|',h)
json.dump(out,open('new/meta.json','w'),indent=1)
print()
for u in sorted(allint):
    c=subprocess.run(['curl','-s','-o','/dev/null','-w','%{http_code}','https://charthabit.com'+u],capture_output=True,text=True).stdout
    if c!='200': print(c,u)
print(len(allint),'internal checked;',len(allext),'external:'); print('\n'.join(sorted(allext)))
