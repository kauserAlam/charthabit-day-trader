# draws what the indicator put on the pretended chart: background, its picture, candles, tags and info lines
import sys,json,subprocess,datetime as dt
import numpy as np
from PIL import Image,ImageDraw,ImageFont
FD='/usr/share/fonts/truetype/'
def font(sz,b=False):
    for p in ('liberation/LiberationSans-%s.ttf'%('Bold' if b else 'Regular'),'dejavu/DejaVuSans%s.ttf'%('-Bold' if b else '')):
        try: return ImageFont.truetype(FD+p,sz)
        except OSError: pass
    return ImageFont.load_default()
TH={'dark':dict(bg=(0,0,0),grid=(38,44,56),up=(38,166,120),dn=(228,86,86),fill=None,ax=(170,178,190)),
    'light':dict(bg=(255,255,255),grid=(232,235,240),up=(30,140,100),dn=(214,69,65),fill=None,ax=(80,88,100))}
def shot(out,theme='dark',v=5,axis=True,title='XAUUSD, M15',data='xau.csv',q=1.0,**k):
    k.setdefault('dpi',int(96*q)); z=lambda s:int(round(s*q))
    r=subprocess.run(['./vp%d'%v,'data='+data,'img=/tmp/vp.raw','chart=/tmp/vp.csv']+['%s=%s'%i for i in k.items()],capture_output=True,text=True)
    if r.returncode: raise SystemExit(r.stderr[:3000])
    R=json.loads(r.stdout); V=R['view']; W,H=V['w'],V['h']; t=TH[theme]
    bars=[tuple(map(float,l.split(','))) for l in open('/tmp/vp.csv')]
    y=lambda p:(V['max']-p)/(V['max']-V['min'])*(H-1); bw=1<<V['scale']
    im=Image.new('RGB',(W,H),t['bg']); d=ImageDraw.Draw(im)
    span=V['max']-V['min']; st=10**np.floor(np.log10(span/6)); st=[x for x in (st,2*st,5*st,10*st) if span/x<=9][0]
    lines=[p for p in np.arange(np.ceil(V['min']/st)*st,V['max'],st)]
    for p in lines: d.line([(0,y(p)),(W,y(p))],fill=t['grid'])
    n=len(bars); vis=[(V['first']-s,bars[n-1-s]) for s in range(V['first'],max(-1,V['first']-V['wbars']),-1) if 0<=s<n]
    dates=[]; last=None
    for i,b in vis:
        day=dt.datetime.fromtimestamp(b[0]+7200,dt.timezone.utc)
        if last is not None and day.date()!=last: x=i*bw+bw//2; d.line([(x,0),(x,H)],fill=t['grid']); dates.append((x,day.strftime('%-d %b')))
        last=day.date()
    a=np.fromfile('/tmp/vp.raw',dtype=np.uint32).reshape(H,W) if k.get('noimg') is None else np.zeros((H,W),np.uint32)
    al=((a>>24)&255).astype(float)[...,None]/255; rgb=np.stack([(a>>16)&255,(a>>8)&255,a&255],-1).astype(float)
    im=Image.fromarray(np.round(np.asarray(im)*(1-al)+rgb*al).astype(np.uint8)); d=ImageDraw.Draw(im)
    for i,b in vis:
        x=i*bw+bw//2; c=t['up'] if b[4]>=b[1] else t['dn']; o,cl=sorted((y(b[1]),y(b[4]))); d.line([(x,y(b[2])),(x,y(b[3]))],fill=c,width=2 if q>1.3 else 1)
        if bw>=4: d.rectangle([x-bw//2+1,o,x+bw//2-1,max(cl,o+1)],fill=c)
    col=lambda c:(c&255,(c>>8)&255,(c>>16)&255)
    for nme,o in R['obj'].items():
        if o['type']==2: d.rectangle([o['x'],o['y'],o['x']+o['w']-1,o['y']+o['h']-1],fill=col(o['bg'])); d.text((o['x']+o['w']/2,o['y']+o['h']/2),o['text'],font=font(z(10.7)),fill=(255,255,255),anchor='mm')
        if o['type']==3 and o['text']: d.text((o['x'],H-o['y']),o['text'],font=font(z(12)),fill=(130,142,160),anchor='ld')
        if o['type']==0:
            s=[i for i,b in vis if b[0]+7200==o['time']]
            if s:
                x=s[0]*bw+bw//2
                for yy in range(0,H,8): d.line([(x,yy),(x,yy+4)],fill=(150,160,178),width=2 if q>1.3 else 1)
    if axis:
        big=Image.new('RGB',(W+z(58),H+z(24)),t['bg']); big.paste(im,(0,0)); d=ImageDraw.Draw(big); d.line([(W,0),(W,H)],fill=t['ax']); d.line([(0,H),(W,H)],fill=t['ax'])
        for p in lines: d.text((W+z(6),y(p)),('%.0f' if st>=1 else '%.2f')%p,font=font(z(12)),fill=t['ax'],anchor='lm')
        for x,s in dates: d.text((x,H+z(5)),s,font=font(z(12)),fill=t['ax'],anchor='ma')
        d.text((z(8),z(8)),title,font=font(z(13),True),fill=t['ax']); im=big
    im.save(out); return R
if __name__=='__main__':
    a=dict(x.split('=',1) for x in sys.argv[2:]); qq=float(a.pop('q',1)); th=a.pop('theme','dark'); v=int(a.pop('v',5)); ti=a.pop('title','XAUUSD, M15'); R=shot(sys.argv[1],th,v,title=ti,q=qq,**a); print([ (p['tf'],round(p['poc'],2)) for p in R['vp']],R['note'])
