/** failureHi: the Hindi text for i18n-failure.ts, loaded only with Hindi. */
import type { FailureDictionary } from "./i18n-failure";

export const failureHi: FailureDictionary = {
  failWhyFreeLimit:
    "मुफ़्त AI की सीमा अभी खत्म हो गई है। अगला कदम: थोड़ी देर बाद फिर कोशिश करें, या Settings → AI and models में कोई दूसरा AI जोड़ें।",
  failWhyUsageLimit:
    "इस AI की इस्तेमाल सीमा पूरी हो गई है। अगला कदम: सीमा फिर से शुरू होने तक रुकें, या इस साथी को दूसरे AI पर बदलें।",
  failWhySignIn:
    "AI ने साइन-इन या की स्वीकार नहीं की। अगला कदम: Settings → AI and models में फिर से साइन इन करें या की जाँचें।",
  failWhyNetwork: "AI से कनेक्शन टूट गया। अगला कदम: अपना इंटरनेट जाँचें, फिर संदेश दोबारा भेजें।",
  failWhyAiSilent: "AI ने जवाब देना शुरू नहीं किया।",
  failWhyAiRefused:
    "AI ने यह काम करने से मना कर दिया। अगला कदम: बात को दूसरे शब्दों में लिखें, या दूसरा मॉडल चुनें।",
  fixOtherModel: "दूसरा मॉडल चुनें",
  aiStillStarting: "{provider} अभी शुरू हो रहा है। पहला जवाब आने में एक-दो मिनट लग सकते हैं।",
  failWhyModelGone: "चुना हुआ मॉडल अब उपलब्ध नहीं है। अगला कदम: इस साथी के लिए कोई दूसरा मॉडल चुनें।",
  failWhyChatTooLong: "यह चैट AI के लिए बहुत लंबी हो गई है। अगला कदम: इस साथी के साथ नई चैट शुरू करें।",
  failWhyPlanTooSmall:
    "यह AI प्लान किसी साथी के काम के लिए बहुत छोटा है: यह एक मिनट में उतने शब्द भी नहीं देता जितने एक काम को चाहिए। अगला कदम: Settings → AI and models में कोई दूसरा मॉडल या बड़ा प्लान चुनें।",
  failWhyToolServer:
    'एक टूल सर्वर शुरू नहीं हो सका। अगला कदम: Settings → MCP Servers में "Test server" से इसे ठीक करें।',
  workStopped: "काम पूरा होने से पहले ही रुक गया। फिर से शुरू करने पर वह जहाँ रुका था, वहीं से आगे चलेगा।",
  goOnFromThere: "जहाँ आप रुके थे, वहीं से काम आगे बढ़ाएँ। पहले देखें कि क्या-क्या हो चुका है, और उसे दोबारा न करें।",
  failWhyAiError: "AI एक गड़बड़ी के साथ रुक गया। अगला कदम: संदेश दोबारा भेजें। AI के अपने शब्द नीचे हैं।",
};
