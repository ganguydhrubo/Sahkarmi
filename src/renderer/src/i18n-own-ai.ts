/** Settings > Your own AI: local models (Ollama, LM Studio) and services with your own key. */
export const ownAiEn = {
  setOwnAi: "Your own AI",
  setDescOwnAi: "A model on this PC (Ollama, LM Studio) or any service with your own key.",
  ownAiIntro:
    "Coworkers can use a model running on this PC, or any OpenAI-compatible service (OpenRouter, Groq, DeepSeek, Together, your company's server) with your own key. It runs through Sahkarmi's built-in OpenCode, with the same tools, approvals and permissions.",
  ownAiHowTo:
    "To use it: open a coworker's settings, choose OpenCode as the AI, then pick one of these models.",
  ownAiDetect: "Look for AI on this PC",
  ownAiDetecting: "Looking…",
  ownAiFoundNone: "No Ollama or LM Studio is running on this PC right now.",
  ownAiFound: "{name} is running here with {count} models.",
  ownAiAddFound: "Add it",
  ownAiAdd: "Add your own AI",
  ownAiOpen: "Add a local model or your own key",
  ownAiEditTitle: "Change this AI",
  ownAiKind: "Kind",
  ownAiKindOllama: "Ollama",
  ownAiKindLmStudio: "LM Studio",
  ownAiKindOther: "AI company (OpenAI, Claude, Gemini, DeepSeek…)",
  ownAiName: "Name (optional)",
  ownAiAddress: "Address",
  ownAiKey: "API key",
  ownAiKeyLocal: "Not needed for a model on this PC",
  ownAiKeyKeep: "Leave empty to keep the saved key",
  ownAiKeyClear: "Remove the saved key",
  ownAiModels: "Model names (one per line)",
  ownAiFindModels: "Find models",
  ownAiFindingModels: "Asking…",
  ownAiModelsFound: "{count} models found.",
  ownAiSave: "Save",
  ownAiCancel: "Cancel",
  ownAiEdit: "Change",
  ownAiDelete: "Delete",
  ownAiDeleteConfirm:
    "Remove this AI? Coworkers set to its models go back to OpenCode's default model.",
  ownAiEmpty: "None added yet.",
  ownAiKeySaved: "key saved",
  ownAiModelCount: "{count} models",
  ownAiPrivacy:
    "Keys are locked with Windows' own encryption and given only to OpenCode. A key is only ever sent to a service on this PC or one using https://.",
  ownAiQuickTitle: "Paste a key. Sahkarmi does the rest.",
  ownAiQuickWhy:
    "Groq, OpenAI, Claude, Gemini, DeepSeek, OpenRouter and more: the key says which company it is. Sahkarmi finds the models, picks the strongest one, tests it and saves it.",
  ownAiQuickPlaceholder: "Paste your API key",
  ownAiQuickConnect: "Connect",
  ownAiQuickWorking: "Finding the best model…",
  ownAiQuickDone:
    "Connected to {name}. Best model picked: {model}. Coworkers set to OpenCode can use it now.",
  ownAiQuickUnknown:
    "This key's shape does not name a company. Choose the company below, or type the address.",
  ownAiQuickNoModel: "The company listed no model this key may use.",
};

export type OwnAiDictionary = Record<keyof typeof ownAiEn, string>;
