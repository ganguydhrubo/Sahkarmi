// Keep every existing hash destination reachable after grouping the long sections.
(() => {
  const reveal = (hash, scroll) => {
    if (!hash || hash.length < 2) return;
    let target;
    try { target = document.getElementById(decodeURIComponent(hash.slice(1))); } catch { return; }
    const group = target?.closest("details.explore");
    if (!group || group.open) return;
    group.open = true;
    if (scroll) requestAnimationFrame(() => target.scrollIntoView({block:"start",behavior:"instant"}));
  };
  document.addEventListener("click", e => {
    const a = e.target.closest('a[href^="#"]');
    if (a && !e.defaultPrevented && !e.ctrlKey && !e.metaKey) reveal(a.hash, false);
  }, true);
  addEventListener("hashchange", () => reveal(location.hash, true));
  reveal(location.hash, true);
  const controls = document.querySelectorAll(".job-switch button");
  for (const button of controls) button.addEventListener("click", () => {
    for (const item of controls) {
      item.setAttribute("aria-pressed", String(item === button));
      document.getElementById(item.getAttribute("aria-controls")).hidden = item !== button;
    }
  });
  for (const panel of document.querySelectorAll("details.explore")) panel.addEventListener("toggle", () => {
    if (panel.open) requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
    else panel.querySelectorAll("video").forEach(video => video.pause());
  });
})();

(() => {
  // Bring buried legacy targets and their controls into view for hash links.
  function expose(){
    let node; try{node=document.getElementById(decodeURIComponent(location.hash.slice(1)))}catch{return}
    if(!node?.closest('#download'))return;
    let folded=node.closest('details'), changed=false;
    while(folded){if(!folded.open){folded.open=true;changed=true}folded=folded.parentElement.closest('details')}
    if(changed)requestAnimationFrame(()=>node.scrollIntoView({behavior:'instant',block:'start'}));
  }
  addEventListener('hashchange',expose);expose();
  for(const p of document.querySelectorAll('details.explore'))p.addEventListener('toggle',()=>{
    if(p.open)for(const v of p.querySelectorAll('[data-poster]'))if(!v.poster)v.poster=v.dataset.poster;
  });
})();
/* Sahkarmi | A light field drawn at the size of its container. No third-party timeline. */
(() => {
 const $ = s => document.querySelector(s);
 const canvas=$('.flight'), hero=$('.hero-campaign'), demo=$('.try-frame'), lab=$('#task-sample'), map=$('.world-map');
 const quiet=matchMedia('(prefers-reduced-motion: reduce)'), limited=!!navigator.connection?.saveData;
 const screen=matchMedia('(min-width: 901px) and (min-height: 720px)');
 const ctx=canvas?.getContext('2d');
 const cut=n=>Math.max(0,Math.min(1,n)),ease=t=>t*t*(3-2*t);
 const one=(el,tag,v)=>{if(el.style[tag]!==v)el.style[tag]=v};
 const rail=[...document.querySelectorAll('.job-switch button')], sheets=[...document.querySelectorAll('.job-panel')];
 function select(n){
   if(n===rail.findIndex(b=>b.getAttribute('aria-pressed')==='true'))return;
   rail.forEach((el,i)=>{el.setAttribute('aria-pressed',String(i===n));sheets[i].hidden=n!==i});
 }
 const manual=()=>{pinned=true};
 lab.addEventListener('pointerdown',manual);lab.addEventListener('keydown',manual);
 rail.forEach((b,i)=>b.addEventListener('click',()=>{pinned=true;select(i)}));
 const slider=$('#ship');
 function update(){
   const cost=+slider.value,sum=450+cost, gap=Math.abs(sum-475);
   $('#shipping-fee').textContent='$'+cost;
   $('#offer-sum').textContent='$'+sum;
   $('#choice').textContent=sum===475?'A = B':'✓  '+(sum<475?'A':'B');
   $('#equation').textContent='$'+Math.max(sum,475)+' − $'+Math.min(sum,475)+' = $'+gap;
   slider.setAttribute('aria-valuetext','$'+cost);
   $('#offer-sum').classList.toggle('better',sum<=475);
   $('#job-0 strong').classList.toggle('second',sum<475);
 }
 slider.addEventListener('input',update);update();
 let resetID;
 const copy=$('.copy-job'), ok=copy.querySelector('[role=status]'), label=copy.querySelector('[data-t=copyJob]');
 copy.addEventListener('click',async()=>{
   const prompt=$('.job-panel:not([hidden]) .job-brief [data-t]');
   const n=sheets.findIndex(el=>!el.hidden);
   const sample=n===0?'A: $450 + $'+slider.value+'\nB: $475 + $0':n===1?'Q1: $920\nQ2: $1,240\nQ3: $1,620':'';
   const str=[prompt.textContent,sample].filter(Boolean).join('\n');
   let success=false;
   try {await navigator.clipboard.writeText(str);success=true}catch{
     const a=document.createElement('textarea');a.value=str;a.setAttribute('readonly','');a.style.cssText='position:fixed;left:0;top:0;opacity:0';document.body.append(a);a.select();
     try{success=document.execCommand('copy')}catch{}a.remove();copy.focus({preventScroll:true});
   }
   if(!success){const r=document.createRange();r.selectNodeContents(prompt);getSelection().removeAllRanges();getSelection().addRange(r);return}
   clearTimeout(resetID);ok.hidden=false;label.hidden=true;
   resetID=setTimeout(()=>{ok.hidden=true;label.hidden=false},1800)
 });
 // The line field is drawn once per size. The compositor moves its surface on scroll.
 function field(){
   if(!ctx)return;
   const w=canvas.clientWidth,h=canvas.clientHeight;
   if(!w||!h)return;
   const ratio=Math.min(devicePixelRatio||1,1.6,1900/w);
   const ww=Math.round(w*ratio),hh=Math.round(h*ratio);
   if(canvas.width===ww&&canvas.height===hh)return;
   canvas.width=ww;canvas.height=hh;ctx.setTransform(ratio,0,0,ratio,0,0);
   let seed=4523;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   const mobile=w<720;
   for(let side of [0,1]){
     ctx.save();
     if(side){ctx.translate(w,0);ctx.scale(-1,1)}
     const rgb=side?'255,110,40':'72,125,255', light=side?'255,220,147':'180,223,255';
     const p=(u,t)=>{
       const tilt=side?-.025:.045, bend=Math.cos((u*.95+t*.26)*Math.PI*1.55+tilt);
       const x=w*(u*.56-.068);
       const y=h*(.795+tilt-.58*Math.exp(-((u-.056)*(u-.056))/.065)+.129*Math.sin(u*5.6+side*.54)+.284*(t-.5)*bend+.108*Math.sin(6*u+t*1.8+side*.57)+.18*u);
       return [x,mobile?h*.29+y*.43:y];
     };
     for(let i=0;i<=68;i++){
       const t=i/68;
       const g=ctx.createLinearGradient(0,0,w*.48,0);
       const a=.1+.52*Math.pow(1-t,2),l=i%16===0?light:rgb;
       g.addColorStop(0,'rgba('+l+','+a+')');g.addColorStop(.36,'rgba('+l+','+(a*.75)+')');
       g.addColorStop(.83,'rgba('+l+','+(a*.12)+')');g.addColorStop(1,'rgba('+l+',0)');
       ctx.strokeStyle=g;ctx.lineWidth=i===0?1.5:.67;
       ctx.beginPath();for(let m=0;m<=90;m++)ctx.lineTo(...p(m/90,t));ctx.stroke();
     }
     for(let j=0;j<500;j++){
       let u=random()*.93,t=random(),[x,y]=p(u,t);
       y+=(random()-.5)*h*(j%4===0?.62:.21);
       const r=.3+random()**4*1.3;
       ctx.fillStyle='rgba('+(j%4===1?light:rgb)+','+(random()*.82*(1-u))+')';
       ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
     }
     ctx.restore()
   }
 }
 let id=0,pinned=false,seen=new Set(),lastW=0;
 const reduced=()=>limited||quiet.matches;
 const request=()=>{if(!document.hidden&&!id)id=requestAnimationFrame(sweep)};
 function sweep(){
   id=0;
   const hr=hero.getBoundingClientRect(),dr=demo.getBoundingClientRect(),wr=map.getBoundingClientRect(),lr=lab.getBoundingClientRect(),vh=innerHeight;
   if(lastW!==innerWidth){lastW=innerWidth;field()}
   if(reduced()){for(const x of [demo,map,canvas])x.style.transform='';return}
   if(hr.bottom>0){
     const n=ease(cut((70-hr.top)/hr.height));
     one(canvas,'transform','translate3d(0,'+(n*76).toFixed(1)+'px,0) scale('+(1+n*.075).toFixed(3)+')')
   }
   if(dr.bottom>0&&dr.top<vh+150){
     const t=ease(cut((dr.top-146)/Math.max(360,vh*.65)));
     one(demo,'transform',t&&!demo.matches(':focus-within')?'perspective(1600px) rotateX('+(t*9).toFixed(2)+'deg) scale('+(1-t*.063).toFixed(4)+')':'');
   }
   if(wr.top<vh+150&&wr.bottom>0){
     const n=ease(cut((wr.top-vh*.14)/(vh*.77)));
     one(map,'transform',n?'translate3d(0,'+(n*26).toFixed(1)+'px,0) scale('+(1-n*.159).toFixed(3)+')':'')
   }
   if(lr.top>vh||lr.bottom<0)pinned=false;
   if(screen.matches&&!pinned&&lr.top<vh&&lr.bottom>0&&lr.height>vh&&!lab.contains(document.activeElement)){
      const r=cut((82-lr.top)/(lr.height-vh+82));select(Math.min(2,Math.floor(r*3)));
   }
 }
 if('IntersectionObserver' in window){
   const observer=new IntersectionObserver(entries=>{for(const e of entries)e.isIntersecting?seen.add(e.target):seen.delete(e.target);request()},{rootMargin:'130px'});
   [hero,demo,lab,map].forEach(el=>observer.observe(el));
   const stage=new IntersectionObserver(entries=>{for(const e of entries){
     if(!e.isIntersecting)continue;stage.unobserve(e.target);
     if(!reduced()&&e.target.animate)e.target.animate([{opacity:.45,transform:'translate3d(0,26px,0)'},{opacity:1,transform:'none'}],{duration:580,easing:'cubic-bezier(.22,.8,.25,1)'});
   }},{threshold:.075});
   document.querySelectorAll('.result-stage,.jobs,.file-head,.station,.world-copy,.connect,.proof-row,.explore>summary').forEach(el=>stage.observe(el))
 }else seen.add(hero);
 addEventListener('scroll',()=>{if(seen.size&&!reduced())request()},{passive:true});
 addEventListener('resize',request);document.addEventListener('visibilitychange',request);
 if('ResizeObserver'in window)new ResizeObserver(()=>{field();request()}).observe(hero);
 demo.addEventListener('focusin',request);demo.addEventListener('focusout',request);
 const mode=()=>{document.body.classList.toggle('can-stage',!reduced());request()};
 quiet.addEventListener?.('change',mode);mode();document.fonts?.ready.then(request);
})();
