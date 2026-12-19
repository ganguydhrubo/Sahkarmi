/** Settings > Your own AI: pick a company, paste only the key, and "Test key". */
export const ownAiPresetsEn = {
  ownAiCompany: "AI service",
  ownAiModelList: "Models",
  ownAiKeyPaste: "Paste your key here",
  ownAiKeyDetected: "Recognised from the key: {name}.",
  ownAiKeyCouldBe: "This key could be from:",
  ownAiModelPick: "Choose a model",
  ownAiModelType: "Type a model name…",
  ownAiModelAdd: "Add",
  ownAiModelRemove: "Remove {name}",
  ownAiCompanyOther: "Other (type the address)",
  ownAiKeyWhere: "The service's own guide (keys and address):",
  ownAiKeyPickModel:
    "This service does not list its models. Type a model name from its guide, then test again.",
  ownAiTestKey: "Test key",
  ownAiTestingKey: "Testing…",
  ownAiKeyWorks: "The key works: the AI answered.",
  ownAiKeySmallPlan:
    "The key works, but this plan is too small for a coworker's task. Pick a bigger plan or another service.",
  ownAiKeyOk: "The key works ({count} models). Choose a model and test again to check the credit.",
  ownAiKeyWrong: "This key was not accepted. Copy it again from the service's site.",
  ownAiKeyNoCredit: "The key is right, but the account has no credit or free allowance left.",
  ownAiKeyRegion: "The service does not serve your country or region with this key.",
  ownAiKeyModel: "The key works, but that model name is not available to it.",
  ownAiKeyBusy: "Too many requests right now. Wait a minute and test again.",
  ownAiKeyNetwork: "Could not reach the service. Check the internet connection.",
  ownAiKeyOther: "The service answered with error {status}.",
};

export type OwnAiPresetsDictionary = Record<keyof typeof ownAiPresetsEn, string>;
