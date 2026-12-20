// Preserve the desktop workspace on a phone and allow browser zoom for detail.
if (self === top) {
  const root = document.getElementById("root");
  const note = document.createElement("div");
  note.textContent = "Sample data. No AI runs on this page.";
  note.style.cssText = "height:32px;display:grid;place-items:center;background:#101727;color:#fff;font:500 13px/1.3 system-ui";
  root.before(note);
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.style.cssText = "border:1px solid #7386a7;border-radius:6px;padding:4px 9px;font:inherit;background:#1c2e4b;color:white;cursor:pointer";
  note.style.display = "flex";
  note.style.justifyContent = "center";
  note.style.gap = "12px";
  note.append(toggle);
  const pan = document.createElement("div");
  pan.style.cssText = "overflow:auto;width:100vw;height:calc(100dvh - 32px)";
  root.before(pan);
  pan.append(root);
  let enlarged = false;
  const fit = () => {
    toggle.hidden = innerWidth >= 1120;
    toggle.textContent = enlarged ? "Fit" : "Zoom in";
    const zoom = enlarged ? 1 : Math.min(1, innerWidth / 1120);
    root.style.zoom = zoom;
    root.style.width = Math.max(1120,Math.floor(innerWidth / zoom)) + "px";
    root.style.height = Math.floor((innerHeight - 32) / zoom) + "px";
  };
  toggle.addEventListener("click", () => {
    enlarged = !enlarged;
    fit();
    pan.scrollTo(0,0);
  });
  fit();
  addEventListener("resize", fit);
}
