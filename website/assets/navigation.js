(() => {
  const groups = [...document.querySelectorAll(".ng")];
  const hoverMenu = matchMedia("(hover: hover) and (min-width: 1051px)");
  const setOpen = (group, open) => {
    group.classList.toggle("open", open);
    group.querySelector(".ng-btn").setAttribute("aria-expanded", String(open));
  };
  const closeAll = (except) => {
    for (const group of groups) if (group !== except) setOpen(group, false);
  };
  for (const group of groups) {
    let timer = 0;
    group.querySelector(".ng-btn").addEventListener("click", () => {
      const open = !group.classList.contains("open");
      closeAll(group);
      setOpen(group, open);
    });
    group.addEventListener("mouseenter", () => {
      if (!hoverMenu.matches) return;
      clearTimeout(timer);
      closeAll(group);
      setOpen(group, true);
    });
    group.addEventListener("mouseleave", () => {
      if (!hoverMenu.matches) return;
      timer = setTimeout(() => setOpen(group, false), 160);
    });
    group.addEventListener("click", (event) => {
      if (event.target.closest("a")) closeAll();
    });
  }
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".ng")) closeAll();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const open = groups.find((group) => group.classList.contains("open"));
    if (!open) return;
    event.preventDefault();
    setOpen(open, false);
    open.querySelector(".ng-btn").focus();
  });

  const menu = document.querySelector("#site-nav #menu");
  const nav = document.querySelector("#site-nav #nav");
  function expand(open) {
    nav.classList.toggle("open",open);
    menu.setAttribute("aria-expanded",String(open));
    if (!open) closeAll();
  }
  menu.addEventListener("click",()=>expand(!nav.classList.contains("open")));
  document.addEventListener("click",event=>{
    if (!event.target.closest("#site-nav") || event.target.closest("#site-nav a")) expand(false);
  });
  document.addEventListener("keydown",event=>{
    if (event.key==="Escape" && !event.defaultPrevented && nav.classList.contains("open")) {
      expand(false);
      menu.focus();
    }
  });
})();

// Prepare same-origin reading pages only after deliberate pointer interest.
if (HTMLScriptElement.supports?.("speculationrules") && !navigator.connection?.saveData) {
  const rules=document.createElement("script");
  rules.type="speculationrules";
  rules.textContent=JSON.stringify({prefetch:[{source:"document",where:{and:[
    {href_matches:"/*.html"},{not:{href_matches:"/app-preview/*"}}
  ]},eagerness:"moderate"}]});
  document.head.append(rules);
}
