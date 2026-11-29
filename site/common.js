/* ---------- shared helpers ---------- */
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=(v,d=0)=>Number(v).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const usd=(v,d=0)=>(v<0?'−':'')+'$'+nf(Math.abs(v),d);
const sgn=(v,d=1,suf='')=>{if(Math.abs(v)<.5*10**-d)v=0;return(v>0?'+':v<0?'−':'')+nf(Math.abs(v),d)+suf};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
function fig(el,draw){const go=()=>{const W=el.clientWidth,H=el.clientHeight;if(W&&H)draw(W,H)};const ro=new ResizeObserver(go);ro.observe(el);return go}
function onVisible(el,cb,th=.25){if(!el)return;const io=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){cb();io.disconnect()}},{threshold:th});io.observe(el)}
function countUp(el,to,o={}){const{dec=0,dur=1200,pre='',suf=''}=o;if(reduce){el.textContent=pre+nf(to,dec)+suf;return}
  const t0=performance.now();const tick=t=>{const k=Math.min(1,(t-t0)/dur),e=1-(1-k)**3;el.textContent=pre+nf(to*e,dec)+suf;if(k<1)requestAnimationFrame(tick)};requestAnimationFrame(tick)}
function rng(seed){let s=seed%2147483647;if(s<=0)s+=2147483646;return()=>(s=s*16807%2147483647,(s-1)/2147483646)}
function smooth(p){if(p.length<2)return'';let d=`M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`;for(let i=0;i<p.length-1;i++){const a=p[i-1]||p[i],b=p[i],c=p[i+1],e=p[i+2]||c;
  d+=`C${(b[0]+(c[0]-a[0])/6).toFixed(1)},${(b[1]+(c[1]-a[1])/6).toFixed(1)} ${(c[0]-(e[0]-b[0])/6).toFixed(1)},${(c[1]-(e[1]-b[1])/6).toFixed(1)} ${c[0].toFixed(1)},${c[1].toFixed(1)}`}return d}
const line=p=>p.map((q,i)=>(i?'L':'M')+q[0].toFixed(1)+','+q[1].toFixed(1)).join('');
async function copyText(btn,text){const old=btn.textContent;try{await navigator.clipboard.writeText(text);btn.textContent='✓ Zkopírováno'}catch(e){btn.textContent='Označ text a zkopíruj ručně'}setTimeout(()=>btn.textContent=old,1800)}

/* ---------- the pixel robot (original design) ---------- */
const ROBOT_MAP=[
'.......BB.......','.......BB.......','.......SS.......','...HHHHHHHHHH...','..HHHHHHHHHHHh..',
'.KHVVVVVVVVVVhK.','.KHVVVVVVVVVVhK.','.KHVVVVVVVVVVhK.','..HVVVVVVVVVVh..','..HHHHHHHHHHHh..',
'..HHHMmMmMmHHh..','...HHHHHHHHhh...','......NNNN......','...TTTTTTTTTt...','..TTTTTTTTTTTt..',
'..TTCCCCTTGTTt..','..TTCCCCTTrTTt..','..TTTTTTTTTTTt..','...TTTTTTTTTt...','....LL....LL....','...FFF....FFF...'];
const ROBOT_COL={B:'#ff4d6d',S:'#9aa3ad',H:'#f5a524',h:'#c97f12',K:'#9aa3ad',V:'#17191d',M:'#3a2608',m:'#8a5d16',N:'#9aa3ad',
  T:'#f5a524',t:'#c97f12',C:'#57f0ff',G:'#3ddc84',r:'#ff4d6d',L:'#9aa3ad',F:'#5d636b',A:'#c97f12'};
function robotSVG(cls=''){
  const px=(x,y,c)=>`<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${c}"/>`;
  let body='',bulb='';
  ROBOT_MAP.forEach((row,y)=>[...row].forEach((ch,x)=>{if(ch==='.')return;if(ch==='B')bulb+=px(x,y,ROBOT_COL.B);else body+=px(x,y,ROBOT_COL[ch])}));
  const arm=pts=>pts.map(([x,y],i)=>px(x,y,i===pts.length-1?'#5d636b':ROBOT_COL.A)).join('');
  const eyesO=[[4,6],[5,6],[4,7],[5,7],[10,6],[11,6],[10,7],[11,7]].map(([x,y])=>px(x,y,'#57f0ff')).join('')+px(4,6,'#c9fbff')+px(10,6,'#c9fbff');
  const eyesC=[[4,7],[5,7],[10,7],[11,7]].map(([x,y])=>px(x,y,'#57f0ff')).join('');
  return `<svg class="robot ${cls}" viewBox="-0.5 -0.5 17 22" shape-rendering="crispEdges" role="img" aria-label="Pixelový robot"><g class="bob"><g class="bulb">${bulb}</g>${body}`+
    `<g class="arm-l">${arm([[1,14],[0,15],[0,16],[0,17]])}</g><g class="arm-r">${arm([[14,14],[15,15],[15,16],[15,17]])}</g>`+
    `<g class="arm-w" style="display:none">${arm([[14,14],[15,13],[15,12],[15,11]])}</g>`+
    `<g class="eyes"><g class="eo">${eyesO}</g><g class="ec" style="display:none">${eyesC}</g></g></g></svg>`}
function wakeRobots(){
  const bots=$$('svg.robot');
  bots.forEach(svg=>{
    const eo=$('.eo',svg),ec=$('.ec',svg),aw=$('.arm-w',svg),ar=$('.arm-r',svg);
    const blink=()=>{eo.style.display='none';ec.style.display='';setTimeout(()=>{eo.style.display='';ec.style.display='none'},140);setTimeout(blink,2600+Math.random()*3200)};
    if(!reduce)setTimeout(blink,1200+Math.random()*2000);
    svg.wave=()=>{if(svg.waving)return;svg.waving=1;let n=0;const f=()=>{const up=n%2===0;aw.style.display=up?'':'none';ar.style.display=up?'none':'';if(++n<6)setTimeout(f,220);else svg.waving=0};f()};
    svg.addEventListener('click',()=>svg.wave());
  });
  window.addEventListener('pointermove',e=>{for(const svg of bots){const r=svg.getBoundingClientRect();if(!r.width)continue;
    const dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height*.33),d=Math.hypot(dx,dy)||1;
    const mx=d<r.width*.4?0:Math.round(dx/d*1.4),my=d<r.width*.4?0:Math.round(dy/d*1.2);
    $('.eyes',svg).setAttribute('transform',`translate(${clamp(mx,-1,1)} ${clamp(my,-1,1)})`)}},{passive:true});
}

/* ---------- terminal welcome box + agent run ---------- */
function welcomeBox(o){
  const act=o.activity.map(([t,s])=>`<div class="row"><span>${t}</span><span>${s}</span></div>`).join('');
  const nws=o.news.map(s=>`<div>${s}</div>`).join('');
  return `<div class="welcome"><span class="lbl">finance projekty</span>
    <div class="l"><b>${o.hello}</b>${robotSVG(o.cls||'')}<small>${o.meta}<br>${o.path}</small></div>
    <div class="r"><h4>Nedávná aktivita</h4><div>${act}<div class="dim">… /resume pro víc</div></div>
    <h4>${o.newsTitle||'Co je nového'}</h4><div>${nws}</div></div></div>`}
function agentRun(el,cfg){
  el.innerHTML=welcomeBox(cfg.box)+`<div class="tline"><span class="p">&gt;</span> <span class="typed"></span><span class="cursor"></span></div><div class="steps"></div>`;
  const typed=$('.typed',el),steps=$('.steps',el),cur=$('.cursor',el);
  let run=0;
  const play=()=>{const id=++run;typed.textContent='';steps.innerHTML='';cur.style.display='';
    let i=0;const txt=cfg.prompt;
    const type=()=>{if(id!==run)return;i=Math.min(txt.length,i+(reduce?txt.length:3));typed.textContent=txt.slice(0,i);if(i<txt.length)setTimeout(type,14);else{cur.style.display='none';setTimeout(()=>next(0),400)}};
    const next=k=>{if(id!==run||k>=cfg.steps.length){cfg.onDone&&id===run&&cfg.onDone();return}
      const s=cfg.steps[k];const d=document.createElement('div');d.className='step';
      d.innerHTML=`<div>${s.t}${s.bar?`<div class="pbar"><span class="tr"><i></i></span><em>${s.bar[0]}</em><span style="color:#8e8e92">${s.bar[1]}</span></div>`:''}${s.sub?`<span class="sub">└ ${s.sub}</span>`:''}</div>`;
      steps.appendChild(d);requestAnimationFrame(()=>{d.classList.add('on');const b=$('.tr i',d);if(b)setTimeout(()=>b.style.width='100%',60)});
      setTimeout(()=>{d.classList.add('done');next(k+1)},reduce?0:(s.bar?1200:700))};
    type()};
  onVisible(el,play,.35);
  return play;
}
function setupReveal(){const io=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}},{threshold:.12});$$('.reveal').forEach(n=>io.observe(n))}

/* label stacked table cells for narrow screens */
new MutationObserver(()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''}}).observe(document.body,{childList:true,subtree:true});

/* ---------- portfolio-risk-engine additions: Czech number formats, tooltips, line/bar charts ---------- */
const CZ=(v,d=0)=>Number(v).toLocaleString('cs-CZ',{minimumFractionDigits:d,maximumFractionDigits:d});
const minus=(v,s)=>(v<0?'−':'')+s;
const kc=(v,d=0)=>minus(v,CZ(Math.abs(v),d))+' Kč';
const pct=(v,d=1)=>minus(v,CZ(Math.abs(v),d))+' %';
const czDate=s=>{const[y,m,d]=s.split('-');return `${+d}. ${+m}. ${y}`};
function countCZ(el,to,suf='',dec=0){const f=x=>minus(x,CZ(Math.abs(x),dec))+suf;if(reduce){el.textContent=f(to);return}
  const t0=performance.now(),tick=t=>{const k=Math.min(1,(t-t0)/1200);el.textContent=f(to*(1-(1-k)**3));if(k<1)requestAnimationFrame(tick)};requestAnimationFrame(tick)}
function tipEl(){let t=$('#tip');if(!t){t=document.createElement('div');t.id='tip';t.className='tip';t.setAttribute('role','status');document.body.appendChild(t)}return t}
function showTip(html,e){const t=tipEl();t.innerHTML=html;t.style.display='block';
  const x=Math.min(e.clientX+14,innerWidth-t.offsetWidth-8),y=e.clientY+16+t.offsetHeight>innerHeight?e.clientY-t.offsetHeight-12:e.clientY+16;t.style.left=x+'px';t.style.top=y+'px'}
function hideTip(){tipEl().style.display='none'}
function niceTicks(lo,hi,n=4){const span=hi-lo||1,step0=span/n,p=10**Math.floor(Math.log10(step0)),step=[1,2,2.5,5,10].map(k=>k*p).find(s=>s>=step0);
  const out=[];for(let v=Math.ceil(lo/step)*step;v<=hi+1e-9;v+=step)out.push(+v.toFixed(10));return out}
/* plot(el,{n, series:[{v,c,w,area,dash}], bars:[{v,c}], yfmt, xlab:i=>label|'' , xticks:[i...], dots:[{i,v,c}], hover:i=>html, lo, hi})
   one y-axis only; bars are drawn per index from zero */
function plot(el,o){
  return fig(el,(W,H)=>{
    const L=o.left??58,R=12,T=10,B=24,n=o.n;
    const vals=[...(o.series||[]).flatMap(s=>s.v),...(o.bars||[]).flatMap(b=>b.v),...(o.zero?[0]:[])].filter(v=>v!=null);
    let lo=o.lo??Math.min(...vals),hi=o.hi??Math.max(...vals);const pad=(hi-lo)*.06;lo-=o.lo!=null?0:pad;hi+=o.hi!=null?0:pad;
    const X=i=>L+(n<2?0:(W-L-R)*i/(n-1)),Y=v=>T+(H-T-B)*(1-(v-lo)/(hi-lo||1));
    const bw=o.bars?Math.max(2,(W-L-R)/n*.36):0;
    let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label||'')}">`;
    for(const t of niceTicks(lo,hi,o.yt||4))s+=`<line class="${t===0?'zero':'grid'}" x1="${L}" x2="${W-R}" y1="${Y(t)}" y2="${Y(t)}"/><text x="${L-8}" y="${Y(t)+4}" text-anchor="end">${o.yfmt(t)}</text>`;
    for(const i of o.xticks||[])s+=`<text x="${X(i)}" y="${H-6}" text-anchor="middle">${o.xlab(i)}</text>`;
    (o.bars||[]).forEach((b,k)=>b.v.forEach((v,i)=>{if(v==null)return;const x=X(i)+(k-(o.bars.length-1)/2)*(bw+2)-bw/2,y0=Y(0),y=Y(v),h=Math.abs(y-y0),r=Math.min(4,h,bw/2);
      s+=v>=0?`<path d="M${x},${y0}V${y+r}Q${x},${y} ${x+r},${y}H${x+bw-r}Q${x+bw},${y} ${x+bw},${y+r}V${y0}Z" fill="${b.c}"/>`
              :`<path d="M${x},${y0}V${y-r}Q${x},${y} ${x+r},${y}H${x+bw-r}Q${x+bw},${y} ${x+bw},${y-r}V${y0}Z" fill="${b.c}"/>`}));
    for(const sr of o.series||[]){const p=sr.v.map((v,i)=>v==null?null:[X(i),Y(v)]).filter(Boolean);
      if(sr.area!=null)s+=`<path d="${line(p)}L${p.at(-1)[0]},${Y(sr.area)}L${p[0][0]},${Y(sr.area)}Z" fill="${sr.c}" opacity=".18"/>`;
      s+=`<path d="${line(p)}" fill="none" stroke="${sr.c}" stroke-width="${sr.w||2}" stroke-linejoin="round"${sr.dash?' stroke-dasharray="5 4"':''}/>`;
      if(sr.dot)s+=`<circle cx="${p.at(-1)[0]}" cy="${p.at(-1)[1]}" r="4" fill="${sr.c}" stroke="#121317" stroke-width="2"/>`}
    for(const d of o.dots||[])s+=`<circle cx="${X(d.i)}" cy="${Y(d.v)}" r="${d.r||4}" fill="${d.c}" stroke="#121317" stroke-width="2"/>`;
    s+=`<line class="xh" y1="${T}" y2="${H-B}" x1="-9" x2="-9"/><rect x="${L}" y="${T}" width="${W-L-R}" height="${H-T-B}" fill="transparent"/></svg>`;
    el.innerHTML=s;
    if(!o.hover)return;
    const svg=el.firstChild,xh=svg.querySelector('.xh');
    const at=e=>{const r=svg.getBoundingClientRect();return clamp(Math.round((e.clientX-r.left-L)/((W-L-R)/(n-1||1))),0,n-1)};
    svg.onpointermove=e=>{const i=at(e);xh.setAttribute('x1',X(i));xh.setAttribute('x2',X(i));showTip(o.hover(i),e)};
    svg.onpointerleave=()=>{xh.setAttribute('x1',-9);xh.setAttribute('x2',-9);hideTip()};
  });
}
