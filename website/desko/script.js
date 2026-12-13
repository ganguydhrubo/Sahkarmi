// The download addresses. They go through sahkarmi.site/get/desko-download/..., which counts the download and
// hands over the file at once. Change the version here for a new release.
const FILES = '/get/desko-download/releases/download/v1.0.0/';
const DOWNLOAD_WINDOWS_URL = `${FILES}Desko-Setup-1.0.0.exe`;
const DOWNLOAD_MAC_URL = `${FILES}Desko-1.0.0-mac-arm64.dmg`; // Apple chip (M1 and later)
const DOWNLOAD_MAC_INTEL_URL = `${FILES}Desko-1.0.0-mac-x64.dmg`;
// A Mac visitor gets the Mac file from every main Download button; everyone else gets the Windows installer.
const IS_MAC = /Mac/i.test((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '')
  && !/iPhone|iPad/i.test(navigator.userAgent || '');

const LINKS = {
  download: IS_MAC ? DOWNLOAD_MAC_URL : DOWNLOAD_WINDOWS_URL,
  downloadWindows: DOWNLOAD_WINDOWS_URL,
  downloadMac: DOWNLOAD_MAC_URL,
  downloadMacIntel: DOWNLOAD_MAC_INTEL_URL,
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const isWide = () => innerWidth > 860;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

// A scene is a scripted run of pet actions. Starting a new scene stops the one before it:
// every wait inside the old scene throws Stop once the scene number has moved on.
class Stop extends Error {}
let sceneNumber = 0;
const pause = (id, ms) => new Promise((resolve, reject) => {
  setTimeout(() => (id === sceneNumber ? resolve() : reject(new Stop())), ms);
});
function play(scene) {
  const id = ++sceneNumber;
  scene(id).catch((error) => { if (!(error instanceof Stop)) throw error; });
}
async function typeInto(id, node, text, perSecond = 30) {
  if (reducedMotion.matches) { node.textContent = text; return; }
  for (let length = 1; length <= text.length; length += 1) {
    node.textContent = text.slice(0, length);
    await pause(id, 1000 / perSecond);
  }
}

for (const link of $$('[data-link]')) if (LINKS[link.dataset.link]) link.href = LINKS[link.dataset.link];
// The Microsoft Store button in the hero is of no use on a Mac.
if (IS_MAC) for (const node of $$('[data-windows-only]')) node.hidden = true;

initTheme();
initTabs($('.os-tabs'), IS_MAC ? 1 : 0);
const pet = initPet();
const tour = initTour(pet);
initSections(pet, tour);
initPoses(pet);

function initTheme() {
  const root = document.documentElement;
  const meta = $('meta[name="theme-color"]');
  const apply = (theme) => {
    root.dataset.theme = theme;
    if (meta) meta.content = theme === 'dark' ? '#0b0d17' : '#fbf7f0';
    const next = theme === 'dark' ? 'light' : 'dark';
    for (const button of $$('[data-theme-toggle]')) button.setAttribute('aria-label', `Switch to ${next} theme`);
  };
  apply(root.dataset.theme === 'dark' ? 'dark' : 'light');
  for (const button of $$('[data-theme-toggle]')) {
    button.addEventListener('click', () => {
      const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      apply(theme);
      try { localStorage.setItem('desko-theme', theme); } catch {}
    });
  }
}

function initTabs(list, first = 0) {
  if (!list) return;
  const tabs = $$('[role="tab"]', list);
  const select = (index, focus = false) => {
    tabs.forEach((tab, i) => {
      const on = i === index;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tabs[index].focus();
  };
  select(first);
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(i));
    tab.addEventListener('keydown', (event) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      select((i + step + tabs.length) % tabs.length, true);
    });
  });
}

// Shows a question with buttons in the pet's bubble. Resolves with the index of the picked
// button; with autoMs set, the first button is picked when the visitor does not choose in time.
function ask(id, pet, question, options, { autoMs = 0, row = false } = {}) {
  return new Promise((resolve, reject) => {
    const box = el('div');
    box.append(el('p', '', question));
    const list = el('div', row ? 'bubble-choices is-row' : 'bubble-choices');
    let done = false;
    let auto = 0;
    const stop = () => { done = true; clearInterval(watch); clearTimeout(auto); };
    const finish = (index) => {
      if (done) return;
      stop();
      buttons.forEach((button, i) => {
        button.disabled = true;
        button.classList.toggle('is-picked', i === index);
      });
      pause(id, 500).then(() => resolve(index), reject);
    };
    const buttons = options.map((label, i) => {
      const button = el('button', row && i === 0 ? 'bubble-choice is-main' : 'bubble-choice', label);
      button.type = 'button';
      button.addEventListener('click', () => finish(i));
      list.append(button);
      return button;
    });
    box.append(list);
    pet.bubble(box);
    const watch = setInterval(() => {
      if (id === sceneNumber) return;
      stop();
      reject(new Stop());
    }, 200);
    if (autoMs && !reducedMotion.matches) auto = setTimeout(() => finish(0), autoMs);
  });
}

function heard(pet, note) {
  const box = el('div');
  const words = el('span');
  box.append(words, el('span', 'bubble-note', note));
  pet.bubble(box, { kind: 'listen' });
  return words;
}

function thinking(pet) {
  const dots = el('span', 'bubble-dots');
  dots.append(el('i'), el('i'), el('i'));
  pet.hold('14_thinking');
  pet.bubble(dots);
}

function initTour(pet) {
  const section = $('#features');
  if (!section || !pet) return null;
  const chips = $$('.chip', section);
  const cards = $$('.tcard', section);
  const copy = $('.tour-copy', section);
  const count = $('#tour-count');
  const title = $('#tour-title');
  const line = $('#tour-line');
  const scene = $('.tour-scene', section);
  const summary = $('.tour-summary', section);
  const skip = $('#tour-skip');
  const typed = $('#typed');
  const promptBefore = typed.textContent;

  const steps = [
    {
      name: 'Chat',
      line: 'Type to Mini Dex and it answers in a bubble. You can also speak. Your speech is recognised on your own computer.',
      async run(id) {
        pet.hold('15_listening');
        await typeInto(id, heard(pet, 'You type'), 'I have a talk on Friday. I am nervous.');
        await pause(id, 700);
        thinking(pet);
        await pause(id, 1300);
        pet.hold('16_talking');
        pet.bubble('You told me about that talk last week. Want to practise the opening with me?');
        await pause(id, 4600);
      },
    },
    {
      name: 'Choices',
      line: 'When there is a choice to make, Mini Dex shows buttons. One click settles it. Try it now.',
      async run(id) {
        pet.hold('16_talking');
        const pick = await ask(id, pet, 'You have worked for two hours. Take a break?', ['Stretch for 5 minutes', 'Keep going'], { autoMs: 6500 });
        pet.hold(pick === 0 ? '10_happy' : '22_excited');
        pet.bubble(pick === 0 ? 'Good. Up we get. I will stretch too.' : 'All right. I will ask again later.');
        await pause(id, 3400);
      },
    },
    {
      name: 'Alarms',
      line: 'Ask once and it sets alarms and reminders by itself.',
      async run(id) {
        pet.hold('15_listening');
        await typeInto(id, heard(pet, 'Listening…'), 'Remind me to call home at 6:30.');
        await pause(id, 600);
        thinking(pet);
        await pause(id, 900);
        cards[2].classList.add('is-set');
        pet.hold('10_happy');
        pet.bubble('Done. I will tell you at 6:30.');
        await pause(id, 4000);
      },
    },
    {
      name: 'Computer use',
      line: 'With your permission, it can open apps, click, type and switch windows. It asks before it acts.',
      async run(id) {
        pet.hold('16_talking');
        const pick = await ask(id, pet, 'May I open Calculator and add this up for you?', ['Allow', 'Not now'], { autoMs: 5500, row: true });
        if (pick === 0) {
          cards[3].classList.add('is-run');
          pet.hold('21_working');
          pet.bubble('On it. I always ask first.');
          $('.mock-sum', cards[3]).textContent = '0';
          await pause(id, 1500);
          $('.mock-sum', cards[3]).textContent = '4';
          await pause(id, 1200);
          $('.mock-sum', cards[3]).textContent = '42';
          await pause(id, 2600);
        } else {
          pet.hold('18_shy');
          pet.bubble('No problem. I only act when you say yes.');
          await pause(id, 3600);
        }
      },
    },
    {
      name: 'Make it yours',
      line: 'Its personality is a plain text prompt. Edit one line and it behaves differently.',
      async run(id) {
        pet.hold('16_talking');
        pet.bubble('Hello! How can I help?');
        await pause(id, 1800);
        if (!reducedMotion.matches) {
          for (let length = promptBefore.length; length >= 0; length -= 1) {
            typed.textContent = promptBefore.slice(0, length);
            await pause(id, 26);
          }
        }
        await typeInto(id, typed, "like a ship's captain.", 18);
        await pause(id, 500);
        pet.hold('22_excited');
        pet.bubble('Ahoy! What is the plan, captain?');
        await pause(id, 4200);
      },
    },
  ];

  let index = 0;
  let inView = false;

  const show = (i) => {
    index = i;
    const done = i >= steps.length;
    scene.hidden = done;
    summary.hidden = !done;
    skip.hidden = done;
    chips.forEach((chip, j) => {
      chip.classList.toggle('is-done', j < i);
      if (j === i) chip.setAttribute('aria-current', 'step');
      else chip.removeAttribute('aria-current');
    });
    if (done) return;
    count.textContent = `0${i + 1} / 0${steps.length}`;
    title.textContent = steps[i].name;
    line.textContent = steps[i].line;
    cards.forEach((card, j) => {
      card.classList.remove('is-set', 'is-run');
      card.classList.toggle('is-on', j === i);
    });
    typed.textContent = promptBefore;
    $('.mock-sum', cards[3]).textContent = '0';
    copy.classList.remove('is-fresh');
    void copy.offsetWidth;
    copy.classList.add('is-fresh');
    // Only the row of numbers moves; the page itself must not scroll.
    const row = chips[i].closest('.chips');
    row.scrollTo({ left: chips[i].offsetLeft - (row.clientWidth - chips[i].offsetWidth) / 2, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
  };

  const start = (i) => {
    show(i);
    if (!inView) return;
    if (i >= steps.length) {
      sceneNumber += 1;
      pet.direct(false);
      pet.say('That is me!', 3500);
      return;
    }
    play(async (id) => {
      pet.direct(true);
      pet.hold(null);
      pet.hush();
      await pet.goTo(innerWidth * (isWide() ? 0.11 : 0.02));
      await pause(id, 120);
      pet.face(1);
      await steps[i].run(id);
      // With reduced motion the visitor moves on with the numbers or Skip.
      if (!reducedMotion.matches) start(i + 1);
    });
  };

  chips.forEach((chip, i) => chip.addEventListener('click', () => start(i)));
  skip.addEventListener('click', () => start(index + 1));
  // On touch screens a sideways swipe moves between the steps.
  let swipe = null;
  section.addEventListener('touchstart', (event) => {
    const touch = event.touches[0];
    swipe = event.target.closest('.chips, .grid') ? null : { x: touch.clientX, y: touch.clientY };
  }, { passive: true });
  section.addEventListener('touchend', (event) => {
    if (!swipe) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - swipe.x;
    const dy = touch.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    start(clamp(index + (dx < 0 ? 1 : -1), 0, steps.length));
  }, { passive: true });
  show(0);

  return {
    enter() { inView = true; start(index); },
    leave() { inView = false; },
  };
}

function initSections(pet, tour) {
  const bar = $('#bar');
  const sections = $$('[data-section]');
  if (!sections.length || !pet) return;

  const greet = () => play(async (id) => {
    pet.direct(true);
    pet.hold(null);
    pet.hush();
    await pet.goTo(innerWidth - pet.size() - (isWide() ? 40 : 8));
    await pause(id, 500);
    pet.face(-1);
    pet.hold('20_wave');
    const hello = el('span');
    hello.append("Hi! I'm ", el('strong', '', 'Mini Dex'), ', your desktop buddy.');
    pet.bubble(hello);
    await pause(id, 4200);
    pet.hold(null);
    pet.nap(true);
    await ask(id, pet, 'Want to see what I can do?', ['Show me'], { row: true });
    $('#features').scrollIntoView();
  });

  const wander = (line, range) => {
    sceneNumber += 1;
    pet.direct(false, range);
    pet.hold(null);
    pet.say(line, 4600);
  };

  const enter = {
    home: greet,
    features: () => tour.enter(),
    dress: () => wander('Click a pose and I will try it on.', isWide() ? [0, 0.42] : [0, 1]),
    download: () => wander('Pick your system and take me home.', isWide() ? [0, 0.24] : [0, 1]),
    glance: () => wander('The short version of me.', [0, 1]),
  };

  let current = '';
  // A section is current while it covers the middle line of the window.
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const name = entry.target.dataset.section;
      if (name === current) continue;
      if (current === 'features') tour.leave();
      current = name;
      document.body.classList.toggle('at-home', name === 'home');
      bar?.classList.toggle('is-shown', name !== 'home');
      enter[name]();
    }
  }, { rootMargin: '-50% 0px -50% 0px' });
  for (const section of sections) observer.observe(section);

  // A section's content rises into place the first time a fifth of it is on screen.
  const seen = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-seen');
      seen.unobserve(entry.target);
    }
  }, { threshold: 0.2 });
  for (const section of sections) seen.observe(section);
}

function initPoses(pet) {
  const buttons = $$('.pose');
  const lines = {
    '01_idle': 'Back to my usual self.',
    '20_wave': 'Hello there!',
    '10_happy': 'This one feels good.',
    '17_love': 'Aww. Thank you.',
    '07_sit': 'I will sit for a bit.',
  };
  for (const button of buttons) {
    button.addEventListener('click', () => {
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
      pet?.pose(button.dataset.pose, lines[button.dataset.pose]);
    });
  }
}

function initPet() {
  const pet = $('#pet');
  if (!pet) return null;
  const body = $('#pet-body');
  const img = $('#pet-img');
  const bubble = $('#pet-bubble');

  const WALK = ['02_walk1', '03_walk2', '04_walk3', '05_walk4'];
  const WALK_FPS = 7;
  const SLEEP_AFTER_MS = 30000;
  const DRAG_START_PX = 6;
  const GRAVITY = 2600;
  const CLICK_LINES = [
    'Hello!',
    'That tickles.',
    'Pick me up and drop me. I land on my feet.',
    'I nap when you go quiet.',
    'In the app, ask me once and I set the reminder.',
    'In the app, I walk on your real desktop.',
  ];

  let size = pet.offsetWidth;
  let x = Math.max(0, innerWidth - size - (isWide() ? 40 : 8));
  let lift = 0;
  let fallSpeed = 0;
  let direction = -1;
  let targetX = x;
  let mode = 'idle'; // idle | walk | drag | fall | land | sleep
  let modeUntil = performance.now() + 2500;
  let directed = true; // a scene is placing the pet, so it does not wander or sleep
  let range = [0, 1];
  let mayNap = false; // a directed pet that is only waiting for the visitor may still fall asleep
  let arrived = null;
  let standSprite = '01_idle';
  let heldSprite = null;
  let sprite = '01_idle';
  let hovered = false;
  let lastActive = performance.now();
  let lastFrame = performance.now();
  let press = null;
  let dragged = false;
  let bubbleTimer = 0;
  let lastLine = -1;

  const show = (name) => {
    if (name === sprite) return;
    sprite = name;
    img.src = `img/${name}.webp`;
  };

  const setBubble = (content, { kind = 'talk', ms = 0 } = {}) => {
    clearTimeout(bubbleTimer);
    bubble.hidden = true;
    bubble.className = kind === 'listen' ? 'pet-bubble is-listen' : 'pet-bubble';
    bubble.replaceChildren(content);
    bubble.hidden = false;
    if (ms) bubbleTimer = setTimeout(() => { bubble.hidden = true; }, ms);
  };
  const hush = () => { clearTimeout(bubbleTimer); bubble.hidden = true; };

  const stand = (now, ms) => {
    mode = 'idle';
    modeUntil = now + ms;
    if (arrived) { arrived(); arrived = null; }
  };

  const active = () => {
    lastActive = performance.now();
    if (mode === 'sleep') stand(lastActive, 1500);
  };
  for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll']) {
    addEventListener(type, active, { passive: true });
  }

  body.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') hovered = true; });
  body.addEventListener('pointerleave', () => { hovered = false; });

  body.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    body.setPointerCapture(event.pointerId);
    press = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      grabX: event.clientX - x,
      grabLift: innerHeight - event.clientY - lift,
    };
    dragged = false;
  });
  body.addEventListener('pointermove', (event) => {
    if (!press || event.pointerId !== press.id) return;
    if (mode !== 'drag') {
      if (Math.hypot(event.clientX - press.startX, event.clientY - press.startY) < DRAG_START_PX) return;
      mode = 'drag';
      dragged = true;
      pet.classList.add('is-dragging');
    }
    x = event.clientX - press.grabX;
    lift = clamp(innerHeight - event.clientY - press.grabLift, 0, Math.max(0, innerHeight - size));
  });
  const release = (event) => {
    if (!press || event.pointerId !== press.id) return;
    press = null;
    pet.classList.remove('is-dragging');
    if (mode !== 'drag') return;
    mode = 'fall';
    fallSpeed = 0;
  };
  body.addEventListener('pointerup', release);
  body.addEventListener('pointercancel', release);

  body.addEventListener('click', () => {
    if (dragged) { dragged = false; return; }
    // A scene's bubble may hold buttons the visitor still has to press, so it is left alone.
    if (!bubble.hidden && bubble.querySelector('button:enabled')) return;
    let index = Math.floor(Math.random() * CLICK_LINES.length);
    if (index === lastLine) index = (index + 1) % CLICK_LINES.length;
    lastLine = index;
    setBubble(CLICK_LINES[index], { ms: 4200 });
  });

  const frame = (now) => {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    size = pet.offsetWidth;
    const bubbleWidth = bubble.hidden ? 0 : bubble.offsetWidth;
    const maxX = Math.max(0, innerWidth - size);

    if (mode === 'drag') {
      show('09_dragged');
    } else if (mode === 'fall') {
      show('06_jump');
      fallSpeed += GRAVITY * dt;
      lift -= fallSpeed * dt;
      if (lift <= 0) {
        lift = 0;
        mode = 'land';
        modeUntil = now + 450;
      }
    } else if (mode === 'land') {
      show('06_jump');
      if (now >= modeUntil) stand(now, 1200);
    } else if (mode === 'sleep') {
      show('08_sleep');
    } else if (hovered) {
      show('20_wave');
    } else if (mode === 'walk') {
      show(WALK[Math.floor((now / 1000) * WALK_FPS) % WALK.length]);
      x += direction * size * (directed ? 1.5 : 0.5) * dt;
      if ((targetX - x) * direction <= 0) {
        x = targetX;
        stand(now, 1500 + Math.random() * 3000);
      }
    } else {
      show(heldSprite ?? standSprite);
      if (!directed && now >= modeUntil && !reducedMotion.matches) {
        const low = maxX * range[0];
        const high = maxX * range[1];
        targetX = low + Math.random() * (high - low);
        if (Math.abs(targetX - x) < size * 0.8) targetX = x < (low + high) / 2 ? high : low;
        direction = targetX > x ? 1 : -1;
        mode = 'walk';
      }
    }

    if ((!directed || mayNap) && (mode === 'idle' || mode === 'walk') && !hovered && now - lastActive > SLEEP_AFTER_MS) mode = 'sleep';

    x = clamp(x, 0, maxX);
    pet.style.transform = `translate3d(${x.toFixed(1)}px, ${(-lift).toFixed(1)}px, 0)`;
    pet.classList.toggle('faces-left', direction < 0);
    pet.classList.toggle('is-lifted', lift > 0);

    if (bubbleWidth) {
      const centre = x + size / 2;
      const left = clamp(centre - bubbleWidth * 0.3, 8, Math.max(8, innerWidth - bubbleWidth - 8));
      bubble.style.left = `${(left - x).toFixed(1)}px`;
      bubble.style.setProperty('--tail', `${clamp(centre - left, 20, bubbleWidth - 20).toFixed(1)}px`);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  const preload = () => {
    const names = [...WALK, '20_wave', '09_dragged', '06_jump', '08_sleep', '15_listening', '14_thinking', '16_talking', '10_happy', '22_excited', '21_working', '18_shy'];
    for (const name of names) new Image().src = `img/${name}.webp`;
  };
  if (document.readyState === 'complete') preload();
  else addEventListener('load', preload, { once: true });

  return {
    size: () => size,
    bubble: setBubble,
    hush,
    say: (text, ms = 4200) => setBubble(text, { ms }),
    hold(name) { heldSprite = name; },
    nap(allowed) { mayNap = allowed; },
    face(to) { direction = to; },
    // A directed pet stays where the scene puts it. An undirected pet wanders inside `within`,
    // given as two fractions of the window width.
    direct(on, within = [0, 1]) {
      directed = on;
      mayNap = false;
      range = within;
      if (!on) modeUntil = performance.now() + 2200;
    },
    // Walks to a spot and resolves on arrival. With reduced motion the pet is placed there.
    goTo(to) {
      const goal = clamp(to, 0, Math.max(0, innerWidth - size));
      if (arrived) { arrived(); arrived = null; }
      if (mode === 'drag' || mode === 'fall' || mode === 'land') return Promise.resolve();
      if (reducedMotion.matches || Math.abs(goal - x) < 6) {
        x = goal;
        stand(performance.now(), 1000);
        return Promise.resolve();
      }
      targetX = goal;
      direction = goal > x ? 1 : -1;
      mode = 'walk';
      return new Promise((resolve) => { arrived = resolve; });
    },
    pose(name, line) {
      standSprite = name;
      if (mode === 'idle' || mode === 'walk' || mode === 'sleep') stand(performance.now(), 3500);
      setBubble(line, { ms: 4200 });
    },
  };
}
