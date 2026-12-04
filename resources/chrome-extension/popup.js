const stateEl = document.getElementById("state");
const codeEl = document.getElementById("code");
const saveEl = document.getElementById("save");

const MESSAGES = {
  linked: ["Linked to Sahkarmi", "ok"],
  "no-code": ["Not linked yet", "wait"],
  code: ["That code did not match. Check Settings › My Chrome.", "wait"],
  app: ["Waiting for the Sahkarmi app (open it, and turn My Chrome on).", "wait"],
};

async function show() {
  const { state, problem } = await chrome.storage.session.get(["state", "problem"]);
  const key = state === "linked" ? "linked" : problem || "app";
  const [text, tone] = MESSAGES[key] ?? MESSAGES.app;
  stateEl.textContent = text;
  stateEl.className = `state ${tone}`;
}

saveEl.addEventListener("click", async () => {
  const code = codeEl.value.trim().toUpperCase();
  if (!/^[A-Z2-9]{8}$/.test(code)) {
    stateEl.textContent = "The code has 8 letters and numbers.";
    stateEl.className = "state wait";
    return;
  }
  await chrome.storage.local.set({ code });
  codeEl.value = "";
  await chrome.runtime.sendMessage({ type: "connect-now" }).catch(() => undefined);
  await show();
});

chrome.storage.onChanged.addListener((_changes, area) => {
  if (area === "session") void show();
});
void show();
