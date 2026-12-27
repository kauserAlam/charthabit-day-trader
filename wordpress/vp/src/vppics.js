/* Pictures of the volume profile articles, in the look of the site's other diagrams (900 px wide drawing, saved at 1.5x) */
window.VX=(()=>{
const K='#0F172A',G='#475569',B='#2563EB',O='#C2570C',T='#0F766E',P='#7C3AED',R='#DC2626',N='#16A34A',UP='#2F80ED',DN='#F2994A',PC='#E11D48';
const F=(x,w,z)=>{x.font=`${w} ${z}px CVF`},tx=(x,t,a,b,c,w,z,al)=>{x.fillStyle=c;F(x,w,z);x.textAlign=al||'left';x.fillText(t,a,b);x.textAlign='left'};
const halo=(x,t,a,b,c,w,z,al)=>{F(x,w,z);x.textAlign=al||'left';x.lineJoin='round';x.strokeStyle='#fff';x.lineWidth=8;x.strokeText(t,a,b);x.textAlign='left';tx(x,t,a,b,c,w,z,al)};
const ln=(x,p,c,w,d)=>{x.save();x.strokeStyle=c;x.lineWidth=w;x.lineJoin='round';x.lineCap=d?'butt':'round';if(d)x.setLineDash(d);x.beginPath();p.forEach((q,i)=>i?x.lineTo(...q):x.moveTo(...q));x.stroke();x.restore()};
const box=(x,a,b,w,h,q)=>{x.beginPath();x.roundRect(a,b,w,h,q)},card=(x,a,b,w,h)=>{x.fillStyle='#fff';box(x,a,b,w,h,18);x.fill();x.strokeStyle='#D5DEE9';x.lineWidth=2;x.stroke()};
async function base(o,font,go){if(!window.__cvf){const f=new FontFace('CVF',`url(${font})`,{weight:'100 900'});await f.load();document.fonts.add(f);window.__cvf=1}
 const Z=1.5,c=document.createElement('canvas'),x=c.getContext('2d');c.width=900*Z;c.height=Math.round(o.h*Z);x.scale(Z,Z);x.fillStyle=o.bg||'#F6F9FD';x.fillRect(0,0,900,o.h);let z=38;F(x,800,z);while(x.measureText(o.t).width>812){z--;F(x,800,z)}x.fillStyle=K;x.fillText(o.t,44,66);x.fillStyle=o.c||B;x.fillRect(44,84,92,6);go(x);
 if(o.n){F(x,500,22);const w=x.measureText(o.n).width;tx(x,o.n,44,o.h-26,G,500,w>812?Math.floor(22*812/w):22)}
 return {blob:await new Promise(k=>c.toBlob(k,'image/webp',.88)),w:c.width,h:c.height,z}}
const candles=(x,b,X,Y,w,a)=>{x.save();x.globalAlpha=a||1;b.forEach((q,i)=>{const[,o,h,l,c]=q,k=c>=o?N:R;ln(x,[[X(i),Y(h)],[X(i),Y(l)]],k,1.6);x.fillStyle=k;x.fillRect(X(i)-w/2,Math.min(Y(o),Y(c)),w,Math.max(2,Math.abs(Y(o)-Y(c))))});x.restore()};
/* rows of one profile from x0 to the right (d=1) or to the left (d=-1), the longest is L pixels */
const prof=(x,p,x0,d,L,Y)=>{const t=p.up.map((u,i)=>u+p.dn[i]),M=Math.max(...t);t.forEach((v,r)=>{const lo=p.lo+r*p.st,inn=lo+p.st/2<=p.vah&&lo+p.st/2>=p.val,y=Y(lo+p.st),h=Math.max(1,Y(lo)-y-1.2),a=p.up[r]/M*L,b=v/M*L;x.globalAlpha=inn?.78:.32;x.fillStyle=UP;x.fillRect(d>0?x0:x0-a,y,a,h);x.fillStyle=DN;x.fillRect(d>0?x0+a:x0-b,y,b-a,h)});x.globalAlpha=1};
const grid=(x,ps,Y,a,b,f)=>ps.forEach(p=>{ln(x,[[a,Y(p)],[b,Y(p)]],'#EAEFF5',1.5);tx(x,f(p),b+10,Y(p)+7,G,600,19)});
const fm=(v,d=0)=>v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
/* 1: one profile with its names */
const read=(d,f)=>base({t:'How to read a volume profile',h:712,n:d.n},f,x=>{card(x,44,112,812,540);const lo=3563,hi=3667,Y=p=>640-(p-lo)/(hi-lo)*512,n=d.b.length,X=i=>268+i*(236/n),R0=768;
 grid(x,[3580,3600,3620,3640,3660],Y,60,R0,p=>fm(p));candles(x,d.b,X,Y,2.6,.9);const p=d.p;prof(x,p,R0,-1,252,Y);
 ln(x,[[60,Y(p.poc)],[R0,Y(p.poc)]],PC,3.2);[p.vah,p.val].forEach(v=>ln(x,[[60,Y(v)],[R0,Y(v)]],'#64748B',2.4,[9,7]));
 halo(x,'POC '+fm(p.poc),66,Y(p.poc)-9,PC,800,23);halo(x,'VAH '+fm(p.vah),66,Y(p.vah)-9,'#334155',800,23);halo(x,'VAL '+fm(p.val),66,Y(p.val)+27,'#334155',800,23);
 halo(x,'little traded here',66,Y(3629.4)+7,O,700,21);ln(x,[[232,Y(3629.4)],[722,Y(3629.4)]],O,2.2,[3,5]);x.fillStyle=O;x.beginPath();x.moveTo(720,Y(3629.4)-7);x.lineTo(734,Y(3629.4));x.lineTo(720,Y(3629.4)+7);x.fill();
 tx(x,'value area: the',66,Y(3594.5)+6,'#334155',600,21);tx(x,'rows that hold 70%',66,Y(3594.5)+32,'#334155',600,21);tx(x,'of the volume',66,Y(3594.5)+58,'#334155',600,21);
 x.fillStyle=UP;x.fillRect(66,130,20,16);tx(x,'volume of rising minutes',94,145,K,600,20);x.fillStyle=DN;x.fillRect(66,156,20,16);tx(x,'volume of falling minutes',94,171,K,600,20)});
/* 2: one profile per day */
const day=(d,f)=>base({t:'Gold: one volume profile per day',h:690,n:d.n,c:P,bg:'#F8F6FF'},f,x=>{card(x,44,112,812,516);const v=d.b.flatMap(q=>[q[2],q[3]]),lo=Math.min(...v)-6,hi=Math.max(...v)+12,Y=p=>588-(p-lo)/(hi-lo)*462,n=d.b.length,x0=60,x1=772,X=i=>x0+4+i*((x1-x0-8)/(n+3));
 grid(x,[3560,3600,3640,3680].filter(p=>p>lo&&p<hi),Y,x0,x1,p=>fm(p));const at=t=>{const i=d.b.findIndex(q=>q[0]>=t);return i<0?n:i};
 d.d.forEach((q,k)=>{const a=at(q.a),e=at(q.e);prof(x,q.p,X(a)-3,1,(X(e)-X(a))*.74,Y)});candles(x,d.b,X,Y,2.6,.8);
 d.d.forEach((q,k)=>{const a=at(q.a),e=at(q.e),p=q.p;if(k)ln(x,[[X(a)-3,126],[X(a)-3,590]],'#D5DEE9',1.5,[4,5]);let to=n+2;for(let i=e;i<n;i++)if(d.b[i][3]<=p.poc&&d.b[i][2]>=p.poc){to=i;break}
  ln(x,[[X(a)-3,Y(p.poc)],[X(to),Y(p.poc)]],PC,3);const s=new Date((q.a+7200)*1e3).getUTCDate();tx(x,s+' Dec',(X(a)+X(e)-6)/2,614,G,700,20,'center');
  if(k===2){[p.vah,p.val].forEach(v=>ln(x,[[X(a)-3,Y(v)],[X(n+2),Y(v)]],'#64748B',2,[8,7]))}});
 const L=(t,a,b,c,al)=>halo(x,t,a,b,c,800,21,al);const p2=d.d[2].p;L('POC of 23 Dec,',X(n+2),Y(p2.poc)+25,PC,'right');L('not touched yet',X(n+2),Y(p2.poc)+49,PC,'right');L('value area of 23 Dec',X(n+2),Y(p2.val)+25,'#334155','right')});
/* 3: point of control against a mirrored level */
const mag=(d,f)=>base({t:d.t,h:642,n:d.n,c:PC,bg:'#FFF7F8'},f,x=>{x.fillStyle=PC;box(x,44,112,22,22,5);x.fill();tx(x,'yesterday’s POC was touched',76,131,K,700,23);x.fillStyle='#94A3B8';box(x,430,112,22,22,5);x.fill();tx(x,'a level as far away on the other side',462,131,K,700,23);
 d.r.forEach(([m,a,b],i)=>{const y=158+i*74,w=536;tx(x,m,44,y+38,K,i===d.r.length-1?800:700,m.length>14?22:26);[[a,PC,0],[b,'#94A3B8',1]].forEach(([v,c,k])=>{const yy=y+k*31;x.fillStyle='#EDF1F6';box(x,262,yy,w,26,13);x.fill();x.fillStyle=c;box(x,262,yy,w*v/100,26,13);x.fill();tx(x,v+'%',812,yy+21,k?G:PC,800,23)})})});
/* 4: the 80 percent rule */
const r80=(d,f)=>base({t:d.t,h:594,n:d.n,c:O,bg:'#FFF9F2'},f,x=>{const X0=286,W=460,Y0=150;const x8=X0+W*.8;d.r.forEach(([m,h,n],i)=>{const y=Y0+i*62,v=h/n*100;tx(x,m,44,y+27,K,i>4?800:700,m.length>15?21:25);x.fillStyle='#F1E7DB';box(x,X0,y,W,38,10);x.fill();x.fillStyle=i>4?O:'#E08A4A';box(x,X0,y,W*v/100,38,10);x.fill();tx(x,Math.round(v)+'%',X0+12,y+28,'#fff',800,24);tx(x,h+' of '+n,856,y+27,G,600,20,'right')});
 ln(x,[[x8,Y0-16],[x8,Y0+d.r.length*62-14]],K,3,[9,7]);tx(x,'the 80% of the rule',x8,Y0-24,K,800,22,'center')});
/* 5: the same day from one-minute and from five-minute bars */
const flip=(d,f)=>base({t:d.t,h:690,n:d.n,c:T,bg:'#F2FAF6'},f,x=>{card(x,44,112,812,516);const lo=3622,hi=3806,Y=p=>598-(p-lo)/(hi-lo)*430;grid(x,[3640,3680,3720,3760,3800],Y,60,784,p=>fm(p));
 const n=d.b.length,X=i=>70+i*(196/n);candles(x,d.b,X,Y,3,.9);tx(x,'Friday 4 December',66,148,K,800,22);
 [[d.m1,'from 1-minute bars',300],[d.m5,'from 5-minute bars',546]].forEach(([p,t,a])=>{ln(x,[[a-14,130],[a-14,604]],'#D5DEE9',2);tx(x,t,a,148,K,800,22);prof(x,p,a,1,205,Y);ln(x,[[a,Y(p.poc)],[a+222,Y(p.poc)]],PC,3.4);[p.vah,p.val].forEach(v=>ln(x,[[a,Y(v)],[a+222,Y(v)]],'#64748B',2.2,[8,7]));halo(x,'POC '+fm(p.poc),a+222,p.poc>3700?Y(p.poc)+26:Y(p.val)+27,PC,800,24,'right')})});
return {read,day,mag,r80,flip}})();
