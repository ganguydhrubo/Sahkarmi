/** Settings > Your own AI: pick a company, paste only the key, and "Test key". */
export const ownAiPresetsEn = {
  ownAiCompany: "Company",
  ownAiModelList: "Models",
  ownAiKeyPaste: "Paste your key here",
  ownAiKeyDetected: "Recognised from the key: {name}.",
  ownAiKeyCouldBe: "This key could be from:",
  ownAiModelPick: "Choose a model",
  ownAiModelType: "Type a model name…",
  ownAiModelAdd: "Add",
  ownAiModelRemove: "Remove {name}",
  ownAiCompanyOther: "Other (type the address)",
  ownAiKeyWhere: "The company's own guide (keys and address):",
  ownAiKeyPickModel:
    "This company does not list its models. Type a model name from its guide, then test again.",
  ownAiTestKey: "Test key",
  ownAiTestingKey: "Testing…",
  ownAiKeyWorks: "The key works: the AI answered.",
  ownAiKeySmallPlan:
    "The key works, but this plan allows only {limit} tokens a minute; one coworker job needs about 25,000. Jobs will fail here: pick a bigger plan or another company.",
  ownAiKeyOk: "The key works ({count} models). Choose a model and test again to check the credit.",
  ownAiKeyWrong: "Wrong key: the company refused it. Copy the key again from their site.",
  ownAiKeyNoCredit: "The key is right, but the account has no credit or free allowance left.",
  ownAiKeyRegion: "The company does not serve your country or region with this key.",
  ownAiKeyModel: "The key works, but that model name is not available to it.",
  ownAiKeyBusy: "Too many requests right now. Wait a minute and test again.",
  ownAiKeyNetwork: "Could not reach the company. Check the internet connection.",
  ownAiKeyOther: "The company answered with error {status}.",
};

export type OwnAiPresetsDictionary = Record<keyof typeof ownAiPresetsEn, string>;
