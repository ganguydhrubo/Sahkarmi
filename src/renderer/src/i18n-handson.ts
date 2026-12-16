/** Settings › Permissions: which engine moves the mouse when a coworker controls this PC. */
export const handsOnEn = {
  hoEngineTitle: "PC control engine",
  hoStandard: "Standard",
  hoHandsOn: "Sahkarmi Hands-on (beta)",
  hoHint:
    "Hands-on clicks, drags and scrolls with a small bar on your screen. Move your mouse to take over; press Esc twice to stop. Typing and keys stay with Standard.",
};

export type HandsOnDictionary = Record<keyof typeof handsOnEn, string>;
