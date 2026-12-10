/** Routine offer after a good task, result to the phone, and the morning brief. */
export const habitEn = {
  offerTitle: "Want {name} to do this again by itself?",
  offerDaily: "Every day",
  offerWeekdays: "Mon to Fri",
  offerWeekly: "Every week",
  offerTime: "Time",
  offerPhone: "Send the result to my phone",
  offerPhoneHint: "Connect Telegram in Settings to get the result on your phone.",
  offerSave: "Repeat it",
  offerNotNow: "Not now",
  offerNever: "Don't offer again",
  offerDone: "Done. {name} will repeat this: {when}. Change it any time in Schedules.",
  offerFailed: "Could not save it. Try again, or set it up in Schedules.",
  schedulePhoneOn: "Result to phone: on",
  schedulePhoneOff: "Result to phone: off",
  briefMorning: "Good morning. Here is your brief",
  briefDay: "Your day so far",
  briefRan: "Ran since yesterday: {count}",
  briefFailed: "Did not finish: {count}",
  briefWaiting: "Waiting for your OK: {count}",
  briefNothing: "Nothing ran since yesterday.",
  briefNext: "Next: {title}, {time}",
  briefAnswer: "Answer now",
  briefSchedules: "See schedules",
  briefDismiss: "Got it",
};

export type HabitDictionary = Record<keyof typeof habitEn, string>;
