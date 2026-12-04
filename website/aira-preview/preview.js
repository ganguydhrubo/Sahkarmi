// Aira app preview for the website. Everything here is a scripted sample: no AI runs, nothing is
// sent anywhere and nothing can touch a phone. The steps show how the real app works.
(() => {
  const $ = (id) => document.getElementById(id);
  const app = $("app");
  const thread = $("thread");
  const home = $("home");
  const chat = $("chat");
  const input = $("input");
  const send = $("send");
  const quick = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait = (ms) => new Promise((done) => setTimeout(done, quick ? 60 : ms));
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  let busy = false;

  // ---------- Clock, date, greeting
  const now = new Date();
  $("clock").textContent = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).replace(/\s?[AP]M/i, "");
  $("today").textContent = now.toLocaleDateString("en", { weekday: "short", month: "short", day: "numeric" });
  const hour = now.getHours();
  $("greeting").textContent = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  // ---------- Sample data
  const MODELS = ["OpenAI", "Anthropic", "Gemini", "xAI", "Groq", "Mistral", "OpenRouter", "Ollama (on your network)", "LM Studio"];
  let model = "Sample model";
  const tasks = [
    { title: "Morning news summary", when: "Every day at 8:00" },
    { title: "Send the weekly report to the team", when: "Every Friday at 17:00" },
  ];
  const memory = [
    { title: "Reply language", text: "Answer in simple English." },
    { title: "Navigation", text: "Avoid toll roads when planning a route." },
    { title: "Reports", text: "Keep summaries to five lines." },
  ];
  const history = [
    { title: "Book a table for Saturday", last: "Done. Table for four at 8:00 PM." },
    { title: "Compare two phone plans", last: "Plan B is cheaper by ₹120 a month." },
  ];

  // What each sample job does: the app it opens on the hidden screen, its steps and its answer.
  const JOBS = {
    news: {
      ask: "Search today's tech news",
      app: "Browser",
      steps: ["Opens the built-in browser on a hidden screen", "Searches for today's tech news", "Reads the top three pages", "Writes a short summary"],
      answer: "Here are three headlines from the pages I read, each with its link. In the real app the links open in Aira's browser.",
    },
    dark: {
      ask: "Turn on dark mode",
      app: "Settings",
      steps: ["Opens phone Settings on a hidden screen", "Finds Display", "Turns on Dark theme"],
      answer: "Dark mode is on.",
      after: () => setTheme("dark"),
    },
    route: {
      ask: "Route to a charger, no tolls",
      app: "Maps",
      steps: ["Opens Maps on a hidden screen", "Searches for the nearest charger", "Sets the route to avoid tolls", "Remembers: you prefer no tolls"],
      answer: "The nearest charger is 3.2 km away, 9 minutes, no tolls. The route is ready in Maps.",
      after: () => remember("Navigation", "Avoid toll roads when planning a route."),
    },
    photo: {
      ask: "Open the camera and take a photo",
      app: "Camera",
      steps: ["Opens Camera", "Waits for focus", "Takes the photo", "Saves it to your gallery"],
      answer: "Photo taken and saved to your gallery.",
    },
    shot: {
      ask: "Find my most recent screenshot",
      app: "Photos",
      steps: ["Opens Photos on a hidden screen", "Goes to the Screenshots album", "Picks the newest one"],
      answer: "Found it: a screenshot from today. I can share it into a chat or read the text in it.",
    },
    remind: {
      ask: "Remind me at 9 tomorrow",
      app: "Aira",
      steps: ["Understands the time: tomorrow, 9:00", "Saves a scheduled task"],
      answer: "Done. I will remind you tomorrow at 9:00. You can see it in Settings › Scheduled tasks.",
      after: () => {
        tasks.unshift({ title: "Reminder", when: "Tomorrow at 9:00" });
        drawTasks();
      },
    },
    star: {
      ask: "Star the Aira project on GitHub",
      app: "Browser",
      steps: ["Opens github.com/ganguydhrubo/Aira in the built-in browser", "Finds the Star button", "Asks you before it clicks"],
      answer: "I am ready to star the project. In the real app I ask first for anything that acts on your account.",
    },
  };
  const pick = (text) => {
    const t = text.toLowerCase();
    if (/dark/.test(t)) return JOBS.dark;
    if (/light mode|light theme/.test(t)) return { ...JOBS.dark, ask: text, steps: ["Opens phone Settings on a hidden screen", "Finds Display", "Turns off Dark theme"], answer: "Light mode is on.", after: () => setTheme("light") };
    if (/remind|tomorrow|every /.test(t)) return { ...JOBS.remind, ask: text };
    if (/news|search|find out|look up/.test(t)) return { ...JOBS.news, ask: text };
    if (/photo|camera|picture/.test(t)) return { ...JOBS.photo, ask: text };
    if (/screenshot/.test(t)) return { ...JOBS.shot, ask: text };
    if (/route|map|charger|navigate/.test(t)) return { ...JOBS.route, ask: text };
    if (/star|github/.test(t)) return { ...JOBS.star, ask: text };
    return {
      ask: text,
      app: "Your apps",
      steps: ["Reads your request", "Picks the app it needs", "Works on a hidden screen, step by step"],
      answer: "In the real app I would now do this on your phone and tell you when it is done. This page is only a preview.",
    };
  };

  // ---------- Chat
  const toBottom = () => {
    chat.scrollTop = chat.scrollHeight;
  };
  const say = (cls, text) => {
    const node = el("div", `msg ${cls}`, text);
    thread.append(node);
    toBottom();
    return node;
  };
  const openThread = () => {
    if (!thread.hidden) return;
    home.hidden = true;
    thread.hidden = false;
    thread.append(el("div", "time", now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })));
  };
  async function run(job) {
    if (busy) return;
    busy = true;
    openThread();
    say("me", job.ask);
    await wait(500);
    const card = el("div", "run");
    const left = el("div");
    const title = el("p", "run-title");
    title.append(el("i"), document.createTextNode("Working on a hidden screen"));
    const list = el("ol");
    left.append(title, list);
    const mini = el("div", "mini");
    mini.dataset.app = job.app;
    mini.append(el("b"), el("b"), el("b"), el("b"), el("u"));
    const right = el("div");
    right.append(mini, el("p", "mini-label", "Background screen"));
    card.append(left, right);
    thread.append(card);
    toBottom();
    for (const step of job.steps) {
      const item = el("li", "", step);
      list.append(item);
      toBottom();
      await wait(1100);
      item.classList.add("ok");
    }
    card.classList.add("done");
    title.lastChild.textContent = "Done";
    await wait(350);
    job.after?.();
    say("aira", job.answer);
    if (!thread.dataset.noted) {
      thread.dataset.noted = "1";
      say("note", "Preview only: sample steps, no AI runs here. Download Aira to do this for real.");
    }
    busy = false;
  }
  const grow = () => {
    input.style.height = "auto";
    input.style.height = `${Math.min(input.scrollHeight, 76)}px`;
    send.disabled = !input.value.trim();
  };
  input.addEventListener("input", grow);
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      $("form").requestSubmit();
    }
  });
  $("form").addEventListener("submit", (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text || busy) return;
    input.value = "";
    grow();
    void run(pick(text));
  });

  // ---------- Screens
  const sheets = [...document.querySelectorAll(".sheet")];
  const stack = [];
  const show = (name) => {
    const target = $(`screen-${name}`);
    if (!target) return;
    target.hidden = false;
    stack.push(target);
  };
  const back = () => {
    const top = stack.pop();
    if (top) top.hidden = true;
  };
  const closeAll = () => {
    for (const sheet of sheets) sheet.hidden = true;
    stack.length = 0;
    $("drawer").hidden = true;
  };
  let toastTimer = 0;
  const toast = (text) => {
    const node = $("toast");
    node.textContent = text;
    node.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      node.hidden = true;
    }, 3200);
  };
  function setTheme(theme) {
    app.dataset.theme = theme;
    $("set-theme").textContent = theme === "dark" ? "Dark" : "Light";
  }
  function remember(title, text) {
    if (!memory.some((item) => item.title === title)) memory.unshift({ title, text });
    drawMemory();
  }
  function drawTasks() {
    $("tasks").replaceChildren(
      ...tasks.map((task) => {
        const card = el("article");
        card.append(el("b", "", task.title), el("span", "", task.when));
        return card;
      }),
    );
    $("set-tasks").textContent = String(tasks.length);
  }
  function drawMemory() {
    $("memory").replaceChildren(
      ...memory.map((item) => {
        const card = el("article");
        card.append(el("b", "", item.title), el("span", "", item.text));
        return card;
      }),
    );
    $("set-memory").textContent = String(memory.length);
  }
  function drawModels() {
    $("models").replaceChildren(
      ...MODELS.map((name) => {
        const row = el("button", name === model ? "on" : "");
        row.type = "button";
        row.append(el("i", "g g-spark"), el("span", "", name), el("em"));
        row.addEventListener("click", () => {
          model = name;
          $("model-name").textContent = `Following · ${name}`;
          $("set-model").textContent = name;
          drawModels();
          toast(`In the app you would now add your ${name.replace(/ \(.*/, "")} key or sign in.`);
        });
        return row;
      }),
    );
  }
  function drawChats() {
    $("chats").replaceChildren(
      ...history.map((item) => {
        const row = el("button", "row");
        row.type = "button";
        row.append(el("b", "", item.title), el("small", "", item.last));
        row.addEventListener("click", () => {
          closeAll();
          thread.replaceChildren();
          delete thread.dataset.noted;
          home.hidden = true;
          thread.hidden = false;
          thread.append(el("div", "time", "Yesterday"));
          say("me", item.title);
          say("aira", item.last);
        });
        return row;
      }),
    );
  }
  let wizardStep = 0;
  const wizardItems = [...document.querySelectorAll("#wizard li")];
  const drawWizard = () => {
    wizardItems.forEach((item, index) => {
      item.classList.toggle("on", index <= wizardStep);
      item.classList.toggle("ok", index < wizardStep || wizardStep === wizardItems.length - 1);
    });
    const done = wizardStep === wizardItems.length - 1;
    $("wizard-next").textContent = done ? "Back to Settings" : "Next step";
    if (done) {
      $("set-control").textContent = "Ready";
      $("set-control").className = "ok";
      $("control-notice").hidden = true;
    }
  };
  $("wizard-next").addEventListener("click", () => {
    if (wizardStep === wizardItems.length - 1) back();
    else {
      wizardStep += 1;
      drawWizard();
    }
  });

  let paused = false;
  document.addEventListener("click", (event) => {
    const target = event.target.closest("button");
    if (!target) return;
    if (target.dataset.task) void run(JOBS[target.dataset.task]);
    else if (target.dataset.open === "drawer") $("drawer").hidden = false;
    else if (target.dataset.open) show(target.dataset.open);
    else if ("back" in target.dataset) back();
    else if ("closeDrawer" in target.dataset) $("drawer").hidden = true;
    else if (target.dataset.info) toast(target.dataset.info);
    else if (target.dataset.toggle === "theme") setTheme(app.dataset.theme === "dark" ? "light" : "dark");
    else if (target.dataset.toggle === "pause") {
      paused = !paused;
      $("set-pause").textContent = paused ? "On" : "Off";
      toast(paused ? "Aira is paused. No task runs until you resume." : "Aira is running again.");
    } else if (target.dataset.action === "new") {
      closeAll();
      thread.replaceChildren();
      delete thread.dataset.noted;
      thread.hidden = true;
      home.hidden = false;
    } else if (target.dataset.action === "call") toast("In the app this starts a voice call with Aira: you talk, it works.");
    else if (target.dataset.action === "mic") toast("In the app, hold here to talk. You can edit the words before sending.");
    else if (target.dataset.action === "attach") toast("In the app you can add photos and files for Aira to work on.");
  });

  // The website can ask the preview to run a job or open a screen (same site only).
  addEventListener("message", (event) => {
    if (event.origin !== location.origin) return;
    const data = event.data ?? {};
    if (data.job && JOBS[data.job]) {
      closeAll();
      void run(JOBS[data.job]);
    } else if (data.open) {
      closeAll();
      show(data.open);
    } else if (data.theme) setTheme(data.theme);
  });

  if (new URLSearchParams(location.search).get("theme") === "dark") setTheme("dark");
  drawTasks();
  drawMemory();
  drawModels();
  drawChats();
  drawWizard();
})();
