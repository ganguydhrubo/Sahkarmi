/** Settings › Permissions: which engine moves the mouse when a coworker controls this PC. */
export const handsOnEn = {
  hoEngineTitle: "PC control engine",
  hoStandard: "Standard",
  hoHandsOn: "Sahkarmi Hands-on (beta)",
  hoHint:
    "Hands-on clicks, drags and scrolls with a small bar on your screen. Move your mouse to take over; press Esc twice to stop. Typing and keys stay with Standard.",
  // Sahkarmi Hands-on Live: talk with a coworker while it sees your screen.
  lvLive: "Live",
  lvTitle: "Sahkarmi Hands-on Live",
  lvStart: "Start Live",
  lvStop: "Stop Live",
  lvClose: "Close",
  lvPreparing: "Getting ready…",
  lvListening: "Listening",
  lvHearing: "Hearing you",
  lvThinking: "Working on it",
  lvSpeaking: "Speaking — talk to interrupt",
  lvScreen: "Sharing your screen with {name}",
  lvHint:
    "Talk or type. Speak at any time to interrupt or correct. Your screen goes to {name} only while Live is on, with each thing you say.",
  lvNeedVoice:
    "Live listens on this computer. Download the voice model for {language} once ({size}); nothing is sent anywhere to hear you.",
  lvDownload: "Download",
  lvDownloading: "Downloading {percent}%",
  lvSpeakReplies: "Speak replies",
  lvMicProblem: "Sahkarmi could not use the microphone: {reason}",
  lvListenIn: "Listen in",
  lvManyLanguages: "Many languages",
  lvSpeechLanguage: "Language",
  lvEngine: "AI",
  lvEngineLocal: "On this computer (free)",
  lvEngineKey: "{provider} · {name} (your key)",
  lvSeveral: "Several requests wait: tap one.",
  lvDetect: "Detect automatically",
  lvReplyNone: "No spoken voice for {language} yet; replies stay as text.",
  lvReplyGet: "Download the spoken voice for {language} ({size})",
  lvAuthorizing: "Waiting for your OK to use this PC — say “yes” or press Allow on the card.",
  lvApprovedVoice: "Approved by voice",
  lvDeclinedVoice: "Declined by voice",
};

export type HandsOnDictionary = Record<keyof typeof handsOnEn, string>;
