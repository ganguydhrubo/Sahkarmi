// Reading, navigation and the task example work independently of the heavier app.
for(const link of document.querySelectorAll("link.home-styles"))link.media="all";
function script(name){
  const js=document.createElement("script");
  js.async=false;
  js.src="/assets/"+name+".js";
  document.body.append(js);
}
for(const name of ["structure","horizon","home-runtime"])script(name);
const languages=()=>script("site-lang");
if(window.requestIdleCallback)requestIdleCallback(languages,{timeout:600});else setTimeout(languages,0);
(() => {
  const scene=document.querySelector(".task-window"),toggle=document.querySelector("#scene-toggle");
  const quiet=matchMedia("(prefers-reduced-motion: reduce)");
  const light=matchMedia("(max-width:810px)").matches||navigator.deviceMemory<=4||navigator.hardwareConcurrency<=4||navigator.connection?.saveData;
  const request=scene.querySelector(".task-request span"),decision=scene.querySelector(".task-decision");
  const label=scene.querySelector(".task-state"),cursor=scene.querySelector(".task-request i");
  const text=request.textContent,steps=["Comparing quotes","Checking delivery","Waiting for you","Reply sent · Demo"];
  let stopped=false,visible=false,tick=0;
  const loop=(node,frames)=>node.animate(frames,{iterations:Infinity,duration:11000,easing:"linear"});
  const react=(selector,at)=>loop(scene.querySelector(selector),[
    {transform:"none",offset:0},{transform:"none",offset:at},
    {transform:"translateY(-5px) rotate(-6deg) scale(1.08)",offset:at+.04},
    {transform:"none",offset:at+.11},{transform:"none",offset:1}
  ]);
  const motion=[
    loop(scene.querySelector(".task-timer"),[{transform:"scaleX(0)"},{transform:"scaleX(1)",offset:.95},{transform:"scaleX(1)",opacity:0}]),
    loop(cursor,[{opacity:1},{opacity:1,offset:.17},{opacity:0,offset:.18},{opacity:0}]),
    react(".task-analyst",.18),react(".task-mail",.52),react(".task-decision",.74)
  ];
  if(!light)scene.querySelectorAll(".task-team img").forEach((el,i)=>motion.push(loop(el,[
    {transform:"none",offset:.77+i*.025},{transform:"translateY(-6px)",offset:.8+i*.025},{transform:"none",offset:.84+i*.025}
  ])));
  // The complete prompt retains its width. Only the sample input changes.
  request.style.display="inline-block";
  const promptWidth=()=>{request.style.width="";request.textContent=text;request.style.width=request.getBoundingClientRect().width+"px"};
  promptWidth();document.fonts.ready.then(promptWidth);addEventListener("resize",promptWidth);
  function show(){
    const t=motion[0].currentTime%11000;
    const value=text.slice(0,Math.min(text.length,1+Math.floor(t/52)));
    if(request.textContent!==value)request.textContent=value;
    const phase=t<3000?0:t<5500?1:t<8250?2:3;
    if(label.textContent!==steps[phase])label.textContent=steps[phase];
    const badge=phase===3?"Approved ✓":"Approve";
    if(decision.textContent!==badge)decision.textContent=badge;
  }
  function sync(){
    const play=visible&&!stopped&&!document.hidden&&!quiet.matches;
    toggle.hidden=quiet.matches;
    for(const a of motion)play?a.play():a.pause();
    clearInterval(tick);
    if(play){show();tick=setInterval(show,52)}
    if(quiet.matches){
      for(const a of motion)a.currentTime=10300;
      show();
    }
  }
  toggle.onclick=()=>{
    stopped=!stopped;
    toggle.textContent=stopped?"▶":"Ⅱ";
    toggle.setAttribute("aria-label",stopped?"Play example":"Pause example");
    sync();
  };
  sync();
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;sync()}).observe(scene);
  const arrivals=new Map();
  const observer=new IntersectionObserver(entries=>{
    for(const e of entries){
      const node=e.target;
      if(e.isIntersecting&&!arrivals.has(node)&&!quiet.matches){
        const animations=[...node.querySelectorAll(".guide,.closing img,.job-brief img,.try-bar img")].map((el,i)=>
          el.animate([{transform:"translateY(8px) rotate(-5deg)"},{transform:"none"}],{delay:i*60,duration:460,easing:"ease-out"}));
        arrivals.set(node,animations);
      }
      for(const a of arrivals.get(node)||[])if(a.playState!=="finished")e.isIntersecting&&!document.hidden?a.play():a.pause();
    }
  });
  for(const chapter of document.querySelectorAll(".chapter:not(.hero)"))observer.observe(chapter);
  for(const el of document.querySelectorAll("[data-count]")){
    let time=0,last=0,handle=0;
    const sum=Number(el.dataset.count);
    const draw=now=>{
      if(document.hidden||quiet.matches||!el.getClientRects().length){el.textContent=sum.toLocaleString("en-IN");return}
      time+=last?now-last:0;last=now;
      el.textContent=Math.round(sum*(1-(1-Math.min(time/750,1))**3)).toLocaleString("en-IN");
      if(time<750)handle=requestAnimationFrame(draw);
    };
    const watch=new IntersectionObserver(([e])=>{
      cancelAnimationFrame(handle);last=0;
      if(e.isIntersecting&&time<750)handle=requestAnimationFrame(draw);
    });
    watch.observe(el);
  }
  document.addEventListener("visibilitychange",()=>{sync();for(const node of arrivals.keys()){observer.unobserve(node);observer.observe(node)}});
  quiet.addEventListener("change",()=>{sync();if(quiet.matches)for(const list of arrivals.values())list.forEach(a=>a.finish())});
  if(!light)for(const el of document.querySelectorAll(".station,.btn,.story-art"))el.addEventListener("pointermove",e=>{
    if(quiet.matches)return;
    const r=el.getBoundingClientRect();
    el.style.setProperty("--x",e.clientX-r.left+"px");el.style.setProperty("--y",e.clientY-r.top+"px");
  });
  const map=document.getElementById("world");
  new IntersectionObserver(([e],watch)=>{if(e.isIntersecting){script("world-map");watch.disconnect()}}).observe(map);
  const button=document.querySelector(".sound");
  let audio;
  button.onclick=async()=>{
    audio??=new Audio(button.dataset.src);
    if(audio.paused){audio.volume=.35;await audio.play()}else audio.pause();
    button.setAttribute("aria-pressed",String(!audio.paused));
  };
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&audio){audio.pause();button.setAttribute("aria-pressed","false")}});
})();

(() => {
  const buddies=[...document.querySelectorAll("[data-buddy]")];
  function greet(el,delay=0){
    if(!el||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    el.animate([{transform:"none"},{transform:"translateY(-14%) rotate(8deg)"},{transform:"none"}],{duration:520,delay});
  }
  for(const el of buddies)el.onclick=()=>greet(el);
  for(const el of document.querySelectorAll("[data-crew]"))el.onclick=()=>greet(buddies.find(b=>b.dataset.buddy===el.dataset.crew));
  document.querySelector("#crew-walk").onclick=()=>buddies.forEach((el,i)=>greet(el,i*95));
})();
// Chapter moments: each card plays once as it comes into view (data-play lists the inputs to tick,
// in order); any tap on the card stops the play. data-seen marks an element once it has been seen.
(()=>{
  if(!window.IntersectionObserver||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const once=(el,ratio,run)=>{const io=new IntersectionObserver(e=>{if(e[0].isIntersecting){io.disconnect();run()}},{threshold:ratio});io.observe(el)};
  for(const card of document.querySelectorAll("[data-play]")){
    const boxes=card.dataset.play.split(" ").map(id=>document.getElementById(id));
    for(const box of boxes)if(box.type==="checkbox")box.checked=false;
    let stop=0;
    card.addEventListener("pointerdown",()=>stop=1,{once:true});
    once(card,.6,()=>boxes.forEach((box,i)=>setTimeout(()=>{if(!stop)box.checked=true},(+card.dataset.gap||1800)*(i+1))));
  }
  for(const el of document.querySelectorAll("[data-seen]"))once(el,.5,()=>el.classList.add("seen"));
})();
