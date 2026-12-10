/** mcpHi: the Hindi text for i18n-mcp.ts, loaded only with Hindi. */
import type { McpDictionary } from "./i18n-mcp";

export const mcpHi: McpDictionary = {
  mcpxRecheck: "फिर से जाँचें",
  mcpxRecheckHint:
    "अभी कुछ इंस्टॉल किया? फिर से जाँचें दबाएँ: Sahkarmi Windows का PATH दोबारा पढ़ता है, रीस्टार्ट की ज़रूरत नहीं।",
  mcpxProblemPlaceholder:
    'यह एक टेम्पलेट है: "{token}" की जगह असली मान डालें (जैसे वह फ़ोल्डर जिसमें सर्वर है), फिर इसे चालू करें।',
  mcpxProblemPlaceholderKey:
    'यह एक टेम्पलेट है: {key} में अभी भी "{token}" लिखा है। सर्वर बदलें और असली मान डालें।',
  mcpxProblemMissingCommand:
    'Windows को इस PC पर "{command}" नहीं मिल रहा, इसलिए सहकर्मियों को इस सर्वर के टूल नहीं मिलेंगे। इसे इंस्टॉल करें, या सर्वर बदलकर पूरा पाथ डालें, फिर फिर से जाँचें दबाएँ।',
  mcpxProblemStoreStub:
    '"{command}" सिर्फ़ Microsoft Store का शॉर्टकट है, असली Python नहीं। Python 3.11 इंस्टॉल करें, फिर फिर से जाँचें दबाएँ।',
  mcpxProblemMissingFolder: 'फ़ोल्डर "{path}" मौजूद नहीं है। सर्वर बदलें और वह फ़ोल्डर डालें जहाँ सर्वर सच में है।',
  mcpxProblemMissingFile: 'फ़ाइल "{path}" मौजूद नहीं है। फ़ोल्डर जाँचें, या पहले सर्वर डाउनलोड करें।',
  mcpxProblemMissingEnv: "इस सर्वर को {name} चाहिए। सर्वर बदलें और इसे जोड़ें।",
  mcpxGetIt: "डाउनलोड पेज",
  mcpxTest: "सर्वर जाँचें",
  mcpxTesting: "जाँच हो रही है… पहली बार डाउनलोड के कारण एक मिनट तक लग सकता है।",
  mcpxTestOk: "चल रहा है: {count} टूल ({names})।",
  mcpxTestOkNone: "यह शुरू होता है, पर कोई टूल नहीं देता।",
  mcpxTestFailed: "जाँच विफल: {reason}",
  mcpxLastChecked: "{time} को जाँचा",
  mcpxNeedsTest: "नया सर्वर: सर्वर जाँचें दबाएँ। जाँच पास होने के बाद इसे चालू कर सकते हैं।",
  mcpxShowDetails: "सर्वर ने क्या लिखा",
  mcpxTools: "टूल",
  mcpxDiag_commandNotFound:
    "प्रोग्राम शुरू नहीं हो सका: यह इंस्टॉल नहीं है या PATH पर नहीं है। इसे इंस्टॉल करें, फिर फिर से जाँचें दबाएँ।",
  mcpxDiag_storeStub:
    "Windows ने Python की जगह Microsoft Store खोल दिया: कोई असली Python इंस्टॉल नहीं है।",
  mcpxDiag_moduleMissing: "सर्वर शुरू हुआ पर उसके हिस्से नहीं मिले (इंस्टॉल नहीं हैं, या गलत फ़ोल्डर में शुरू हुआ)।",
  mcpxDiag_notMcp:
    "यह प्रोग्राम एक वेब ऐप या API है, MCP सर्वर नहीं: इसने जवाब देने की जगह एक वेब पता खोला। इसे स्किल की तरह इस्तेमाल करें।",
  mcpxDiag_noReply:
    "प्रोग्राम शुरू हुआ पर उसने कभी MCP सर्वर की तरह जवाब नहीं दिया। शायद यह MCP सर्वर नहीं है, या किसी चीज़ का इंतज़ार कर रहा है।",
  mcpxDiag_stdoutNoise:
    "सर्वर MCP संदेशों की जगह सामान्य टेक्स्ट लिखता है। --quiet या stdio विकल्प देखें, या इसके लेखक को बताएँ।",
  mcpxDiag_auth: "सर्वर कहता है कि की या टोकन नहीं है या गलत है। सर्वर बदलें और इसे जाँचें।",
  mcpxDiag_portInUse:
    "सर्वर ऐसा नेटवर्क पोर्ट खोलना चाहता है जो पहले से इस्तेमाल में है, अक्सर क्योंकि दूसरी कॉपी चल रही है। साझा चालू करें ताकि एक ही कॉपी चले।",
  mcpxDiag_firstRunTimeout:
    "पहली बार यह शायद अभी डाउनलोड हो रहा था। फिर से कोशिश करें और थोड़ा ज़्यादा इंतज़ार करें।",
  mcpxDiag_pathNotFound: "सेटिंग में दिया कोई फ़ोल्डर या फ़ाइल मौजूद नहीं है। सर्वर बदलें।",
  mcpxDiag_buildTools:
    "इसे बिल्ड टूल (C++ या Rust कंपाइलर) चाहिए जो Sahkarmi इंस्टॉल नहीं करेगा। तैयार पैकेज या दूसरा सर्वर चुनें।",
  mcpxDiag_pythonVersion: "इसे Python का दूसरा वर्ज़न चाहिए (3.11 सबसे सुरक्षित है)।",
  mcpxDiag_exited: "सर्वर शुरू होते ही बंद हो गया। उसने जो लिखा वह नीचे है।",
  mcpxDiag_unknown: "कुछ गड़बड़ हुई। सर्वर ने जो लिखा वह नीचे है।",
  mcpxFix_edit: "सर्वर बदलें",
  mcpxFix_recheck: "फिर से जाँचें",
  mcpxFix_retryLong: "फिर कोशिश करें (ज़्यादा इंतज़ार)",
  mcpxFix_installUv: "मेरे लिए uv इंस्टॉल करें",
  mcpxFix_installNode: "मेरे लिए Node.js इंस्टॉल करें",
  mcpxFix_installPython: "मेरे लिए Python 3.11 इंस्टॉल करें",
  mcpxFix_reinstall: "फिर से इंस्टॉल करें",
  mcpxFix_skillRoute: "इसे दूसरे तरीके से इस्तेमाल करें",
  mcpxFix_shared: "सबके लिए एक कॉपी चलाएँ",
  mcpxCoworkers: "सहकर्मी",
  mcpxAllCoworkers: "सभी सहकर्मी",
  mcpxSomeCoworkers: "{count} सहकर्मी",
  mcpxChooseCoworkers: "किन सहकर्मियों को यह सर्वर मिले",
  mcpxCwd: "शुरू करने का फ़ोल्डर (वैकल्पिक)",
  mcpxConflict: "{names} पहले से मौजूद है। क्या इसे चिपकाए गए सर्वर से बदल दें?",
  mcpxReplace: "बदलें",
  mcpxKeep: "मेरा वाला रखें",
  mcpxKindStdio: "यह एक MCP सर्वर है: सहकर्मी इसके टूल इस्तेमाल कर सकते हैं।",
  mcpxKindHttp: "यह इंटरनेट पर चलने वाला MCP सर्वर है (एक वेब पता)।",
  mcpxKindBuild: "यह एक MCP सर्वर है, पर पहले इसे इसके सोर्स से इंस्टॉल करना होगा।",
  mcpxKindNotMcp: "यह MCP सर्वर नहीं है।",
  mcpxKindUnknown: "Sahkarmi पता नहीं लगा सका कि यह क्या है।",
  mcpxNotMcpCli: "यह एक प्रोग्राम है जिसे टाइप किए गए कमांड से चलाते हैं (कमांड-लाइन टूल)।",
  mcpxNotMcpApi: "यह आपके PC पर अपना छोटा वेब सर्वर (API) चलाता है।",
  mcpxNotMcpWebapp: "यह एक ऐप है जो आपके वेब ब्राउज़र में खुलता है।",
  mcpxNotMcpWhy:
    "सहकर्मी इसे MCP टूल की तरह नहीं जोड़ सकते, और इसे MCP सर्वर की तरह जोड़ना सिर्फ़ विफल होगा। Sahkarmi इसे आपके लिए इंस्टॉल कर सकता है और एक स्किल लिख सकता है जो सहकर्मियों को इसे चलाना बताए। हर बार चलाने से पहले आपकी मंज़ूरी ली जाएगी।",
  mcpxUseAsSkill: "स्किल की तरह इस्तेमाल करें (CLI)",
  mcpxHeavy:
    "यह भारी है (वीडियो, आवाज़ या AI लाइब्रेरी)। एक बार में एक ही कॉपी चलाएँ: यह 8 GB लैपटॉप को धीमा कर सकता है।",
  mcpxEvidence: "Sahkarmi को कैसे पता चला",
  mcpxPinned: "कमिट {commit} पर जाँचा गया।",
  mcpxChooseWay: "चुनें कि इसे कैसे चलाना है",
  mcpxCandidateTemplate: "अभी भी टेम्पलेट है ({tokens}): इन्हें भरें।",
  mcpxNeeds: "इस PC पर चाहिए: {tools}",
  mcpxRequired: "ज़रूरी",
  mcpxOptional: "वैकल्पिक",
  mcpxInstallForMe: "मेरे लिए इंस्टॉल करें…",
  mcpxAddCandidate: "जोड़ें",
  mcpxAddedOff: "नया सर्वर तब तक बंद रहता है जब तक सर्वर जाँच पास न हो। जोड़ते ही Sahkarmi जाँच चलाता है।",
  mcpxUnknownHint:
    "कोई MCP सेटिंग, पैकेज फ़ाइल या MCP कोड नहीं मिला। अगर इसके README में MCP JSON है, तो उसे ऊपर वाले बॉक्स में चिपकाएँ।",
  mcpxStep_downloadUv: "uv (Python पैकेज मैनेजर) को Sahkarmi के टूल फ़ोल्डर में डाउनलोड करें",
  mcpxStep_downloadNode: "Node.js (पोर्टेबल) को Sahkarmi के टूल फ़ोल्डर में डाउनलोड करें",
  mcpxStep_pythonInstall: "Python की एक निजी कॉपी लें (आपका सिस्टम नहीं बदलेगा)",
  mcpxStep_venv: "इसके लिए अलग Python एनवायरनमेंट बनाएँ",
  mcpxStep_pip: "पैकेज इंस्टॉल करें (तय वर्ज़न)",
  mcpxStep_npm: "Node.js पैकेज को उसके अपने फ़ोल्डर में इंस्टॉल करें",
  mcpxStep_clone: "तय कमिट पर कोड डाउनलोड करें",
  mcpxStep_build: "इसे बिल्ड करें",
  mcpxStep_dockerPull: "Docker इमेज डाउनलोड करें",
  mcpxStep_verify: "जाँचें कि प्रोग्राम चालू होता है",
  mcpxStep_skill: "एक Sahkarmi स्किल जोड़ें जो सहकर्मियों को इसका इस्तेमाल बताए",
  mcpxStep_save: "सर्वर सेव करें (बंद अवस्था में)",
  mcpxStep_test: "जाँचें: कनेक्ट करें और इसके टूल देखें",
  mcpxSize: "लगभग {min} से {max}",
  mcpxSizeUnknown: "आकार पता नहीं",
  mcpxApproveTitle: "क्या यह इंस्टॉल मंज़ूर है?",
  mcpxSkillTitle: '"{name}" को स्किल की तरह इस्तेमाल करें',
  mcpxSkillIntro:
    "यह प्रोजेक्ट एक सामान्य प्रोग्राम है, MCP सर्वर नहीं। Sahkarmi इसे अपने फ़ोल्डर में इंस्टॉल करके एक छोटी स्किल लिख सकता है, ताकि सहकर्मी इसे आपके लिए चलाएँ (हर बार आप मंज़ूरी देंगे)।",
  mcpxSource: "स्रोत",
  mcpxFolder: "फ़ोल्डर",
  mcpxDownload: "डाउनलोड",
  mcpxApproveNote:
    "सिर्फ़ यही कदम, इसी क्रम में चलेंगे। README से कुछ भी नहीं चलाया जाता, और इस फ़ोल्डर व Sahkarmi के टूल फ़ोल्डर के बाहर कुछ नहीं बदलता।",
  mcpxApprove: "मंज़ूर करें और इंस्टॉल करें",
  mcpxInstalling: "इंस्टॉल हो रहा है… इसमें कुछ मिनट लग सकते हैं।",
  mcpxInstallFailed: "इंस्टॉल रुक गया: {reason}",
  mcpxInstallDone: "इंस्टॉल हो गया। नीचे सूची में टेस्ट का नतीजा देखें, फिर इसे चालू करें।",
  mcpxSkillDone: 'हो गया। स्किल "{name}" सेटिंग्स › स्किल्स में है।',
  mcpxSkillKeys:
    "पहले वीडियो से पहले इसे एक मुफ़्त Pexels की (स्टॉक फ़ुटेज) और स्क्रिप्ट लिखने के लिए एक AI मॉडल (आपकी अपनी या कोई मुफ़्त की) चाहिए। आवाज़ मुफ़्त है।",
  mcpxGetPexels: "मुफ़्त Pexels की लें",
  mcpxSkillOutput: "तैयार वीडियो %LOCALAPPDATA%\\MoneyPrinterTurbo\\storage\\tasks में सेव होते हैं।",
  mcpxInstallLog: "विवरण दिखाएँ",
  mcpxDiag_longPath:
    "किसी फ़ाइल का पाथ Windows की सीमा (260 अक्षर) से लंबा हो गया। Sahkarmi अब छोटे फ़ोल्डर में इंस्टॉल करता है: फिर से इंस्टॉल दबाएँ। या Windows में लंबे पाथ चालू करें।",
  mcpxShared: "साझा: सभी सहकर्मियों के लिए एक बार चालू करें (मेमोरी बचती है; खाली रहने पर बंद)",
  mcpxHeavyServer: "यह सर्वर बड़ी लाइब्रेरी लोड करता है। साझा चालू करें ताकि यह हर चैट में अलग से चालू न हो।",
  mcpxAdapter: "एडवांस्ड: इसका लोकल वेब API जोड़ें",
  mcpxAdapterNote:
    "Sahkarmi एक छोटा MCP एडैप्टर लिखता है जो इस प्रोजेक्ट के वेब API को सिर्फ़ इसी PC पर (127.0.0.1) कॉल करता है। पहले प्रोजेक्ट का अपना सर्वर खुद चालू करें; फिर टेस्ट सर्वर दबाएँ।",
  mcpxAdapterAdd: "एडैप्टर जोड़ें (बंद अवस्था में)",
  mcpxRecheckHint_mac:
    "अभी कुछ इंस्टॉल किया? फिर से जाँचें दबाएँ: Sahkarmi उसे दोबारा ढूँढता है, रीस्टार्ट की ज़रूरत नहीं।",
  mcpxProblemMissingCommand_mac:
    'इस Mac पर "{command}" नहीं मिल रहा, इसलिए सहकर्मियों को इस सर्वर के टूल नहीं मिलेंगे। इसे इंस्टॉल करें, या सर्वर बदलकर पूरा पाथ डालें, फिर फिर से जाँचें दबाएँ।',
  mcpxSkillOutput_mac:
    "तैयार वीडियो ~/Library/Application Support/MoneyPrinterTurbo/storage/tasks में सेव होते हैं।",
  mcpxDiag_longPath_mac: "किसी फ़ाइल का नाम इस Mac की सीमा से लंबा हो गया। फिर से इंस्टॉल दबाएँ।",
};
