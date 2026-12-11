/** A web page asking the owner for the microphone, camera, screen or notifications. */
export const browserPermissionEn = {
  bpLabel: "A page is asking for permission",
  bpWants: "{site} wants to use your",
  bpFromCoworker: "Asked while {name} was working on this page.",
  bpMicrophone: "Microphone",
  bpCamera: "Camera",
  bpScreen: "Screen",
  bpNotifications: "Notifications",
  bpHint: "Calls and meetings need this. Nothing is used until you say yes.",
  bpAllowOnce: "Allow this time",
  bpAllowAlways: "Always allow on this site",
  bpBlock: "Block",
  bpNoticeTitle: "{site} is asking to use your {kinds}",
  bpNoticeBody:
    "Open Sahkarmi and press Allow this time or Block. Nothing is used until you say yes.",
};

export type BrowserPermissionDictionary = Record<keyof typeof browserPermissionEn, string>;
