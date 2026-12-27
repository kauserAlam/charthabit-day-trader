window.FX=(()=>{
const SK=/<!--[\s\S]*?-->|<(pre|code|script|style|textarea)\b[\s\S]*?<\/\1>|<[^>]*>/gi;
const nz=s=>s.replace(/&#8217;|&#8216;|&rsquo;|&lsquo;|[’‘]/g,"'").replace(/&#8220;|&#8221;|&ldquo;|&rdquo;|&quot;|[“”]/g,'"').replace(/&nbsp;|\u00a0/g,' ').replace(/&amp;|&#038;/g,'&');
const tok=c=>{const o=[];let i=0,m;SK.lastIndex=0;while((m=SK.exec(c))){if(m.index>i)o.push({t:1,s:c.slice(i,m.index)});o.push({t:0,s:m[0]});i=m.index+m[0].length}if(i<c.length)o.push({t:1,s:c.slice(i)});return o};
const join=a=>a.map(x=>x.s).join('');
// find normalised needle in s, return [start,end] in s
const find=(s,n)=>{const map=[];let out='';const re=/&#?\w+;|[\s\S]/g;let m;while((m=re.exec(s))){const v=nz(m[0]);for(const ch of v){out+=ch;map.push([m.index,m.index+m[0].length])}}const r=[];let k=out.indexOf(n);while(k>=0){r.push([map[k][0],map[k+n.length-1][1]]);k=out.indexOf(n,k+1)}return r};
const cap=(T,ti,off)=>{for(let j=ti;j<T.length&&j<ti+6;j++){if(!T[j].t){if(/^<\/?(p|li|td|h\d|div)/i.test(T[j].s))return;continue}const s=T[j].s,b=j===ti?off:0;for(let k=b;k<s.length;k++){if(/[A-Za-z]/.test(s[k])){T[j].s=s.slice(0,k)+s[k].toUpperCase()+s.slice(k+1);return}if(/[0-9$]/.test(s[k]))return;if(s[k]==='&'){const e=s.indexOf(';',k);if(e>0&&e-k<9){k=e;continue}}}}};
const run=(c,o,id)=>{const E=[];const block=c.includes('<!-- wp:paragraph');const faq=(c.match(/<!-- wp:rank-math\/faq-block[\s\S]*?<!-- \/wp:rank-math\/faq-block -->/g)||[]).join('');
 if(o.kta)c=c.split('Key takeaways').join(o.kta);let T=tok(c);if(o.d&&!o.nomd){T.forEach(x=>{if(x.t)x.s=x.s.replace(/(^|\n)[ \t]*(---|–{2,}|&#8212;|&mdash;)[ \t]*(?=\r?\n|$)/g,'$1—')})}
 if(o.d){let n=0,run='';const L=[];T.forEach((x,ti)=>{if(!x.t)return;for(let k=0;k<x.s.length;k++)if(x.s[k]==='—')L.push([ti,k])});
  if(L.length!==o.d.length)return {err:'dash count '+L.length+'/'+o.d.length};
  let acc='',q=0;const ok=T.every((x,ti)=>{if(!x.t)return true;let last=0;while(q<L.length&&L[q][0]===ti){acc+=x.s.slice(last,L[q][1]).replace(/&#?\w+;/g,'').replace(/[^A-Za-z0-9]/g,'');last=L[q][1]+1;const w=o.d[q][1];if(w&&!acc.endsWith(w)&&!w.endsWith(acc)){E.push('ctx '+q+' '+w+' vs '+acc.slice(-10));return false}q++}acc+=x.s.slice(last).replace(/&#?\w+;/g,'').replace(/[^A-Za-z0-9]/g,'');return true});
  if(!ok)return {err:E.join()};
  for(let z=L.length-1;z>=0;z--){const [ti,k]=L[z],r=o.d[z][0];const s=T[ti].s;let a=s.slice(0,k),b=s.slice(k+1);
   if(r==='KEEP'){T[ti].s=/^<td/i.test((T[ti-1]||{s:''}).s)?a+'n/a'+b:a+b;continue}
   a=a.replace(/[ \u00a0]+$/,'');b=b.replace(/^[ \u00a0]+/,'');
   if(!a&&!/^[ ]/.test(r)&&T[ti-1]&&/^<\/(strong|b|em|a|i)>/i.test(T[ti-1].s)&&T[ti-2]&&T[ti-2].t)T[ti-2].s=T[ti-2].s.replace(/[ ]+$/,'');
   if(/[,:;.!?]$/.test(a)&&/^[,:.;]/.test(r)){T[ti].s=a+' '+b}else T[ti].s=a+r+b;
   if(r==='. ')cap(T,ti,a.length+r.length)}
  T=tok(join(T))}
 for(const [a,b] of o.t||[]){let hit=0;const n=nz(a);
  for(const x of T){if(!x.t)continue;const f=find(x.s,n);if(f.length){hit+=f.length;if(hit===1)x.s=x.s.slice(0,f[0][0])+b+x.s.slice(f[0][1])}}
  if(hit!==1)E.push('text '+hit+' '+a.slice(0,50))}
 if(o.kt){let h=0;T.forEach((x,i)=>{if(!x.t&&/^<(h\d|p|strong)/i.test(x.s)&&T[i+1]&&T[i+1].t&&/^\s*Key takeaways\s*$/i.test(T[i+1].s)){T[i+1].s=o.kt;h++}});if(!h)E.push('kt')}
 // links
 let made=0;if(o.l){const blk=[];let cur=null,inA=0,bad=0;const B=/^<\/?(p|li|h[1-6]|td|th|tr|figcaption|blockquote|div|ul|ol|table|figure|summary|details|br)\b/i;
  T=T.flatMap(x=>x.t&&/\n/.test(x.s)?x.s.split(/(\n+)/).filter(Boolean).map(s=>({t:1,s,nl:/^\n/.test(s)})):[x]);
  T.forEach((x,i)=>{if(x.nl||(!x.t&&(B.test(x.s)||/^<!--/.test(x.s)))){cur=null;const m=x.s.match(/^<(\/?)(h[1-6]|th|summary|figcaption|blockquote)\b/i);if(m)bad=m[1]?0:1;return}
   if(!x.t){if(/^<a\b/i.test(x.s))inA=1;if(/^<\/a>/i.test(x.s))inA=0;return}
   if(bad)return;if(!cur){cur={tx:'',k:[]};blk.push(cur)}cur.tx+=nz(x.s);if(!inA)cur.k.push(i)});
  const ins=[];for(const [bs,w,u] of o.l){if(c.includes('"'+u)||c.includes('charthabit.com'+u)){continue}
   const go=(b)=>{for(const i of b.k){const s=T[i].s;const m=new RegExp('(^|[^\\w/&$-])('+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')(?![\\w/-])').exec(s);if(m){const p=m.index+m[1].length;T[i]={t:1,s:s.slice(0,p)+'\u0001'+u+'\u0002'+m[2]+'\u0003'+s.slice(p+m[2].length)};b.used=1;return 1}}return 0};
   const n=nz(bs).trim().slice(0,30);let b=blk.find(x=>x.tx.trim().startsWith(n)&&!x.used);let r=b?go(b):0;if(!r){for(const x of blk){if(!x.used&&x.tx.length>110&&go(x)){r=1;break}}}made+=r;if(!r)ins.push(w)}
  if(ins.length)E.push('nolink '+ins.join('/'))}
 let h=join(T).replace(/\u0001([^\u0002]*)\u0002/g,'<a href="https://charthabit.com$1">').replace(/\u0003/g,'</a>');
 h=h.replace(/<!-- wp:paragraph -->\s*<p>\s*<\/p>\s*<!-- \/wp:paragraph -->\s*/g,'').replace(/<p>\s*<\/p>\s*/g,'');
 const P=s=>block?'\n\n<!-- wp:paragraph -->\n<p>'+s+'</p>\n<!-- /wp:paragraph -->':'\n\n<p>'+s+'</p>';
 const H=s=>block?'\n\n<!-- wp:heading -->\n<h2 class="wp-block-heading">'+s+'</h2>\n<!-- /wp:heading -->':'\n\n<h2>'+s+'</h2>';
 const UL=a=>block?'\n\n<!-- wp:list -->\n<ul class="wp-block-list">'+a.map(s=>'<!-- wp:list-item -->\n<li>'+s+'</li>\n<!-- /wp:list-item -->').join('\n\n')+'</ul>\n<!-- /wp:list -->':'\n\n<ul>\n'+a.map(s=>'<li>'+s+'</li>').join('\n')+'\n</ul>';
 const esc=s=>s.replace(/&(?!#?\w+;)/g,'&amp;').replace(/</g,'&lt;');h=h.replace(/\s+$/,'');
 if(o.add)h+=P(o.add);
 if(o.rel)h+=H('Related reading')+UL(o.rel.map(([u,t])=>'<a href="https://charthabit.com'+u+'">'+esc(t)+'</a>'));
 if(o.src)h+=H('Sources')+UL(o.src.map(([t,u])=>'<a href="'+esc(u)+'" target="_blank" rel="noopener">'+esc(t)+'</a>'));
 if(o.risk)h+=P('<em>'+o.risk+'</em>');
 const faq2=(h.match(/<!-- wp:rank-math\/faq-block[\s\S]*?<!-- \/wp:rank-math\/faq-block -->/g)||[]).join('');
 const plain=s=>tok(s).filter(x=>x.t).map(x=>x.s).join(' ');const wc=s=>plain(s).split(/\s+/).filter(Boolean).length;
 return {h,E,made,faq:faq===faq2,em:(plain(h).match(/—/g)||[]).length,w:[wc(c.replace(/—/g,' ')),wc(h)],odd:(()=>{const g=s=>{const t=nz(tok(s).map(x=>x.t?x.s:/^<\/?(p|li|td|th|h\d|div|tr|ul)/i.test(x.s)?'\n':'').join(''));return [...t.matchAll(/[,;:.][ ]*[,;:](?=\s)|\([ ]*\)|[ ][,.;:](?=\s)|\([^()\n]*\n|[,;:] \(|\. [a-z]|[a-z)][,;:][A-Za-z]/g)].map(m=>t.slice(Math.max(0,m.index-25),m.index+25))};const o1=new Set(g(c));return g(h).filter(x=>!o1.has(x))})(),odd0:(nz(plain(h)).match(/[,;:.]\s*[,;:](?=\s)|\(\s*\)|\s[,.;:](?=\s)/g)||[]).length-(nz(plain(c)).match(/[,;:.]\s*[,;:](?=\s)|\(\s*\)|\s[,.;:](?=\s)/g)||[]).length,tags:['a','p','li','ul','table','strong','em'].every(g=>(h.match(new RegExp('<'+g+'\\b','gi'))||[]).length-(h.match(new RegExp('</'+g+'>','gi'))||[]).length===(c.match(new RegExp('<'+g+'\\b','gi'))||[]).length-(c.match(new RegExp('</'+g+'>','gi'))||[]).length)}};
return {run,tok,nz}})();
