window.L4=[];window.S4='idle';window.IM4=window.IM4||{};window.BK4=window.BK4||{};
window.nn=async()=>{window.__N=(await(await fetch('/wp-admin/admin-ajax.php?action=rest-nonce',{credentials:'same-origin'})).text()).trim()};
const RR='https://raw.githubusercontent.com/kauserAlam/charthabit-day-trader/';const sl=ms=>new Promise(r=>setTimeout(r,ms));
window.getp=async id=>{const r=await fetch('/wp-json/wp/v2/posts/'+id+'?context=edit&_fields=id,status,title,content',{credentials:'same-origin',headers:{'X-WP-Nonce':__N}});return {s:r.status,j:await r.json()}};
window.upl=async(sha,n,alt)=>{const b=await(await fetch(RR+sha+'/wordpress/final/a/img/'+n+'.webp')).arrayBuffer();const d=new DataView(b);const r=await fetch('/wp-json/wp/v2/media?alt_text='+encodeURIComponent(alt)+'&title='+encodeURIComponent(alt.slice(0,90)),{method:'POST',credentials:'same-origin',headers:{'X-WP-Nonce':__N,'Content-Disposition':'attachment; filename="'+n+'.webp"','Content-Type':'image/webp'},body:new Blob([b],{type:'image/webp'})});const j=await r.json();return {s:r.status,id:j.id,url:j.source_url,alt,h:(j.media_details||{}).height||675}};
// dry=1: only build and report. ids optional
window.go4=async(sha,nr,dry,ids)=>{if(S4==='run')return;S4='run';await nn();const J=await(await fetch(RR+sha+'/wordpress/final/a/'+nr+'.json')).json();
 const P=Object.keys(J.posts).filter(i=>!ids||ids.includes(+i));
 for(const id of P){try{const g=await getp(id);if(g.s!==200||g.j.status!=='publish'){S4='STOP get '+id+' '+g.s;return}
  const c0=g.j.content.raw;const need=[...JSON.stringify(J.posts[id].secs).matchAll(/\{\{IMG:([\w-]+)/g)].map(m=>m[1]);const im={};
  for(const n of need){if(dry)im[n]={url:'https://charthabit.com/x.webp',id:1,alt:J.img[n]};else{if(!IM4[n]){IM4[n]=await upl(sha,n,J.img[n]);if(IM4[n].s!==201){S4='STOP img '+n+' '+IM4[n].s;delete IM4[n];return}await sl(5000)}im[n]=IM4[n]}}
  const r=build(c0,J.posts[id],im);if(r.err.length){L4.push([+id,'ERR',r.err]);if(!dry){S4='STOP err '+id;return}continue}
  if(dry){L4.push([+id,'ok',r.w.join('>')]);continue}
  BK4[id]=c0;const body={content:r.c};if(J.posts[id].title)body.title=J.posts[id].title;const t=Date.now();const x=await fetch('/wp-json/wp/v2/posts/'+id,{method:'POST',credentials:'same-origin',headers:{'X-WP-Nonce':__N,'Content-Type':'application/json'},body:JSON.stringify(body)});const j=await x.json();const ms=Date.now()-t;
  L4.push([+id,x.status,x.status===200&&j.content.raw===r.c,ms,j.status]);if(x.status!==200||ms>15000){S4='STOP save '+id+' '+x.status+' '+ms;return}await sl(6500)}catch(e){S4='STOP ex '+id+' '+e.message;return}}
 S4='done '+nr};'ok'
