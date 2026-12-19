/** Settings > Your own AI: local models (Ollama, LM Studio) and services with your own key. */
export const ownAiEn = {
  setOwnAi: "Your own AI",
  setDescOwnAi: "A model on this computer (Ollama, LM Studio) or any service with your own key.",
  ownAiIntro:
    "Coworkers can use a model running on this computer, or many other AI services (OpenRouter, Groq, DeepSeek and more), or your company's own server, with your own key. It runs through Sahkarmi's built-in OpenCode, with the same tools, approvals and permissions.",
  ownAiHowTo:
    "To use it: open a coworker's settings, choose OpenCode as the AI, then pick one of these models.",
  ownAiDetect: "Look for AI on this computer",
  ownAiDetecting: "Looking…",
  ownAiFoundNone: "No Ollama or LM Studio is running on this computer right now.",
  ownAiFound: "{name} is running here with {count} models.",
  ownAiAddFound: "Add it",
  ownAiAdd: "Add your own AI",
  ownAiOpen: "Add a local model or your own key",
  ownAiEditTitle: "Change this AI",
  ownAiKind: "Kind",
  ownAiKindOllama: "Ollama",
  ownAiKindLmStudio: "LM Studio",
  ownAiKindOther: "AI service (OpenAI, Claude, Gemini, DeepSeek…)",
  ownAiName: "Name (optional)",
  ownAiAddress: "Address",
  ownAiKey: "API key",
  ownAiKeyLocal: "Not needed for a model on this computer",
  ownAiKeyKeep: "Leave empty to keep the saved key",
  ownAiKeyClear: "Remove the saved key",
  ownAiModels: "Model names (one per line)",
  ownAiFindModels: "Find models",
  ownAiFindingModels: "Looking for models…",
  ownAiModelsFound: "{count} models found.",
  ownAiSave: "Save",
  ownAiCancel: "Cancel",
  ownAiEdit: "Change",
  ownAiDelete: "Delete",
  ownAiDeleteConfirm:
    "Remove this AI? Coworkers set to its models go back to OpenCode's default model.",
  ownAiEmpty: "None added yet.",
  ownAiKeySaved: "Key saved",
  ownAiModelCount: "{count} models",
  ownAiModelCountOne: "1 model",
  ownAiPrivacy:
    "Keys are locked with your computer's own encryption and given only to OpenCode. A key is only ever sent to a service on this computer or one using https://.",
  ownAiQuickTitle: "Paste a key. Sahkarmi finds the models.",
  ownAiQuickWhy:
    "Groq, OpenAI, Claude, Gemini, DeepSeek, OpenRouter and more: the key says which service it is. Sahkarmi finds the models, picks the strongest one, tests it and saves it.",
  ownAiQuickPlaceholder: "Paste your API key",
  ownAiQuickConnect: "Connect",
  ownAiQuickWorking: "Finding the best model…",
  ownAiQuickDone:
    "Connected to {name}. Best model picked: {model}. Coworkers set to OpenCode can use it now.",
  ownAiQuickUnknown:
    "This key's shape does not name a service. Choose the service below, or type the address.",
  ownAiQuickNoModel: "The service listed no model this key may use.",
};

export type OwnAiDictionary = Record<keyof typeof ownAiEn, string>;
