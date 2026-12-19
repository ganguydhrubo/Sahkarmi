/** Home's "Today" shelf: what happened, what waits for the owner, warnings and what is new. */
export const todayEn = {
  todayTitle: "Today",
  todayShow: "Show ({count})",
  todayHide: "Hide",
  todayRunsDone: "{done} tasks finished since you last looked",
  todayRunsDoneOne: "1 task finished since you last looked",
  todayRunsFailed: "{failed} tasks did not finish since you last looked",
  todayRunsMixed: "{done} tasks finished and {failed} did not since you last looked",
  todayOpen: "Open",
  todayWhatsNew: "New in Sahkarmi {version}",
  todayGotIt: "Got it",
};

export type TodayDictionary = Record<keyof typeof todayEn, string>;
