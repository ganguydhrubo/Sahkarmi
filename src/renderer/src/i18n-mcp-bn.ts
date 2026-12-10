/** mcpBn: the Bengali text for i18n-mcp.ts, loaded only with Bengali. */
import type { McpDictionary } from "./i18n-mcp";

export const mcpBn: McpDictionary = {
  mcpxRecheck: "আবার দেখুন",
  mcpxRecheckHint:
    "এইমাত্র কিছু ইনস্টল করেছেন? আবার দেখুন চাপুন: Sahkarmi Windows-এর PATH আবার পড়ে, রিস্টার্ট লাগে না।",
  mcpxProblemPlaceholder:
    'এটি একটি টেমপ্লেট: "{token}"-এর জায়গায় আসল মান দিন (যেমন যে ফোল্ডারে সার্ভারটি আছে), তারপর চালু করুন।',
  mcpxProblemPlaceholderKey:
    'এটি একটি টেমপ্লেট: {key}-এ এখনও "{token}" লেখা। সার্ভারটি বদলে আসল মান দিন।',
  mcpxProblemMissingCommand:
    'Windows এই পিসিতে "{command}" খুঁজে পাচ্ছে না, তাই সহকর্মীরা এই সার্ভারের টুল পাবে না। এটি ইনস্টল করুন, বা সার্ভার বদলে পুরো পাথ দিন, তারপর আবার দেখুন চাপুন।',
  mcpxProblemStoreStub:
    '"{command}" শুধু Microsoft Store-এর শর্টকাট, আসল Python নয়। Python 3.11 ইনস্টল করুন, তারপর আবার দেখুন চাপুন।',
  mcpxProblemMissingFolder: 'ফোল্ডার "{path}" নেই। সার্ভার বদলে সেই ফোল্ডার দিন যেখানে সার্ভারটি সত্যিই আছে।',
  mcpxProblemMissingFile: 'ফাইল "{path}" নেই। ফোল্ডারটি দেখুন, বা আগে সার্ভারটি ডাউনলোড করুন।',
  mcpxProblemMissingEnv: "এই সার্ভারের {name} দরকার। সার্ভার বদলে এটি যোগ করুন।",
  mcpxGetIt: "ডাউনলোড পেজ",
  mcpxTest: "সার্ভার পরীক্ষা",
  mcpxTesting: "পরীক্ষা চলছে… প্রথমবার ডাউনলোডের জন্য এক মিনিট পর্যন্ত লাগতে পারে।",
  mcpxTestOk: "চলছে: {count}টি টুল ({names})।",
  mcpxTestOkNone: "এটি চালু হয়, কিন্তু কোনো টুল দেয় না।",
  mcpxTestFailed: "পরীক্ষা ব্যর্থ: {reason}",
  mcpxLastChecked: "{time}-এ দেখা হয়েছে",
  mcpxNeedsTest: "নতুন সার্ভার: সার্ভার পরীক্ষা চাপুন। পরীক্ষা পাস হলে চালু করতে পারবেন।",
  mcpxShowDetails: "সার্ভার যা লিখেছে",
  mcpxTools: "টুল",
  mcpxDiag_commandNotFound:
    "প্রোগ্রামটি চালু করা গেল না: এটি ইনস্টল নেই বা PATH-এ নেই। ইনস্টল করে আবার দেখুন চাপুন।",
  mcpxDiag_storeStub: "Windows Python-এর বদলে Microsoft Store খুলেছে: কোনো আসল Python ইনস্টল নেই।",
  mcpxDiag_moduleMissing: "সার্ভার চালু হয়েছে কিন্তু তার অংশগুলো নেই (ইনস্টল হয়নি, বা ভুল ফোল্ডারে চালু হয়েছে)।",
  mcpxDiag_notMcp:
    "এই প্রোগ্রামটি একটি ওয়েব অ্যাপ বা API, MCP সার্ভার নয়: উত্তর দেওয়ার বদলে এটি একটি ওয়েব ঠিকানা খুলেছে। এটিকে স্কিল হিসেবে ব্যবহার করুন।",
  mcpxDiag_noReply:
    "প্রোগ্রাম চালু হয়েছে কিন্তু কখনও MCP সার্ভারের মতো উত্তর দেয়নি। হয়তো এটি MCP সার্ভার নয়, বা কিছুর অপেক্ষায় আছে।",
  mcpxDiag_stdoutNoise:
    "সার্ভার MCP বার্তার জায়গায় সাধারণ লেখা লেখে। --quiet বা stdio বিকল্প খুঁজুন, বা এর লেখককে জানান।",
  mcpxDiag_auth: "সার্ভার বলছে কী বা টোকেন নেই বা ভুল। সার্ভার বদলে এটি দেখুন।",
  mcpxDiag_portInUse:
    "সার্ভার এমন নেটওয়ার্ক পোর্ট খুলতে চায় যা আগে থেকেই ব্যবহৃত, সাধারণত কারণ আরেকটি কপি চলছে। শেয়ার্ড চালু করুন যাতে একটিই কপি চলে।",
  mcpxDiag_firstRunTimeout:
    "প্রথমবার এটি সম্ভবত তখনও ডাউনলোড হচ্ছিল। আবার চেষ্টা করুন এবং একটু বেশি অপেক্ষা করুন।",
  mcpxDiag_pathNotFound: "সেটিংসে থাকা কোনো ফোল্ডার বা ফাইল নেই। সার্ভারটি বদলান।",
  mcpxDiag_buildTools:
    "এর জন্য বিল্ড টুল (C++ বা Rust কম্পাইলার) লাগে যা Sahkarmi ইনস্টল করবে না। তৈরি প্যাকেজ বা অন্য সার্ভার বেছে নিন।",
  mcpxDiag_pythonVersion: "এর জন্য অন্য Python সংস্করণ লাগে (3.11 সবচেয়ে নিরাপদ)।",
  mcpxDiag_exited: "সার্ভার চালু হয়েই বন্ধ হয়ে গেছে। এটি যা লিখেছে তা নিচে আছে।",
  mcpxDiag_unknown: "কিছু ভুল হয়েছে। সার্ভার যা লিখেছে তা নিচে আছে।",
  mcpxFix_edit: "সার্ভার বদলান",
  mcpxFix_recheck: "আবার দেখুন",
  mcpxFix_retryLong: "আবার চেষ্টা (বেশি অপেক্ষা)",
  mcpxFix_installUv: "আমার জন্য uv ইনস্টল করুন",
  mcpxFix_installNode: "আমার জন্য Node.js ইনস্টল করুন",
  mcpxFix_installPython: "আমার জন্য Python 3.11 ইনস্টল করুন",
  mcpxFix_reinstall: "আবার ইনস্টল করুন",
  mcpxFix_skillRoute: "অন্যভাবে ব্যবহার করুন",
  mcpxFix_shared: "সবার জন্য একটি কপি চালান",
  mcpxCoworkers: "সহকর্মী",
  mcpxAllCoworkers: "সব সহকর্মী",
  mcpxSomeCoworkers: "{count} জন সহকর্মী",
  mcpxChooseCoworkers: "কোন সহকর্মীরা এই সার্ভার পাবে",
  mcpxCwd: "যে ফোল্ডারে চালু হবে (ঐচ্ছিক)",
  mcpxConflict: "{names} আগে থেকেই আছে। পেস্ট করা সার্ভার দিয়ে বদলে দেবেন?",
  mcpxReplace: "বদলান",
  mcpxKeep: "আমারটা রাখুন",
  mcpxKindStdio: "এটি একটি MCP সার্ভার: সহকর্মীরা এর টুল ব্যবহার করতে পারে।",
  mcpxKindHttp: "এটি ইন্টারনেটে চলা একটি MCP সার্ভার (একটি ওয়েব ঠিকানা)।",
  mcpxKindBuild: "এটি একটি MCP সার্ভার, তবে আগে এর সোর্স থেকে ইনস্টল করতে হবে।",
  mcpxKindNotMcp: "এটি MCP সার্ভার নয়।",
  mcpxKindUnknown: "Sahkarmi বুঝতে পারেনি এটি কী।",
  mcpxNotMcpCli: "এটি একটি প্রোগ্রাম যা টাইপ করা কমান্ড দিয়ে চালানো হয় (কমান্ড-লাইন টুল)।",
  mcpxNotMcpApi: "এটি আপনার পিসিতে নিজের ছোট ওয়েব সার্ভার (API) চালায়।",
  mcpxNotMcpWebapp: "এটি একটি অ্যাপ যা আপনার ওয়েব ব্রাউজারে খোলে।",
  mcpxNotMcpWhy:
    "সহকর্মীরা এটিকে MCP টুল হিসেবে যোগ করতে পারবে না, আর MCP সার্ভার হিসেবে যোগ করলে শুধু ব্যর্থ হবে। Sahkarmi এটি আপনার জন্য ইনস্টল করে একটি স্কিল লিখে দিতে পারে, যা সহকর্মীদের এটি চালাতে শেখাবে। প্রতিবার চালানোর আগে আপনার অনুমতি লাগবে।",
  mcpxUseAsSkill: "স্কিল হিসেবে ব্যবহার করুন (CLI)",
  mcpxHeavy:
    "এটি ভারী (ভিডিও, ভয়েস বা AI লাইব্রেরি)। একবারে একটিই কপি চালান: এটি 8 GB ল্যাপটপকে ধীর করে দিতে পারে।",
  mcpxEvidence: "Sahkarmi কীভাবে জানল",
  mcpxPinned: "কমিট {commit}-এ দেখা হয়েছে।",
  mcpxChooseWay: "কীভাবে চালাবেন বেছে নিন",
  mcpxCandidateTemplate: "এখনও টেমপ্লেট ({tokens}): এগুলো পূরণ করুন।",
  mcpxNeeds: "এই পিসিতে লাগবে: {tools}",
  mcpxRequired: "আবশ্যক",
  mcpxOptional: "ঐচ্ছিক",
  mcpxInstallForMe: "আমার জন্য ইনস্টল করুন…",
  mcpxAddCandidate: "যোগ করুন",
  mcpxAddedOff: "নতুন সার্ভার পরীক্ষা পাস না হওয়া পর্যন্ত বন্ধ থাকে। যোগ করার পরই Sahkarmi পরীক্ষা চালায়।",
  mcpxUnknownHint:
    "কোনো MCP সেটিং, প্যাকেজ ফাইল বা MCP কোড পাওয়া যায়নি। এর README-তে MCP JSON থাকলে উপরের বাক্সে পেস্ট করুন।",
  mcpxStep_downloadUv: "uv (Python প্যাকেজ ম্যানেজার) Sahkarmi-র টুল ফোল্ডারে ডাউনলোড করুন",
  mcpxStep_downloadNode: "Node.js (পোর্টেবল) Sahkarmi-র টুল ফোল্ডারে ডাউনলোড করুন",
  mcpxStep_pythonInstall: "Python-এর একটি নিজস্ব কপি নিন (আপনার সিস্টেম বদলাবে না)",
  mcpxStep_venv: "এর জন্য আলাদা Python এনভায়রনমেন্ট তৈরি করুন",
  mcpxStep_pip: "প্যাকেজ ইনস্টল করুন (নির্দিষ্ট ভার্সন)",
  mcpxStep_npm: "Node.js প্যাকেজটি তার নিজের ফোল্ডারে ইনস্টল করুন",
  mcpxStep_clone: "নির্দিষ্ট কমিটে কোড ডাউনলোড করুন",
  mcpxStep_build: "এটি বিল্ড করুন",
  mcpxStep_dockerPull: "Docker ইমেজ ডাউনলোড করুন",
  mcpxStep_verify: "প্রোগ্রাম চালু হয় কিনা দেখুন",
  mcpxStep_skill: "একটি Sahkarmi স্কিল যোগ করুন যা সহকর্মীদের এর ব্যবহার বলে দেয়",
  mcpxStep_save: "সার্ভার সেভ করুন (বন্ধ অবস্থায়)",
  mcpxStep_test: "পরীক্ষা করুন: কানেক্ট করে এর টুলগুলো দেখুন",
  mcpxSize: "প্রায় {min} থেকে {max}",
  mcpxSizeUnknown: "আকার জানা নেই",
  mcpxApproveTitle: "এই ইনস্টল কি অনুমোদন করবেন?",
  mcpxSkillTitle: '"{name}" স্কিল হিসেবে ব্যবহার করুন',
  mcpxSkillIntro:
    "এই প্রজেক্টটি একটি সাধারণ প্রোগ্রাম, MCP সার্ভার নয়। Sahkarmi এটি নিজের ফোল্ডারে ইনস্টল করে একটি ছোট স্কিল লিখতে পারে, যাতে সহকর্মীরা আপনার হয়ে এটি চালায় (প্রতিবার আপনি অনুমতি দেবেন)।",
  mcpxSource: "উৎস",
  mcpxFolder: "ফোল্ডার",
  mcpxDownload: "ডাউনলোড",
  mcpxApproveNote:
    "শুধু এই ধাপগুলো, এই ক্রমেই চলবে। README থেকে কিছুই চালানো হয় না, আর এই ফোল্ডার ও Sahkarmi-র টুল ফোল্ডারের বাইরে কিছু বদলায় না।",
  mcpxApprove: "অনুমোদন করে ইনস্টল করুন",
  mcpxInstalling: "ইনস্টল হচ্ছে… কয়েক মিনিট লাগতে পারে।",
  mcpxInstallFailed: "ইনস্টল থেমে গেছে: {reason}",
  mcpxInstallDone: "ইনস্টল হয়েছে। নিচের তালিকায় টেস্টের ফল দেখে এটি চালু করুন।",
  mcpxSkillDone: 'হয়ে গেছে। স্কিল "{name}" সেটিংস › স্কিলস-এ আছে।',
  mcpxSkillKeys:
    "প্রথম ভিডিওর আগে এর একটি ফ্রি Pexels কী (স্টক ফুটেজ) এবং স্ক্রিপ্ট লেখার জন্য একটি AI মডেল (আপনার নিজের বা ফ্রি কী) লাগবে। ভয়েস ফ্রি।",
  mcpxGetPexels: "ফ্রি Pexels কী নিন",
  mcpxSkillOutput: "তৈরি ভিডিও %LOCALAPPDATA%\\MoneyPrinterTurbo\\storage\\tasks-এ সেভ হয়।",
  mcpxInstallLog: "বিস্তারিত দেখুন",
  mcpxDiag_longPath:
    "একটি ফাইলের পাথ Windows-এর সীমার (260 অক্ষর) চেয়ে লম্বা হয়ে গেছে। Sahkarmi এখন ছোট ফোল্ডারে ইনস্টল করে: আবার ইনস্টল চাপুন। অথবা Windows-এ লম্বা পাথ চালু করুন।",
  mcpxShared: "শেয়ার্ড: সব সহকর্মীর জন্য একবার চালু করুন (মেমরি বাঁচে; অলস থাকলে বন্ধ)",
  mcpxHeavyServer: "এই সার্ভার বড় লাইব্রেরি লোড করে। শেয়ার্ড চালু করুন, যাতে প্রতিটি চ্যাটে আলাদা করে চালু না হয়।",
  mcpxAdapter: "অ্যাডভান্সড: এর লোকাল ওয়েব API যুক্ত করুন",
  mcpxAdapterNote:
    "Sahkarmi একটি ছোট MCP অ্যাডাপ্টার লেখে, যা এই প্রজেক্টের ওয়েব API শুধু এই PC-তেই (127.0.0.1) কল করে। আগে প্রজেক্টের নিজের সার্ভার নিজে চালু করুন; তারপর টেস্ট সার্ভার চাপুন।",
  mcpxAdapterAdd: "অ্যাডাপ্টার যোগ করুন (বন্ধ অবস্থায়)",
  mcpxRecheckHint_mac:
    "এইমাত্র কিছু ইনস্টল করেছেন? আবার দেখুন চাপুন: Sahkarmi সেটি আবার খোঁজে, রিস্টার্ট লাগে না।",
  mcpxProblemMissingCommand_mac:
    'এই Mac-এ "{command}" খুঁজে পাওয়া যাচ্ছে না, তাই সহকর্মীরা এই সার্ভারের টুল পাবে না। এটি ইনস্টল করুন, বা সার্ভার বদলে পুরো পাথ দিন, তারপর আবার দেখুন চাপুন।',
  mcpxSkillOutput_mac:
    "তৈরি ভিডিও ~/Library/Application Support/MoneyPrinterTurbo/storage/tasks-এ সেভ হয়।",
  mcpxDiag_longPath_mac: "একটি ফাইলের নাম এই Mac-এর সীমার চেয়ে লম্বা হয়ে গেছে। আবার ইনস্টল চাপুন।",
};
