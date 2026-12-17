/** Settings › Permissions: which engine moves the mouse when a coworker controls this PC. */
export const handsOnEn = {
  hoEngineTitle: "PC control engine",
  hoStandard: "Standard",
  hoHandsOn: "Sahkarmi Hands-on (beta)",
  hoGet: "Get it ({size})",
  hoGetting: "Downloading… {percent}%",
  hoRemove: "Remove Hands-on",
  hoHint:
    "Hands-on clicks, drags and scrolls with a small bar on your screen. Move your mouse to take over; press Esc twice to stop. Typing and keys stay with Standard.",
  // Sahkarmi Hands-on Live: talk with a coworker while it sees your screen.
  lvLive: "Live",
  lvTitle: "Sahkarmi Hands-on Live",
};

export type HandsOnDictionary = Record<keyof typeof handsOnEn, string>;
