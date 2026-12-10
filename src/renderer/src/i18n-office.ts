/** The pixel Office: the screen, its settings and its help line, in all 17 languages. */
export const officeEn = {
  navOffice: "Office",
  officeIntro:
    "Your team at their desks. Click a coworker for a quick look: what they are doing, OK or No for a request, a short message. Anyone at the counter is waiting for your OK.",
  officeCanvasLabel: "Pixel office with {count} coworkers",
  officeListLabel: "Coworkers in the office",
  officeStateWorking: "Working",
  officeStateIdle: "Resting",
  officeStateWaiting: "Waiting for your OK",
  officeStateError: "Stuck, needs a look",
  officeStateTalking: "Talking to a coworker",
  officeEmpty: "No coworkers yet. Add one and a desk appears here.",
  officeCrashTitle: "Could not draw the office",
  officeCrashBody: "Everything else in Sahkarmi keeps working.",
  officeRetry: "Try again",
  officeDoneToday: "Done today: {count}",
  officeFinishedNote: "{name} finished a task",
  officeLegendWorking: "{count} working",
  officeLegendWaiting: "{count} waiting for you",
  officeLegendIdle: "{count} resting",
  officeCard: "Office",
  showOfficeLabel: "Show office",
  showOfficeHint: "The Office screen in the menu and in search. Off hides it completely.",
  officeMotionLabel: "Less movement in the office",
  officeMotionHint:
    "Nobody walks; small signs show who works, waits or rests. Always on when your computer asks for less motion.",
  screenOffice:
    "A picture of your team. A working coworker types, a resting one sleeps, and one who needs your OK stands at the counter with a bell. Click anyone for a quick look: see the work, answer a request or send a short message without leaving the Office.",
  officePreviewLabel: "A small live preview of the pixel office",
  officePeekLabel: "Quick look at {name}",
  officePeekClose: "Close",
  officePeekMessage: "Message {name}…",
  officePeekSend: "Send",
  officePeekSent: "Sent. {name} has it.",
  officePeekSendFailed: "Not sent. Open the full chat and try again.",
  officePeekOpenChat: "Open full chat",
  workSwitchLabel: "Switch view: Office, Board or Workflows",
  officeWhiteboardOpen: "Open the Board",
};

export type OfficeDictionary = Record<keyof typeof officeEn, string>;
