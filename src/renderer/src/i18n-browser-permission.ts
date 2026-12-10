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
};

export type BrowserPermissionDictionary = Record<keyof typeof browserPermissionEn, string>;
