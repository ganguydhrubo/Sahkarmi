/** The chat's right-hand Inspector: Browser · Coworker · Files · Schedule. */
export const inspectorEn = {
  inspectorTabsLabel: "Coworker panel",
  inspectorSchedule: "Schedule",
  inspectorFilesHint:
    "Files every coworker can use. {name} also keeps its own work in its own folder.",
  inspectorOpenFolder: "Open {name}'s folder",
  inspectorScheduleHint: "Tasks {name} runs by itself, on a timetable.",
  inspectorNewSchedule: "Set up a new schedule",
  cmdInspectorFiles: "Files for this chat",
  cmdInspectorSchedule: "This coworker's schedules",
  inspectorFiles: "Files",
};

export type InspectorDictionary = Record<keyof typeof inspectorEn, string>;
