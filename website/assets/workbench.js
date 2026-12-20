// Leave the first paint to the heading, answer and their inline styles.
function afterTextPaint(callback) {
  if (window.PerformanceObserver?.supportedEntryTypes?.includes("paint")) {
    const observer=new PerformanceObserver(list=>{
      if(!list.getEntriesByName("first-contentful-paint").length) return;
      observer.disconnect();
      callback();
    });
    observer.observe({type:"paint",buffered:true});
  } else requestAnimationFrame(()=>requestAnimationFrame(callback));
}
afterTextPaint(() => {
  // Apply the later sheets together so intermediate themes never replace the answer.
  const sheets = [...document.querySelectorAll("link.reader-styles")];
  Promise.all(sheets.map(link => link.sheet || document.readyState === 'complete' ? true : new Promise(resolve => {
    link.onload = link.onerror = resolve;
    window.addEventListener('load', resolve, { once: true });
  }))).then(() => sheets.forEach(link => { link.media = "all"; }));
});
// Reading aids for long guides. No telemetry, network, timers or scroll-time layout reads.
afterTextPaint(() => {
  const main = document.querySelector('main.wrap');
  if (!main || document.querySelector('.launch,.tm-hero,.top')) return;
  const headings = Array.from(main.querySelectorAll(':scope > h2')).filter(h => !h.hidden && h.textContent.trim());
  if (headings.length < 4) return;
  const box = document.createElement('details');
  box.className = 'read-map';
  const toggle = document.createElement('summary');
  toggle.textContent = 'On this page';
  const list = document.createElement('nav');
  list.setAttribute('aria-label','On this page');
  const links = new Map();
  for (const [n, h] of headings.entries()) {
    if (!h.id) {
      let id = 'jump-' + (n + 1);
      while (document.getElementById(id)) id += '-section';
      h.id = id;
    }
    const a = document.createElement('a');
    a.href = '#' + encodeURIComponent(h.id);
    a.textContent = h.textContent.trim();
    a.addEventListener('click', () => {
      if (!matchMedia('(min-width: 1490px)').matches) box.open = false;
      if (!h.hasAttribute('tabindex')) h.tabIndex = -1;
      h.focus({preventScroll:true});
    });
    list.append(a);
    links.set(h,a);
  }
  box.append(toggle,list);
  const wide = matchMedia('(min-width: 1490px)');
  const resize = () => { box.open = wide.matches; };
  resize();
  wide.addEventListener('change',resize);
  // Reuse a stable location under the introduction. Keep authored topic links intact.
  const first = main.querySelector(':scope > .toc');
  if (first && !wide.matches) return;
  if (!first) headings[0].before(box);
  else main.append(box);
  box.addEventListener('keydown', e => {
    if (e.key === 'Escape') { box.open = false; toggle.focus(); }
  });
  if (!('IntersectionObserver' in window)) return;
  let current;
  const watch = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) {
      current?.removeAttribute('aria-current');
      current = links.get(e.target);
      current.setAttribute('aria-current','location');
    }
  }, {rootMargin:'-10% 0px -62% 0px'});
  headings.forEach(h=>watch.observe(h));
});
