// The inline alias also works when the browser skips scripts.
function followScreenTaskLink() {
  if (location.hash !== "#skydive") return;
  const section = document.getElementById("sahkarmi-screen-tasks");
  history.replaceState(history.state, "", "#" + section.id);
  section.scrollIntoView({block:"start"});
}
addEventListener("hashchange",followScreenTaskLink);
followScreenTaskLink();
