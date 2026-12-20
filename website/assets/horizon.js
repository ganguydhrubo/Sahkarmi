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
 const sheets=[...document.querySelectorAll(".job-panel")];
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

})();
