(function(g){
const Qm={'“':1,'”':1,'"':1,'’':2,'‘':2,"'":2};
function rx(s){let o='';for(const ch of s.trim()){if(Qm[ch]===1)o+='(?:“|”|"|&#8220;|&#8221;|&quot;)';else if(Qm[ch]===2)o+="(?:’|‘|'|&#8217;|&#8216;|&#039;)";else if(/\s/.test(ch))o+='(?:\\s|&nbsp;)+';else if(ch==='&')o+='&(?:amp;|#038;)?';else o+=ch.replace(/[.*+?^${}()|[\]\\\/]/g,'\\$&')}return o}
const strip=h=>h.replace(/<[^>]+>/g,'').replace(/&amp;|&#038;/g,'&').replace(/&#821[67];|[’‘]|&#039;/g,"'").replace(/&#822[01];|[“”]|&quot;/g,'"').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
const cnt=(c,r)=>(c.match(r)||[]).length;
g.words=c=>strip(c.replace(/<!--[\s\S]*?-->/g,' ').replace(/<(pre|script|style)[\s\S]*?<\/\1>/g,' ').replace(/<\/(p|li|h\d|td|th|figcaption|div)>/g,' ')).split(' ').length;
g.build=function(c,sp,imgs){const err=[];const c0=c;
 for(const [f,r] of sp.ed||[]){const m=c.match(new RegExp(rx(f),'g'))||[];if(m.length!==1)err.push('ed '+m.length+': '+f.slice(0,60));else c=c.replace(new RegExp(rx(f)),()=>r)}
 for(const [f,r] of sp.p||[]){const re=/(?:<!-- wp:paragraph[^>]*-->\s*)?<p(?: [^>]*)?>[\s\S]*?<\/p>(?:\s*<!-- \/wp:paragraph -->)?/g;const k=strip(f);const m=(c.match(re)||[]).filter(x=>strip(x).startsWith(k));if(!m.length&&/^This guide explains/.test(f)){const z=(c.match(re)||[]).filter(x=>strip(x).includes('This guide explains'));if(z.length!==1)err.push('guide '+z.length);else{const a=z[0];const i=a.indexOf('This guide explains');let q=a.slice(0,i).replace(/\s+$/,'')+a.match(/<\/p>[\s\S]*$/)[0];c=c.replace(a,()=>q+'\n'+r)}continue}
  if(m.length!==1)err.push('p '+m.length+': '+f.slice(0,60));else c=c.replace(m[0],()=>r)}
 for(const [f,r] of sp.h3||[]){const re=/<h3[^>]*>[\s\S]*?<\/h3>/g;const m=(c.match(re)||[]).filter(x=>strip(x)===strip(f));if(!m.length)err.push('h3 0: '+f);else{const l=m[m.length-1],i=c.lastIndexOf(l);c=c.slice(0,i)+l.replace(/>[\s\S]*<\/h3>/,()=>'>'+r+'</h3>')+c.slice(i+l.length)}}
 const H=/(?:<!-- wp:heading[^>]*-->\s*)?<h2[^>]*>[\s\S]*?<\/h2>(?:\s*<!-- \/wp:heading -->)?/g;const at=[];let m;while(m=H.exec(c))at.push([m.index,m[0].length,strip(m[0])]);
 let tail='';const intro=c.slice(0,at.length?at[0][0]:c.length);
 const S=at.map((a,i)=>({h:a[2],b:c.slice(a[0]+a[1],i+1<at.length?at[i+1][0]:c.length),u:0}));
 // the closing risk note stays last
 if(S.length){const L=S[S.length-1];const q=L.b.match(/(?:<hr[^>]*>\s*)?<p[^>]*>\s*(?:<em>|<strong>|<small>)?\s*This article is[\s\S]*$/);if(q){tail=q[0];L.b=L.b.slice(0,q.index)}}
 let out=intro.replace(/\s*$/,'\n');
 for(const x of sp.secs){if(x.html){out+=x.html.trim()+'\n';continue}const [k,nh,lv]=x;const s=S.filter(z=>!z.u&&z.h.startsWith(strip(k)));if(!s.length){err.push('sec none: '+k);continue}const z=s[0];z.u=1;let b=z.b;const l=lv||2;if(l===3)b=b.replace(/<(\/?)h3/g,'<$1h4');out+='<h'+l+'>'+(nh||z.h.replace(/&/g,'&amp;'))+'</h'+l+'>'+b.replace(/\s*$/,'\n')}
 for(const z of S)if(!z.u)err.push('sec left: '+z.h);out+=tail;
 out=out.replace(/\{\{IMG:([\w-]+)\|([^}]*)\}\}/g,(a,n,cap)=>{const im=(imgs||{})[n];if(!im){err.push('img '+n);return ''}return '<figure class="wp-block-image size-full"><img src="'+im.url+'" alt="'+im.alt.replace(/"/g,'&quot;')+'" class="wp-image-'+im.id+'" width="1200" height="'+(im.h||675)+'" /><figcaption>'+cap+'</figcaption></figure>'});
 const st=[['img',/<img/g],['table',/<table/g],['pre',/<pre/g],['a',/<a /g],['li',/<li/g]].map(([n,r])=>[n,cnt(c0,r),cnt(out,r)]);for(const [n,a,b] of st)if(b<a)err.push('lost '+n+' '+a+'>'+b);
 const w=[words(c0),words(out)];if(w[1]<w[0])err.push('shorter '+w);return {c:out,err,st,w}};
})(typeof window==='undefined'?globalThis:window);
