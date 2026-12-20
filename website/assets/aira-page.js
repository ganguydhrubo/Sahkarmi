// Aira page: the buttons beside the live preview, and the download bar on phones.
(() => {
  const frame = document.querySelector(".phone iframe");
  if (frame) {
    // The preview is on the same site, so the page may ask it to run a sample job or open a screen.
    const load=()=>{if(!frame.src)frame.src=frame.dataset.src};
    if("IntersectionObserver" in window){
      new IntersectionObserver(([entry],watch)=>{
        if(entry.isIntersecting){load();watch.disconnect()}
      },{rootMargin:"120px"}).observe(frame);
    }else load();
    const tell = message => {
      const send=()=>frame.contentWindow?.postMessage(message,location.origin);
      if(frame.contentDocument?.URL?.includes("/aira-preview/") && frame.contentDocument.readyState==="complete")send();
      else {frame.addEventListener("load",send,{once:true});load()}
    };
    for (const button of document.querySelectorAll("[data-aira-job], [data-aira-open]")) {
      button.addEventListener("click", () => {
        tell(button.dataset.airaJob ? { job: button.dataset.airaJob } : { open: button.dataset.airaOpen });
        if (innerWidth < 900) frame.scrollIntoView({ block: "center", behavior: "smooth" });
      });
    }
  }

  // On phones a small download bar appears once the first screen is passed, and steps aside
  // while the download section itself is on screen.
  const bar = document.getElementById("aira-bar");
  const downloads = document.getElementById("downloads");
  if (bar && "IntersectionObserver" in window) {
    let past = false;
    let atDownloads = false;
    const update = () => bar.classList.toggle("show", past && !atDownloads);
    const cta = document.querySelector(".hero .cta");
    if (cta) {
      new IntersectionObserver(([entry]) => {
        past = !entry.isIntersecting && entry.boundingClientRect.top < 0;
        update();
      }).observe(cta);
    }
    if (downloads) {
      new IntersectionObserver(([entry]) => {
        atDownloads = entry.isIntersecting;
        update();
      }).observe(downloads);
    }
  }

  // The header logo turns by itself (a rendered 3D loop); a touch or the pointer gives it one
  // extra fast spin, and it can be done again and again.
  const mark = document.getElementById("mark-3d");
  if (mark) {
    const kick = () => {
      mark.classList.remove("kick");
      void mark.offsetWidth;
      mark.classList.add("kick");
    };
    mark.parentElement.addEventListener("pointerenter", kick);
    mark.parentElement.addEventListener("touchstart", kick, { passive: true });
    mark.addEventListener("animationend", () => mark.classList.remove("kick"));
  }
})();
