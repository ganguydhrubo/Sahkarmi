// One source for release facts and the two comparisons affected by 0.42.
import { pages } from "./site-answers.mjs";

export function releaseCopy(version) {
  const parts = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!parts) throw Error("Unexpected release version");
  const current = +parts[1] > 0 || +parts[2] >= 42;
  // Open Dive was in 0.42 only: 0.43 took it out of the app (src/shared/open-dive.ts).
  const openDive = +parts[1] === 0 && +parts[2] === 42;
  const facts = [
    ["Sahkarmi", "AI coworkers for files, websites and desktop apps."],
    [
      "Made by",
      '<a href="https://www.linkedin.com/in/dhrubojyoti-gangopadhyay/">Dhrubojyoti Gangopadhyay</a>',
    ],
    ["Free AI built in", '<a href="/pricing.html">Free and open source.</a>'],
    ["17 interface languages", "Windows 10 or 11 and macOS 12 or later."],
    [
      "Latest version: <span data-release-version>" + version + "</span>",
      current
        ? "A calmer look. Sahkarmi sets itself for your computer’s memory."
        : "No Sahkarmi account required.",
    ],
    [
      "Get Sahkarmi",
      '<a href="https://apps.microsoft.com/detail/9PD6BP3NGVST">Microsoft Store</a>, <a href="https://github.com/ganguydhrubo/Sahkarmi/releases/latest">GitHub Releases</a> or <a href="/download.html">Mac download</a>.',
    ],
  ];
  if (current) {
    if (openDive) facts[0][1] += " With Open Dive, talk to a coworker while it sees your screen.";
    facts[2][1] += " You can connect Meta Muse.";
  }
  const block =
    '<section class="search-facts" aria-label="Facts about Sahkarmi"><h2>Facts about Sahkarmi</h2><ul>' +
    facts
      .map(([title, line]) => "<li><strong>" + title + "</strong> " + line + "</li>")
      .join("\n") +
    "</ul></section>";
  const plain = block
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .replace(/ ([,.])/g, "$1")
    .trim();
  const answers = new Map(pages);
  const dive = openDive
    ? "With Open Dive, talk to a coworker while it sees your screen."
    : "Give a coworker a task, then review its work before it sends or publishes anything.";
  const muse = current
    ? "You can connect Meta Muse with an API key or run the local model. Meta Muse sign-in is in beta."
    : "Choose a free built-in model, connect an AI plan or run a local model.";
  function render(name, html) {
    if (name === "llms.txt") return html.replace(/^Facts about Sahkarmi.*$/m, plain);
    if (name === "index.html" || name === "download.html") {
      const pattern = /<section class="search-facts"[\s\S]*?<\/section>/;
      if (!pattern.test(html)) throw Error("Missing facts in " + name);
      return html.replace(pattern, block);
    }
    if (name === "computer-use.html" || name === "compare/meta-muse-alternative.html") {
      const computer = name === "computer-use.html";
      const answer = answers.get("/" + name) + (current ? " " + (computer ? dive : muse) : "");
      html = html.replace(
        /<p class="search-answer">.*?<\/p>/,
        '<p class="search-answer">' + answer + "</p>",
      );
      html = html.replace(
        /<span data-feature="(screen|model)">.*?<\/span>/g,
        (_, key) =>
          '<span data-feature="' + key + '">' + (key === "screen" ? dive : muse) + "</span>",
      );
    }
    return html;
  }
  return { render, block, plain };
}
