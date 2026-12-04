// Sahkarmi for Teams page: the "kind of business" tabs and the copy-address button.
(() => {
  const ADDRESS = "sahkarmi.site@gmail.com";

  // Tabs
  const tabs = [...document.querySelectorAll('.tm-who [role="tab"]')];
  const select = (tab) => {
    for (const other of tabs) {
      const on = other === tab;
      other.setAttribute("aria-selected", String(on));
      other.tabIndex = on ? 0 : -1;
      document.getElementById(other.getAttribute("aria-controls")).hidden = !on;
    }
  };
  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => select(tab));
    tab.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      const next = tabs[(index + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
      select(next);
      next.focus();
    });
  });

  // Copy the address
  const copy = document.getElementById("tm-copy");
  copy?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(ADDRESS);
      copy.textContent = "Copied";
      setTimeout(() => {
        copy.textContent = "Copy email address";
      }, 1800);
    } catch (_) {
      copy.textContent = ADDRESS;
    }
  });

})();
