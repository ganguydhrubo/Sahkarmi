/** How many controls one snapshot lists, and how much page text it carries. */
export const SNAPSHOT_ELEMENT_LIMIT = 500;
export const SNAPSHOT_TEXT_LIMIT = 100_000;

/**
 * A page expression that reads the page: its title, address and text, and every visible control,
 * each stamped with `data-sahkarmi-ref="<revision>:<index>"` so later actions can find it.
 * Old stamps are removed first. Secret values (passwords, one-time codes) are never read.
 */
export function snapshotScript(revision: number): string {
  return `(() => {
    const revision = ${Number(revision)};
    const wanted = 'a, button, input, textarea, select, [role], [contenteditable="true"], [tabindex]';
    const onScreen = (el) => {
      if (typeof el.checkVisibility === 'function') {
        if (!el.checkVisibility({ visibilityProperty: true })) return false;
      } else {
        const look = getComputedStyle(el);
        if (look.visibility === 'hidden' || look.display === 'none') return false;
      }
      const box = el.getBoundingClientRect();
      return box.width > 0 && box.height > 0;
    };
    const controls = [];
    for (const el of document.querySelectorAll(wanted)) {
      if (controls.length >= ${SNAPSHOT_ELEMENT_LIMIT}) break;
      if (onScreen(el)) controls.push(el);
    }
    for (const old of document.querySelectorAll('[data-sahkarmi-ref]')) {
      old.removeAttribute('data-sahkarmi-ref');
    }
    const secret = (el) => {
      if (!(el instanceof HTMLInputElement)) return false;
      const hint = String(el.getAttribute('autocomplete') || el.autocomplete || '');
      return el.type === 'password' || hint.includes('one-time-code');
    };
    const label = (el) => {
      const options = [
        el.getAttribute('aria-label'),
        el.getAttribute('title'),
        el.getAttribute('placeholder'),
        el.innerText,
        secret(el) ? '' : el.value,
      ];
      for (const option of options) {
        if (typeof option !== 'string') continue;
        const clean = option.trim();
        if (clean) return clean.slice(0, 500);
      }
      return '';
    };
    const elements = controls.map((el, index) => {
      const ref = revision + ':' + index;
      el.setAttribute('data-sahkarmi-ref', ref);
      return {
        ref,
        tag: el.tagName.toLowerCase(),
        role: el.getAttribute('role'),
        name: label(el),
        disabled: el.disabled === true || el.getAttribute('aria-disabled') === 'true',
      };
    });
    return {
      title: document.title,
      url: location.href,
      text: document.body ? String(document.body.innerText || '').slice(0, ${SNAPSHOT_TEXT_LIMIT}) : '',
      elements,
    };
  })()`;
}
