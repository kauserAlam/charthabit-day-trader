"""Build the COT page: tool, article, questions. usage: python3 build.py [--local]"""
import datetime as dt, html, json, re, subprocess, sys
P='/home/claude/cot/page/'; IDX='/home/claude/cot/br/public/cot/index.json'
rd=lambda p:open(p,encoding='utf-8').read(); esc=lambda s:html.escape(str(s),quote=True)
D=json.loads(rd(IDX)); css=rd(P+'cot.css'); body=rd(P+'body.html')
subprocess.run(['node',P+'nolt.mjs',P+'cot.js',P+'cot.min.js'],check=True); js=rd(P+'cot.min.js')
mcss=re.sub(r'\s*\n\s*','',re.sub(r'/\*.*?\*/','',css,flags=re.S)).strip()
MIN='\u2212'
ab=lambda n:f'{abs(round(n)):,}'
sg=lambda n:('+' if n>0 else '' if n==0 else MIN)+ab(n)
d=lambda s:dt.date.fromisoformat(s); med=lambda s:f'{d(s):%b} {d(s).day}, {d(s).year}'
INTRO=rd(P+'intro.txt').strip()
GROUPS=[('metals','Metals'),('forex','Currencies'),('crypto','Crypto'),('indices','Stock indices'),('energy','Energy'),('rates','Interest rates'),('farm','Farm goods')]
POP='gold silver copper us-dollar-index euro british-pound japanese-yen canadian-dollar australian-dollar bitcoin ether sp-500 nasdaq-100 dow-jones vix crude-oil natural-gas us-10-year-note'.split()
QUICK=[('gold','Gold'),('silver','Silver'),('euro','Euro'),('british-pound','Pound'),('japanese-yen','Yen'),('sp-500','S&P 500'),('nasdaq-100','Nasdaq 100'),('crude-oil','Crude oil'),('bitcoin','Bitcoin')]
def calc(m,y='3'):
    r=m['last']; net=r[2]-r[3]; lo,hi,_=m['span'][y]; w=m['week']; i=int((net-lo)/(hi-lo)*100+.5) if hi>lo else 50
    return dict(net=net,long=r[2],short=r[3],oi=r[1],pct=net/r[1]*100,chg=None if not w else net-(w[2]-w[3]),lo=lo,hi=hi,i=i)
def track(c,y=3):
    z=f'<u style="left:{-c["lo"]/(c["hi"]-c["lo"])*100:.1f}%"></u>' if c['hi']>0>c['lo'] else ''
    far=' is-far' if c['i']>=90 or c['i']<=10 else ''
    return f'<span class="cot-tr{far}" role="img" aria-label="COT index {c["i"]} of 100. {y}-year low {sg(c["lo"])}, high {sg(c["hi"])}">{z}<b style="left:{c["i"]}%"></b></span>'
flag=lambda i:'<em class="cot-flag">Near the high</em>' if i>=90 else '<em class="cot-flag">Near the low</em>' if i<=10 else ''
def row(m):
    c=calc(m); g=c['chg']; cls='up' if g and g>0 else 'dn' if g and g<0 else ''
    return (f'<tr data-cm="{m["k"]}"><th scope="row"><a href="#{m["k"]}">{esc(m["t"])}</a></th><td class="w1">{ab(c["long"])}</td><td class="w1">{ab(c["short"])}</td><td class="nt">{sg(c["net"])}</td>'
      f'<td class="ch"><span class="{cls}">{"n/a" if g is None else sg(g)}</span></td><td class="w2">{MIN if c["pct"]<0 else ""}{abs(c["pct"]):.1f}%</td><td class="tk">{track(c)}</td><td class="ix"><b>{c["i"]}</b>{flag(c["i"])}</td><td class="w1 sp"></td></tr>')
M=D['markets']; by={m['k']:m for m in M}; gold=calc(by['gold'])
opts=''.join(f'<optgroup label="{esc(n)}">'+''.join(f'<option value="{m["k"]}"{" selected" if m["k"]=="gold" else ""}>{esc(m["t"])}</option>' for m in M if m['g']==g)+'</optgroup>' for g,n in GROUPS)
quick=''.join(f'<button type="button" data-cm="{k}" aria-pressed="{"true" if k=="gold" else "false"}">{esc(n)}</button>' for k,n in QUICK)
far=sum(1 for m in M if calc(m)['i']>=90 or calc(m)['i']<=10)
TAB={'indices':'Indices','rates':'Rates','farm':'Farm'}
tabs=''.join(f'<button type="button" data-cf="{f}" aria-pressed="{"true" if f=="pop" else "false"}">{n}</button>' for f,n in [('pop','Popular'),('far',f'At an extreme (<span id="cot-far"><!--cot:far-->{far}<!--/cot:far--></span>)')]+[(g,TAB.get(g,n)) for g,n in GROUPS]+[('all',f'All {len(M)}')])
REL=rd(P+'releases.txt').split(); nxt=next(x for x in REL if x>dt.date.today().isoformat()); nd=d(nxt)
where=lambda i:'close to their most bullish position in three years' if i>=90 else 'close to their most bearish position in three years' if i<=10 else 'in the upper part of their 3-year range' if i>65 else 'in the lower part of their 3-year range' if i<35 else 'near the middle of their 3-year range'
say=f'They hold {ab(gold["long"])} long and {ab(gold["short"])} short contracts, which puts them {where(gold["i"])}. In a week they were net {"buyers" if gold["chg"]>0 else "sellers"} of {ab(gold["chg"])} contracts.'
slim={'v':D['v'],'made':D['made'],'date':D['date'],'markets':M,'chart':D['chart']}
fill={'INTRO':INTRO,'ASOF':med(D['date']),'NEXT':f'{nd:%a}, {nd:%b} {nd.day}','OPTIONS':opts,'QUICK':quick,'NET':f'{ab(gold["net"])} <small>net {"long" if gold["net"]>0 else "short"}</small>','SAY':say,'IX':str(gold['i']),'TABS':tabs,'ROWS':''.join(row(m) for m in M),'N':str(len(M)),'RELEASES':' '.join(REL),'DATA':json.dumps(slim,separators=(',',':'),ensure_ascii=False).replace('<','\\u003c')}
for k,v in fill.items(): body=body.replace('{{'+k+'}}',v)
assert '{{' not in body, re.findall(r'\{\{\w+\}\}',body)
assert '</script' not in js
tool=f'<div class="cot" id="cot">\n<style>{mcss}</style>\n{body.strip()}\n<script>{js}</script>\n</div>'
assert '\n\n\n' not in tool and ']]>' not in tool
import blocks as BL, base64, os
IMG=json.loads(rd(P+'images.json')) if os.path.exists(P+'images.json') else {}
def pic(k,name,alt,cap):
    m=IMG.get(name); url=m['url'] if m and '--local' not in sys.argv else 'data:image/webp;base64,'+base64.b64encode(open('/home/claude/cot/pics/'+name+'.webp','rb').read()).decode()
    return BL.image(url,m['id'] if m else 0,0,0,esc(alt),cap)
def spell(a):
    by=[]
    for x in a:
        k=x[:7]
        if by and by[-1][0]==k: by[-1][1].append(d(x).day)
        else: by.append((k,[d(x).day],f'{d(x):%B}'))
    an=lambda l:', '.join(map(str,l[:-1]))+' and '+str(l[-1]) if len(l)>1 else str(l[0])
    p=[f'{m} {an(l)}'+('' if i+1<len(by) and by[i+1][0][:4]==k[:4] else ', '+k[:4]) for i,(k,l,m) in enumerate(by)]
    return '; '.join(p[:-1])+'; '+p[-1] if len(p)>2 else ' and '.join(p)
soon=[x for x in REL if x>dt.date.today().isoformat()][:6]
art=rd(P+'article.html').replace('{{DATES}}',spell(soon))
heads=re.findall(r'<h2 id="([^"]+)">(.*?)</h2>',art)
TOCN={'what-it-shows':'What the report shows','how-to-read':'How to read it: gold','test':'Do extremes predict a turn?','release':'Release time and dates','forex':'COT report for forex','normal':'What is normal per market','versions':'The three versions','mistakes':'Common mistakes','download':'Data for Excel or a script'}
art=art.replace('{{TOC}}','<nav class="cot-toc" aria-label="On this page"><strong>On this page</strong><ol>'+''.join(f'<li><a href="#{i}">{TOCN[i]}</a></li>' for i,_ in heads if i in TOCN)+'</ol></nav>')
art=art.replace('{{IMG1}}',pic(1,'cot-report-gold-longs-and-shorts','Two bars split gold futures into large speculators, their spreads, commercials and small traders, once for all longs and once for all shorts','On December 21 large speculators held 59% of all gold longs and 13% of the shorts. Commercials held 66% of the shorts. The grey part is spreads: big traders who are long and short at once.'))
art=art.replace('{{IMG2}}',pic(2,'cot-report-gold-extremes-test','Line of the net position in gold since 2016 with eleven marked COT extremes and the change of the gold price in the 13 weeks after each','Gold since 2016. After the six crowded shorts the price was higher 13 weeks later five times. After the five crowded longs it was lower only once.'))
art=art.replace('{{IMG3}}',pic(3,'cot-report-twice-a-week','Week plan: until December 11 Tuesday positions were reported on Friday, since December 16 Monday positions on Wednesday and Wednesday positions on Friday','The last weekly report came out on December 11, 2026. The first Wednesday report followed on December 16.'))
assert '{{' not in art
FAQ=json.loads(rd(P+'faq.json')); URL='https://charthabit.com/cot-report/'
ql=''.join(f'<details{" open" if i==0 else ""}><summary><h3>{html.escape(q,quote=False)}</h3><span class="cot-chev" aria-hidden="true"></span></summary><p>{html.escape(a,quote=False)}</p></details>' for i,(q,a) in enumerate(FAQ))
ld=[{"@context":"https://schema.org","@type":"FAQPage","mainEntity":[{"@type":"Question","name":q,"acceptedAnswer":{"@type":"Answer","text":a}} for q,a in FAQ]},
 {"@context":"https://schema.org","@type":"WebApplication","name":"COT Report Charts","url":URL,"description":"Charts of the CFTC Commitments of Traders report for 53 futures markets with net positions, COT index, weekly change and CSV download.","applicationCategory":"FinanceApplication","operatingSystem":"Any","browserRequirements":"Requires JavaScript","isAccessibleForFree":True,"offers":{"@type":"Offer","price":"0","priceCurrency":"USD"},"author":{"@type":"Person","name":"Kauser Alam","url":"https://kauseralam.com"}}]
lds=''.join('<script type="application/ld+json">'+json.dumps(x,ensure_ascii=False,separators=(',',':'))+'</script>' for x in ld); assert '<' not in json.dumps(ld)
MORE=[('currency-strength-meter','Currency strength meter','See which of the eight big currencies is strong or weak right now.'),('economic-calendar','Economic calendar','Fed, CPI and jobs dates that can turn a crowded market.'),('lot-size-calculator','Lot size calculator','Work out how many lots fit your account and your stop.')]
end=('<div class="cot">\n<section class="cot-card cot-faq" aria-labelledby="cot-fh"><div><h2 id="cot-fh">COT report questions</h2><p class="cot-note">Short answers to what traders search for most.</p></div><div class="cot-ql">'+ql+'</div></section>\n'
 '<section class="cot-card" aria-labelledby="cot-mh"><h2 id="cot-mh">More free tools</h2><div class="cot-mt">'+''.join(f'<a href="https://charthabit.com/{u}/"><strong>{n}</strong><span>{t}</span></a>' for u,n,t in MORE)+'</div></section>\n'+lds+'\n</div>')
H=lambda x:'<!-- wp:html -->\n'+x+'\n<!-- /wp:html -->'
page=H(tool)+'\n\n'+BL.group(art,'cot-art')+'\n\n'+H(end)
name='out.local.html' if '--local' in sys.argv else 'out.page.html'
open(P+name,'w',encoding='utf-8').write(page); open(P+'out.tool.html','w',encoding='utf-8').write(tool)
words=lambda x:len(re.sub(r'<[^>]+>',' ',re.sub(r'<(script|style|nav).*?</\1>',' ',x,flags=re.S)).split())
print('page',len(page.encode()),'tool',len(tool.encode()),'css',len(mcss),'js',len(js),'data',len(fill['DATA']),'| words: intro',len(INTRO.split()),'article',words(art),'faq',words(ql),'| dates:',spell(soon))
