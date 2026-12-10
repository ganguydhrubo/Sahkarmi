/** habitHi: the Hindi text for i18n-habit.ts, loaded only with Hindi. */
import type { HabitDictionary } from "./i18n-habit";

export const habitHi: HabitDictionary = {
  offerTitle: "क्या {name} यह काम अपने-आप फिर से करे?",
  offerDaily: "हर दिन",
  offerWeekdays: "सोम से शुक्र",
  offerWeekly: "हर हफ़्ते",
  offerTime: "समय",
  offerPhone: "नतीजा मेरे फ़ोन पर भेजें",
  offerPhoneHint: "फ़ोन पर नतीजा पाने के लिए Settings में Telegram जोड़ें।",
  offerSave: "दोहराएँ",
  offerNotNow: "अभी नहीं",
  offerNever: "फिर मत पूछना",
  offerDone: "हो गया। {name} यह काम {when} करेगा। Schedules में कभी भी बदलें।",
  offerFailed: "सेव नहीं हो सका। फिर कोशिश करें, या Schedules में सेट करें।",
  schedulePhoneOn: "नतीजा फ़ोन पर: चालू",
  schedulePhoneOff: "नतीजा फ़ोन पर: बंद",
  briefMorning: "सुप्रभात। यह रहा आपका ब्रीफ़",
  briefDay: "आज अब तक",
  briefRan: "कल से चले: {count}",
  briefFailed: "पूरे नहीं हुए: {count}",
  briefWaiting: "आपकी हाँ का इंतज़ार: {count}",
  briefNothing: "कल से कुछ नहीं चला।",
  briefNext: "अगला: {title}, {time}",
  briefAnswer: "अभी जवाब दें",
  briefSchedules: "Schedules देखें",
  briefDismiss: "ठीक है",
};
