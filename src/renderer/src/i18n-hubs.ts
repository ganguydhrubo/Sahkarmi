/** The Simple rail's hubs: places that group the screens as tabs. */
export const hubsEn = {
  hubWork: "Work",
  hubAutomate: "Automate",
  hubLibrary: "Library",
  hubInsights: "Insights",
  hubTabsLabel: "Places in {hub}",
  setGroupAi: "AI",
  setGroupTools: "Tools",
};

export type HubsDictionary = Record<keyof typeof hubsEn, string>;
