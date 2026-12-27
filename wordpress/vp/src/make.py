import asyncio, base64, json, sys
from playwright.async_api import async_playwright
D=json.load(open('data.json'))
jobs=[
 ('read','volume-profile-how-to-read',{**D['read'],'n':'Gold (OANDA), 21 to 24 December 2026, built from 3,933 one-minute bars.'}),
 ('day','volume-profile-gold-each-day',{**D['day'],'n':'Gold (OANDA), 30-minute candles, profiles from one-minute bars, December 2026.'}),
 ('mag','volume-profile-poc-magnet-test',{'t':'Does price come back to yesterday’s POC?','r':[['Gold',66,64],['EUR/USD',70,65],['USD/JPY',71,70],['S&P 500 futures',82,74],['Bitcoin',76,79],['All 1,339 days',73,71]],'n':'Share of days on which the level traded the next day, 28 Dec 2025 to 27 Dec 2026.'}),
 ('r80','volume-profile-80-percent-rule-test',{'t':'The 80% rule reached its target in 47% of cases','r':[['Gold',34,71],['EUR/USD',40,79],['USD/JPY',22,61],['S&P 500 futures',32,59],['Bitcoin',22,51],['All together',150,321]],'n':'Daily value area, two half-hour closes back inside. 28 Dec 2025 to 27 Dec 2026.'}),
 ('flip','volume-profile-m1-against-m5',{**D['flip'],'t':'One day of gold, two points of control','n':'Same day, same method, 100 rows. Only the size of the bars is different.'}),
]
covers=[
 {'s':'vp-tv','c':'TradingView','h':'Free volume profile for TradingView','m':'vprofile','l':'r','p':['#3B2A8C','#140F33','#7DE2D1'],'f':'volume-profile-indicator-tradingview'},
 {'s':'vp-mt5','c':'MT5','h':'Volume profile for MT5, free download','m':'vprofile','l':'l','p':['#0E5E52','#06231F','#FFC46B'],'f':'volume-profile-indicator-mt5'},
 {'s':'vp-mt4','c':'MT4','h':'Volume profile for MT4 forex charts','m':'vprofile','l':'r','p':['#8A3B1C','#2C1009','#9AD7FF'],'f':'volume-profile-indicator-mt4'}]
async def main():
    only=sys.argv[1:]
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--allow-file-access-from-files'])
        p=await b.new_page(); p.on('pageerror',lambda e:print('ERR',e)); await p.goto('file:///home/claude/live/review/cv/blank.html')
        for f in('gen.js','cotpics.js','vppics.js'): await p.add_script_tag(path=f)
        fnt='data:font/woff2;base64,'+base64.b64encode(open('font.woff2','rb').read()).decode()
        enc='const b=new Uint8Array(await m.blob.arrayBuffer());let s="";for(const v of b)s+=String.fromCharCode(v);return {...m,blob:0,b:btoa(s)}'
        for k,name,d in jobs:
            if only and k not in only: continue
            r=await p.evaluate('async([k,d,f])=>{const m=await VX[k](d,f);'+enc+'}',[k,d,fnt]); open(name+'.webp','wb').write(base64.b64decode(r['b'])); print(name,r['w'],r['h'],'title',r['z'])
        for c in covers:
            if only and 'covers' not in only: continue
            r=await p.evaluate('async([o,f])=>{const m=await CV.make(o,f);'+enc+'}',[c,fnt]); open(c['f']+'.webp','wb').write(base64.b64decode(r['b'])); print(c['f'],{k:r[k] for k in('lines','fs','maxw','limit','endY')})
        print('font',await p.evaluate("[...document.fonts].map(f=>f.family+' '+f.status).join()")); await b.close()
asyncio.run(main())
