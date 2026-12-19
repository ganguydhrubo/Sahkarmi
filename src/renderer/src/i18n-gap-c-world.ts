/**
 * gapCWorld: the 14 world languages for onboarding, help, MCP install, Intelligence and engine
 * strings (i18n-onboarding.ts, i18n-mcp.ts, i18n-intelligence.ts, i18n-engine.ts) that had only English.
 * Loaded only with a world language.
 */

/** The 14 world languages (merged into each world pack when it loads). */
export const gapCWorld: Record<string, Record<string, string>> = {
  ar: {
    engineAutoTurnsHint:
      "يقرر Sahkarmi في كل مرة يبدأ فيها زميل: بقدر ما تتسع له الذاكرة الحرة لهذا الكمبيوتر، مع إبقاء 1.5 GB حرة للنظام وتطبيقاتك. يعمل زميل واحد دائمًا على الأقل.",
    engineAutoTurnsLabel: "تلقائي: حسب الذاكرة الحرة",
    engineCheckHint:
      "يعمل في المجلد المشترك بعد كل مهمة، فقط بقدر ما تسمح قواعد الأذونات. اتركه فارغًا للتخطي.",
    engineCheckLabel: "أمر الفحص (لمشاريع البرمجيات، اختياري)",
    engineCheckPlaceholder: "مثلًا: npm test",
    engineDismiss: "تجاهل",
    engineInterruptedBody: "أُغلق Sahkarmi (أو توقف الذكاء الاصطناعي) بينما كان {name} يعمل عليها.",
    engineInterruptedTitle: "توقفت هذه المهمة قبل أن تنتهي",
    engineMaxTurnsHint:
      "ينتظر الآخرون دورهم ويبدؤون فور انتهاء أحدهم. اخفضه على كمبيوتر بطيء أو بذاكرة 8 GB.",
    engineMaxTurnsLabel: "الزملاء الذين يعملون في الوقت نفسه",
    enginePlannedByCeo: "خطّطها {name}",
    enginePlannedByTemplate: "خطة قياسية",
    engineReplanned: "أُعيدت الخطة إلى المدير التنفيذي {count} مرات لإصلاحها",
    engineReviewTitle: "رأي ثانٍ",
    engineRunAgain: "شغّل مرة أخرى",
    engineSaved: "تم الحفظ",
    engineSettingsTitle: "كم يستخدم الزملاء من هذا الكمبيوتر",
    engineUnverifiedHint:
      "لم يستطع Sahkarmi فحص هذه النتيجة بنفسه: الرد لا يذكر ملفات للاطلاع عليها.",
    engineVerdictFailed: "فشل الفحص",
    engineVerdictPassed: "تم الفحص",
    engineVerdictUnverified: "لم يُتحقق منه",
    engineWatchdogHint:
      "الزميل الذي لا يكتب شيئًا ولا يفعل شيئًا طوال هذه المدة يُوقف، إلا إذا كان ينتظر موافقتك.",
    engineWatchdogLabel: "أوقف الزميل الذي لا يتقدم لمدة (بالدقائق)",
    maxStepsHint:
      "يتوقف Claude مؤقتًا بعد هذا العدد من الخطوات حتى لا يكرر نفسه بلا نهاية؛ اطلب منه أن يكمل. ارفعه للمهام الطويلة.",
    maxStepsLabel: "أقصى عدد خطوات قبل أن يتوقف Claude",
    memoryAutomatic: "تلقائي",
    memoryAutomaticHint: "بلا حد للتطبيق: يراقب Sahkarmi الذاكرة الحرة لهذا الكمبيوتر فقط.",
    memoryCustomLabel: "حد مخصص (GB)",
    memoryForecast:
      "بمعدل النمو الحالي (+{rate} MB في الدقيقة) يُبلغ الحد خلال {minutes} دقيقة تقريبًا.",
    memoryIntro:
      "كم من RAM يمكن أن يستخدمه Sahkarmi وبرامج الزملاء التي يشغّلها معًا. العمل الجاري لا يُوقف أبدًا بسبب الذاكرة؛ العمل الجديد في الخلفية ينتظر، والبرامج الخاملة تُغلق لإفساح المجال.",
    memoryLevelOk: "ضمن الحد",
    memoryLevelOver: "عند الحد: العمل في الخلفية ينتظر",
    memoryLevelWarn: "قرب الحد: توفير الذاكرة",
    memoryLimitTitle: "حد الذاكرة",
    memoryMeasuring: "جارٍ القياس…",
    memoryPcLow: "الذاكرة الحرة في هذا الكمبيوتر منخفضة",
    memoryProcesses: "{count} برامج",
    memoryRecommended: "المقترح لهذا الكمبيوتر: {limit}",
    memoryUseSuggestion: "استخدم الاقتراح",
    memoryUsing: "يستخدم Sahkarmi {used} من {limit}",
    memoryUsingNoLimit: "يستخدم Sahkarmi {used} · في هذا الكمبيوتر {free} حرة من {total}",
    memoryWarnHint: "من هنا تُغلق برامج الزملاء الخاملة وينتظر العمل في الخلفية.",
    memoryWarnLabel: "نبّه ووفّر الذاكرة من (% من الحد)",
    memoryWhere: "أين تذهب الذاكرة",
    meterCpu: "المعالج {percent}%",
    meterPages: "{count} صفحات متصفح نشطة",
    performanceByCoworker: "حسب الزميل",
    performanceByModel: "حسب النموذج",
    performanceDone: "تم",
    performanceEmpty: "لا توجد ردود منتهية مسجلة بعد.",
    performanceFailed: "فشل",
    performanceHide: "إخفاء الأداء",
    performanceIntro:
      "كيف جرت ردود الزملاء على هذا الكمبيوتر: الوقت المستغرق والخطوات المستخدمة والنتيجة. تُحفظ على هذا الكمبيوتر فقط؛ لا يُرسل شيء إلى أي مكان.",
    performanceMedian: "الوقت المعتاد",
    performanceRecent: "الردود الأخيرة",
    performanceRefresh: "تحديث",
    performanceShow: "إظهار الأداء",
    performanceTitle: "الأداء",
    performanceTools: "الخطوات لكل رد",
    performanceTurns: "الردود",
    teamCancel: "إلغاء",
    teamCopied: "تم النسخ",
    teamCopyReport: "نسخ التقرير",
    teamEffortHint:
      "الجهد الأعلى يفكر أطول ويعطي عملًا أفضل، لكنه يأخذ وقتًا أكثر ويستهلك جزءًا أكبر من حدك.",
    teamEffortLabel: "الجهد",
    teamLead: "القائد: {name}",
    teamLogTitle: "ما الذي حدث",
    teamMembersTitle: "من يعمل عليه",
    teamModelHint:
      "قائد الفريق والزملاء الجدد في الفريق يستخدمون هذا الذكاء الاصطناعي. الزملاء الحاليون يحتفظون بذكائهم. للأهداف الكبيرة اختر ذكاءً مدفوعًا: الذكاء المجاني يتوقف عند نفاد حده اليومي.",
    teamModelLabel: "نموذج الذكاء الاصطناعي للفريق",
    teamNeedsYou: "الفريق ينتظر موافقتك قبل أن يكمل:",
    teamOpenToDecide: "افتح وقرّر",
    teamPause: "إيقاف مؤقت",
    teamPlanning: "{name} يقرأ هدفك ويخطط الخطوات…",
    teamReportTitle: "التقرير النهائي",
    teamResult: "ما سلّموه",
    teamResume: "استئناف",
    teamRunsTitle: "مشاريعك",
    teamStartFailed: "تعذّر بدء المشروع: {reason}",
    teamStarting: "جارٍ البدء…",
    teamStatusBlocked: "متعثر",
    teamStatusCompleted: "تم",
    teamStatusFailed: "فشل",
    teamStatusIdle: "جاهز",
    teamStatusPaused: "متوقف مؤقتًا",
    teamStatusPending: "في الانتظار",
    teamStatusPlanning: "يخطط",
    teamStatusRepairing: "يصلح",
    teamStatusRunning: "يعمل",
    teamStatusWaiting: "في الانتظار",
    teamStepsTitle: "الخطوات",
    teamWaiting:
      "في انتظار موافقتك على «{title}». قرّر في شاشة الموافقات أو في Telegram؛ وبعدها يكمل المشروع وحده.",
    intelAccuracy: "توقعات قورنت بما حدث فعلًا: {scored} حتى الآن.",
    intelAddNote: "أضف ملاحظة",
    intelAdvice: "نصيحة",
    intelAnalyse: "افحص الخطة",
    intelApplied: "طُبّق",
    intelAskButton: "رتّب الزملاء",
    intelAskHint:
      "صف مهمة. يرتّب Sahkarmi زملاء مساحة العمل هذه حسب سجلهم في هذا النوع من العمل. نصيحة فقط: لا يُرسل شيء.",
    intelAskPlaceholder: "مثلًا: جهّز تقرير المبيعات الشهري",
    intelAskTitle: "من يجب أن يقوم بهذا؟",
    intelBad: "غير جيد",
    intelBottlenecks: "أين يتعثر العمل (30 يومًا)",
    intelCancel: "إلغاء",
    intelColCoworker: "الزميل",
    intelColFailed: "فشل",
    intelColKind: "نوع العمل",
    intelColScore: "النتيجة",
    intelColSuccess: "النجاح",
    intelColTasks: "المهام",
    intelColTime: "الوقت المعتاد",
    intelColVerified: "مُتحقق منه",
    intelColWait: "الانتظار",
    intelConfidence: "الثقة: {level}",
    intelControlsHint:
      "إيقاف الخبرات من الإعدادات › الميزات يوقفها فورًا. يمكنك أيضًا إرجاع توقع الفشل إلى إصدار سابق، أو نسيان كل ما تعلّمه في مساحة العمل هذه.",
    intelControlsTitle: "التراجع عن التعلّم",
    intelCritical: "أطول سلسلة",
    intelDecisionsEmpty: "لا قرارات بعد. تشغيلات الفريق تنشئها.",
    intelDecisionsTitle: "القرارات",
    intelDelete: "حذف",
    intelDurationError: "تقديرات الوقت كانت تخطئ عادةً بنحو {percent}% في {count} مهام.",
    intelEdit: "تصحيح",
    intelExclude: "استبعاد",
    intelFailureRisk: "احتمال الفشل: {percent}%",
    intelForecastTitle: "التوقع",
    intelGood: "جيد",
    intelGradeFailed: "فشل",
    intelGradeInconclusive: "لا يمكن فحصه",
    intelGradePartial: "مُتحقق منه جزئيًا",
    intelGradeRunning: "يعمل",
    intelGrades: "مُتحقق {verified} · جزئيًا {partial} · فشل {failed} · لا يمكن فحصه {inconclusive}",
    intelGradeVerified: "مُتحقق منه",
    intelInclude: "احسبه مجددًا",
    intelIssues: "مشكلات وُجدت",
    intelKindOfWork: "نوع العمل: {category}",
    intelLastError: "آخر مشكلة: {error}",
    intelLearnable:
      "{labelled} من {finished} أعمال منتهية تفيد في التعلّم ({feedback} بتقييمك 👍/👎، و{excluded} مستبعدة).",
    intelLoading: "جارٍ التحميل…",
    intelMemory:
      "الذاكرة: {free} MB حرة من {total} MB ({pressure}). دور الزميل الثقيل يحتاج نحو {heavy} MB.",
    intelModeAdaptive: "يتعلّم ويتكيّف",
    intelModeHintAdaptive:
      "قد تسلّم تشغيلات الفريق مهمة لزميل سجله أفضل بوضوح، وتعطي زملاء آخرين مهام تجريبية عندما يضعف الزميل المعتاد في هذا النوع من العمل، وتستبدل زميلًا لم يعد موجودًا، وتوقف مهمة تفشل بالطريقة نفسها مرتين. كل قرار مذكور أدناه.",
    intelModeHintObserve:
      "يسجّل Sahkarmi العمل المنتهي ويتعلّم منه ويقدم النصائح. لا يغيّر شيئًا. يمكن تفعيل تشغيلات الفريق المتكيّفة من الإعدادات › الميزات.",
    intelModeHintOff: "لا يُسجل شيء. فعّل «الخبرات: التعلّم من العمل المنتهي» من الإعدادات › الميزات.",
    intelModelNotUseful:
      "غير مستخدم: بعد {updates} أمثلة لا يتوقع بعد أفضل من المتوسط البسيط. يُستخدم سجل كل زميل بدلًا منه.",
    intelModelNotYet:
      "يتعلّم: {updates} أمثلة حتى الآن. لا يُستخدم إلا بعد 30 مثالًا وفقط إذا تفوّق على معدل الفشل العادي.",
    intelModelTitle: "توقع الفشل",
    intelModelUseful: "مستخدم: تعلّم من {updates} أمثلة. يتوقع أفضل من المتوسط البسيط.",
    intelModeObserve: "يراقب",
    intelModeOff: "متوقف",
    intelNoErrors: "لا أخطاء متكررة.",
    intelNoIssues: "لم تُوجد مشكلات.",
    intelNoOverload: "لا يوجد زميل مثقل بالعمل.",
    intelNoteFact: "حقيقة",
    intelNotePlaceholder: "مثلًا: إيما تتولى كل أعمال الضرائب",
    intelNotePreference: "تفضيل",
    intelNotesEmpty: "لا ملاحظات بعد.",
    intelNotesHint:
      "ملاحظات قصيرة من العمل المنتهي. كلام الزميل نفسه يُعلَّم كغير موثوق ولا يُستخدم أبدًا في القرارات. صحّح أو احذف أي ملاحظة.",
    intelNotesTitle: "ملاحظات ودروس",
    intelPick: "الاختيار: {name}",
    intelPlanSummary:
      "{steps} خطوات في {layers} مراحل، حتى {parallel} معًا. الوقت المتبقي المتوقع: {time}. احتمال نجاح كل الخطوات المتبقية: {chance}%.",
    intelPredictedVsActual: "الخطر المتوقع {predicted}% · استغرق {took} (المقدّر {estimated})",
    intelQueueRow: "{name}: {queued} في الانتظار، نحو {wait} لإنهائها",
    intelRecentEmpty: "لم يُسجل شيء بعد. يظهر هنا عمل الزملاء المنتهي.",
    intelRecentTitle: "العمل الأخير وأدلته",
    intelRecorded: "عمل مسجل",
    intelRecordEmpty: "لا عمل منتهيًا مسجلًا في مساحة العمل هذه بعد.",
    intelRecordTitle: "السجل حسب نوع العمل",
    intelRefresh: "تحديث",
    intelRepeatedErrors: "أخطاء متكررة (14 يومًا)",
    intelReset: "انسَ كل التعلّم",
    intelResetConfirm:
      "حذف كل سجل وملاحظة وقرار وتوقع الفشل لمساحة العمل هذه؟ المحادثات والملفات لا تُمس. لا يمكن التراجع عن ذلك.",
    intelResourcesHint:
      "مقاس على هذا الكمبيوتر، لا مقدّر. وقت المعالج قد يشمل عملًا آخر جرى في اللحظة نفسها.",
    intelResourcesTitle: "كم يكلّف",
    intelResourcesTotals:
      "{ops} إجراءات، {ms} ms إجمالًا، {cpu} ms من وقت المعالج. يستخدم Sahkarmi {rss} MB من ذاكرة الكمبيوتر. البيانات المحفوظة: {db}.",
    intelRollback: "الرجوع إلى إصدار",
    intelRollbackNone: "لا إصدارات سابقة بعد.",
    intelRoutingTitle: "من يأخذ أي مهمة في مشروع الفريق",
    intelRunsEmpty: "لا تشغيلات فريق بعد.",
    intelRunsHint:
      "يفحص خطة تشغيل الفريق: الترتيب، وأطول سلسلة خطوات، والوقت المتوقع، والمخاطر، ومشكلات مثل الحلقات أو مهمتين تكتبان ملفًا واحدًا.",
    intelRunsTitle: "فحص خطة تشغيل الفريق",
    intelRuntimes: "Sahkarmi وأدوات الذكاء الاصطناعي الآن",
    intelSave: "حفظ",
    intelSimilar: "أعمال سابقة مشابهة",
    intelSourceEstimate: "تقدير",
    intelSourceHistory: "مقاس",
    intelSourceModel: "النموذج",
    intelStatusTitle: "ما يعرفه",
    intelStorage: "{outcomes} سجلات، {experiences} ملاحظات، {size} على القرص.",
    intelSuggestions: "تغييرات مقترحة",
    intelTypicalTime: "الوقت المعتاد: {median} (البطيء: {slow})",
    mcpxAdapter: "اربط واجهة API الخاصة به",
    mcpxAdapterAdd: "أضف المحوّل (متوقف)",
    mcpxAdapterNote:
      "يكتب Sahkarmi محوّل MCP صغيرًا يستدعي واجهة API لهذا المشروع على هذا الكمبيوتر فقط (127.0.0.1). شغّل خادم المشروع بنفسك أولًا؛ ثم اضغط اختبار الخادم.",
    mcpxAddCandidate: "أضفه",
    mcpxAddedOff:
      "يبقى الخادم الجديد متوقفًا حتى ينجح اختبار الخادم. يجري Sahkarmi الاختبار فور الإضافة.",
    mcpxAllCoworkers: "كل الزملاء",
    mcpxApprove: "وافق وثبّت",
    mcpxApproveNote:
      "تُنفذ هذه الخطوات فقط، بهذا الترتيب. لا يُنسخ شيء من README، ولا يتغير شيء خارج هذا المجلد ومجلد أدوات Sahkarmi.",
    mcpxApproveTitle: "الموافقة على هذا التثبيت؟",
    mcpxCandidateTemplate: "ما زال قالبًا ({tokens}): املأ هذه القيم.",
    mcpxChooseCoworkers: "أي الزملاء يحصلون على هذا الخادم",
    mcpxChooseWay: "اختر طريقة تشغيله",
    mcpxConflict: "{names} موجود بالفعل. هل تستبدله بالمُلصق؟",
    mcpxCoworkers: "الزملاء",
    mcpxCwd: "مجلد البدء (اختياري)",
    mcpxDiag_auth: "يقول الخادم إن المفتاح أو الرمز مفقود أو خاطئ. عدّل الخادم وتحقق منه.",
    mcpxDiag_buildTools:
      "يحتاج أدوات بناء (مترجمات C++ أو Rust) لن يثبّتها Sahkarmi. اختر حزمة جاهزة أو خادمًا آخر.",
    mcpxDiag_commandNotFound:
      "تعذّر تشغيل البرنامج: غير مثبّت، أو لا يجده Sahkarmi. ثبّته، ثم اضغط إعادة الفحص.",
    mcpxDiag_exited: "توقف الخادم مباشرة بعد بدئه. ما طبعه موجود أدناه.",
    mcpxDiag_firstRunTimeout:
      "ربما كان لا يزال يُنزّل في تشغيله الأول. حاول مرة أخرى وانتظر قليلًا أطول.",
    mcpxDiag_longPath:
      "أصبح مسار ملف أطول مما يسمح به Windows (260 حرفًا). يثبّت Sahkarmi الآن في مجلد أقصر: اضغط ثبّت مجددًا. أو فعّل المسارات الطويلة في Windows.",
    mcpxDiag_moduleMissing: "بدأ الخادم لكن أجزاءه مفقودة (غير مثبّتة، أو بدأ في المجلد الخطأ).",
    mcpxDiag_noReply: "بدأ البرنامج لكنه لم يرد أبدًا كخادم MCP. ربما ليس خادمًا، أو ينتظر شيئًا.",
    mcpxDiag_notMcp:
      "هذا البرنامج تطبيق ويب أو API، وليس خادم MCP: فتح عنوان ويب بدلًا من الرد. استخدمه كمهارة بدلًا من ذلك.",
    mcpxDiag_pathNotFound: "مجلد أو ملف في الإعدادات غير موجود. عدّل الخادم.",
    mcpxDiag_portInUse:
      "يحاول الخادم فتح منفذ شبكة مشغول بالفعل، غالبًا لأن نسخة أخرى تعمل. فعّل «مشترك» حتى تعمل نسخة واحدة فقط.",
    mcpxDiag_pythonVersion: "يحتاج إصدارًا مختلفًا من Python (الإصدار 3.11 هو الأكثر أمانًا).",
    mcpxDiag_stdoutNoise:
      "يطبع الخادم نصًا عاديًا حيث يجب أن تذهب رسائل MCP. ابحث عن خيار ‎--quiet أو stdio، أو أخبر مطوّره.",
    mcpxDiag_storeStub: "فتح Windows متجر Microsoft بدلًا من Python: لا يوجد Python حقيقي مثبّت.",
    mcpxDiag_unknown: "حدث خطأ ما. ما طبعه الخادم موجود أدناه.",
    mcpxDownload: "تنزيل",
    mcpxEvidence: "كيف يعرف Sahkarmi",
    mcpxFix_edit: "تعديل الخادم",
    mcpxFix_installNode: "ثبّت Node.js لي",
    mcpxFix_installPython: "ثبّت Python 3.11 لي",
    mcpxFix_installUv: "ثبّت uv لي",
    mcpxFix_recheck: "إعادة الفحص",
    mcpxFix_reinstall: "ثبّت مجددًا",
    mcpxFix_retryLong: "حاول مجددًا (انتظر أطول)",
    mcpxFix_shared: "شغّل نسخة واحدة للجميع",
    mcpxFix_skillRoute: "استخدمه بطريقة أخرى",
    mcpxFolder: "المجلد",
    mcpxGetIt: "صفحة التنزيل",
    mcpxGetPexels: "احصل على مفتاح Pexels مجاني",
    mcpxHeavy:
      "هذا كبير (مكتبات فيديو أو كلام أو ذكاء اصطناعي). شغّل نسخة واحدة في كل مرة: قد يبطئ كمبيوترًا بذاكرة 8 GB.",
    mcpxHeavyServer: "هذا الخادم يحمّل مكتبات كبيرة. فعّل «مشترك» حتى لا يبدأ مرة لكل محادثة.",
    mcpxInstallDone: "تم التثبيت. راجع نتيجة الاختبار في القائمة أدناه، ثم فعّله.",
    mcpxInstallFailed: "توقف التثبيت: {reason}",
    mcpxInstallForMe: "ثبّته لي",
    mcpxInstalling: "جارٍ التثبيت… قد يستغرق بضع دقائق.",
    mcpxInstallLog: "إظهار التفاصيل",
    mcpxKeep: "احتفظ بنسختي",
    mcpxKindBuild: "إنه خادم MCP، لكن يجب تثبيته من مصدره أولًا.",
    mcpxKindHttp: "إنه خادم MCP مستضاف (عنوان ويب).",
    mcpxKindNotMcp: "هذا ليس خادم MCP.",
    mcpxKindStdio: "إنه خادم MCP: يمكن للزملاء استخدام أدواته.",
    mcpxKindUnknown: "لم يستطع Sahkarmi معرفة ما هذا.",
    mcpxLastChecked: "فُحص {time}",
    mcpxNeeds: "يحتاج هذا الكمبيوتر إلى: {tools}",
    mcpxNeedsTest: "خادم جديد: اضغط اختبار الخادم. يمكنك تفعيله بعد نجاح الاختبار.",
    mcpxNotMcpApi: "يشغّل خادم ويب صغيرًا خاصًا به (API) على كمبيوترك.",
    mcpxNotMcpCli: "إنه برنامج تشغّله بأوامر مكتوبة (أداة سطر أوامر).",
    mcpxNotMcpWebapp: "إنه تطبيق يفتح في متصفح الويب.",
    mcpxNotMcpWhy:
      "لا يستطيع الزملاء توصيله كأدوات MCP، وإضافته كخادم MCP ستفشل فقط. يمكن لـ Sahkarmi تثبيته لك وكتابة مهارة تخبر الزملاء كيف يشغّلونه. أنت توافق على كل تشغيل.",
    mcpxOptional: "اختياري",
    mcpxPinned: "الإصدار المفحوص: {commit}.",
    mcpxProblemMissingCommand:
      "لا يجد Windows «{command}» على هذا الكمبيوتر، لذا لن يحصل الزملاء على أدوات هذا الخادم. ثبّته، أو عدّل الخادم واستخدم مساره الكامل، ثم اضغط إعادة الفحص.",
    mcpxProblemMissingEnv: "يحتاج هذا الخادم إلى {name}. عدّل الخادم وأضفه.",
    mcpxProblemMissingFile: "الملف «{path}» غير موجود. تحقق من المجلد، أو نزّل الخادم أولًا.",
    mcpxProblemMissingFolder:
      "المجلد «{path}» غير موجود. عدّل الخادم واستخدم المجلد الذي يوجد فيه الخادم فعلًا.",
    mcpxProblemPlaceholder:
      "هذا قالب: استبدل «{token}» بالقيمة الحقيقية (مثلًا المجلد الذي فيه الخادم)، ثم فعّله.",
    mcpxProblemPlaceholderKey:
      "هذا قالب: {key} ما زال يقول «{token}». عدّل الخادم وضع القيمة الحقيقية.",
    mcpxProblemStoreStub:
      "«{command}» مجرد اختصار متجر Microsoft، وليس Python حقيقيًا. ثبّت Python 3.11، ثم اضغط إعادة الفحص.",
    mcpxRecheck: "إعادة الفحص",
    mcpxRecheckHint: "ثبّت شيئًا للتو؟ اضغط إعادة الفحص: يبحث عنه Sahkarmi مجددًا، دون إعادة تشغيل.",
    mcpxReplace: "استبدال",
    mcpxRequired: "مطلوب",
    mcpxShared: "مشترك: يبدأ مرة واحدة لكل الزملاء (يوفّر الذاكرة؛ يتوقف عند الخمول)",
    mcpxShowDetails: "ما طبعه الخادم",
    mcpxSize: "من {min} إلى {max} تقريبًا",
    mcpxSizeUnknown: "الحجم غير معروف",
    mcpxSkillDone: "تم. المهارة «{name}» موجودة في الإعدادات › المهارات.",
    mcpxSkillIntro:
      "هذا المشروع برنامج عادي، وليس خادم MCP. يمكن لـ Sahkarmi تثبيته في مجلده الخاص وكتابة مهارة قصيرة، فيشغّله زملاؤك لك (أنت توافق على كل تشغيل).",
    mcpxSkillKeys:
      "قبل أول فيديو يحتاج مفتاح Pexels مجانيًا (لقطات جاهزة) وذكاءً اصطناعيًا يكتب النص (مفتاحك الخاص أو مجاني). الصوت مجاني.",
    mcpxSkillOutput:
      "تُحفظ الفيديوهات المنتهية في مجلد MoneyPrinterTurbo. اضغط إظهار في المجلد لفتحه.",
    mcpxSkillTitle: "استخدم «{name}» كمهارة",
    mcpxSomeCoworkers: "{count} زملاء",
    mcpxSource: "المصدر",
    mcpxStep_build: "ابنِه",
    mcpxStep_clone: "نزّل الكود بالإصدار المفحوص",
    mcpxStep_dockerPull: "نزّل صورة Docker",
    mcpxStep_downloadNode: "نزّل Node.js (المحمول) إلى مجلد أدوات Sahkarmi",
    mcpxStep_downloadUv: "نزّل uv (مدير حزم Python) إلى مجلد أدوات Sahkarmi",
    mcpxStep_npm: "ثبّت حزمة Node.js في مجلدها الخاص",
    mcpxStep_pip: "ثبّت الحزمة (الإصدار المفحوص)",
    mcpxStep_pythonInstall: "احصل على نسخة خاصة من Python (لا تغيّر نظامك)",
    mcpxStep_save: "احفظ الخادم (متوقفًا)",
    mcpxStep_skill: "أضف مهارة Sahkarmi تخبر الزملاء كيف يستخدمونه",
    mcpxStep_test: "اختبره: اتصل واعرض أدواته",
    mcpxStep_venv: "أنشئ بيئة Python منفصلة له",
    mcpxStep_verify: "تحقق من أن البرنامج يبدأ",
    mcpxTest: "اختبار الخادم",
    mcpxTestFailed: "فشل الاختبار: {reason}",
    mcpxTesting: "جارٍ الاختبار… قد يستغرق التشغيل الأول حتى دقيقة أثناء التنزيل.",
    mcpxTestOk: "يعمل: {count} أدوات ({names}).",
    mcpxTestOkNone: "يبدأ، لكنه لا يقدّم أي أدوات.",
    mcpxTools: "الأدوات",
    mcpxUnknownHint:
      "لم تُوجد إعدادات MCP أو ملف حزمة أو كود MCP. إذا كان README يعرض JSON لـ MCP، الصقه في المربع أعلاه.",
    mcpxUseAsSkill: "استخدمه كمهارة",
    checkBrowser: "شاهد المتصفح",
    checkBrowserHint: "اضغط المتصفح أعلى المحادثة لمشاهدة زميلك. اضغط تولَّ الأمر لاستخدامه بنفسك.",
    checkProvider: "اربط ذكاءً اصطناعيًا",
    checkProviderAction: "اتصال",
    checkProviderHint: "يحتاج زملاؤك ذكاءً اصطناعيًا ليفكروا ويردّوا.",
    checkTask: "ابدأ مهمتك الأولى",
    checkTaskAction: "ابدأ مهمة",
    checkTaskHint: "اكتب ما تحتاجه في مربع المحادثة واضغط إرسال.",
    checkTools: "أضف مهارات أو أدوات",
    checkToolsAction: "افتح المهارات",
    checkToolsHint:
      "المهارات خطوات يتبعها الزميل. خوادم MCP تربط أدوات يمكن لزميلك استخدامها، مثل GitHub.",
    checkWorkflow: "أعد استخدام روتين",
    checkWorkflowAction: "افتح الروتينات",
    checkWorkflowHint: "الروتين يشغّل الخطوات نفسها مرة أخرى. استورد روتينًا محفوظًا لإعادة استخدامه.",
    crewPickerLabel: "روبوت ثلاثي الأبعاد",
    crewPickRobot: "استخدم الروبوت {name}",
    helpAAddNow:
      "نعم. اكتبها واضغط أضف إلى هذه المهمة الآن. يأخذ الزميل تعليمتك الجديدة ويكمل المهمة نفسها؛ ولا يبدأ من جديد. اضغط إرسال بدلًا من ذلك إذا كان يجب أن تنتظر حتى تنتهي المهمة الحالية.",
    helpAApprovals:
      "قبل أي شيء يرسل أو ينشر أو يدفع أو يحذف أو يغيّر جهازك، يسألك الزميل. «السماح هذه المرة» يسمح بهذا الإجراء وحده فقط؛ «عدم السماح» يوقفه. يمكنك الرد هنا أو على Telegram.",
    helpAContact:
      "راسلنا على sahkarmi.site@gmail.com واذكر ما جربته مع لقطة شاشة. يمكنك أيضًا الضغط على جولة تعريفية لجولة قصيرة.",
    helpADescribe:
      "نعم. في الروتينات اضغط صِفه وقل ما يجب أن يحدث ومتى ومن يقوم به. يكتب مديرك التنفيذي مسودة الخطوات؛ تراجعها أنت وتضغط حفظ. لا يعمل شيء قبل ذلك.",
    helpAFirstTask:
      "اختر زميلًا على اليسار، واكتب ما تحتاجه بكلمات بسيطة في المربع أسفل الشاشة واضغط Enter. تظهر الردود والخطوات والملفات في المحادثة. استخدم مشبك الورق لإضافة ملف والميكروفون للتحدث.",
    helpAFree:
      "نعم. ابدأ بالنموذج المجاني، دون تسجيل دخول. لإجابات أقوى، سجّل الدخول بحسابك في Claude أو ChatGPT أو Gemini من الإعدادات › الذكاء الاصطناعي والنماذج؛ وتنطبق حدود خطتك هناك.",
    helpAInterrupted:
      "توقفت المهمة قبل أن تنتهي، مثلًا لأن التطبيق أُغلق. اضغط إرسال مرة أخرى على تلك الرسالة لإرسالها من جديد.",
    helpAllDone: "جرّبت الميزات الرئيسية. تبقى المساعدة هنا عندما تحتاجها.",
    helpAModels:
      "احتفظ بالنموذج المجاني أثناء التجربة. عندما تريد إجابات أفضل، افتح الإعدادات › الذكاء الاصطناعي والنماذج وسجّل الدخول. يمكن لكل زميل استخدام ذكاء اصطناعي مختلف من القائمة أعلى محادثته.",
    helpAPhone:
      "نعم، بطريقتين مجانيتين، كلتاهما في الإعدادات › الهاتف. شبكة Wi-Fi نفسها أو Tailscale: وافق على الطلبات وتحدّث وشغّل الروتينات من صفحة خاصة على هاتفك؛ اضبطها مرة واحدة بتطبيق Tailscale المجاني ورمز QR. Telegram: اضغط موافقة أو رفض، أو أرسل ‎/pending. في الحالتين، يجب أن يعمل Sahkarmi على كمبيوترك (يكفي أن يكون في شريط النظام).",
    helpAPickModel:
      "تحت مربع الرسالة، اختر الذكاء الاصطناعي لهذه المحادثة ومستوى الجهد. المنخفض سريع للمهام الصغيرة. العالي أو الأقصى يفكر أطول ويعمل أفضل في المهام الكبيرة، لكنه يأخذ وقتًا أكثر ويستهلك جزءًا أكبر من حدك. يُحفظ اختيارك لهذه المحادثة.",
    helpAPrivacy:
      "على كمبيوترك. محادثاتك وملفاتك وذاكرتك ومعرفتك تبقى هنا. الرسالة تذهب فقط إلى الذكاء الاصطناعي الذي اخترته لذلك الزميل.",
    helpAReadyMade:
      "نعم. في الروتينات اضغط جاهزة لعشر مهام عمل شائعة، مثل فحص ضريبي أسبوعي وتذكيرات الدفع وتقرير مبيعات يوم الاثنين. اضغط استخدم هذا، وغيّر ما تشاء، واحفظ.",
    helpARerun:
      "لا. افتح الروتين، وابحث عن الخطوة في آخر تشغيل واضغط أعد التشغيل من هنا. تعمل تلك الخطوة وما بعدها مرة أخرى؛ وتُعاد استخدام النتائج والموافقات السابقة.",
    helpARoutine:
      "الروتين عمل يجري وحده: قائمة خطوات، كل خطوة يقوم بها زميل، وتُسلَّم النتيجة إلى التالي. شغّله بزر شغّل الآن أو حسب جدول، مثلًا كل يوم اثنين الساعة 9 صباحًا.",
    helpASteps:
      "زميل ينجز مهمة: زميل يقوم بالعمل. فحص نعم / لا: زميل يجيب عن سؤال، و«لا» توقف الروتين أو تتخطى للأمام. اسألني أولًا: ينتظر موافقتك. أرسل النتيجة: يضع النتيجة في ملف أو على Telegram الخاص بك.",
    helpASwitchAccount:
      "افتح الإعدادات › الذكاء الاصطناعي والنماذج، واضغط قطع الاتصال بجانب ChatGPT أو Claude، ثم اضغط اتصال وسجّل الدخول بالحساب الآخر. يبقى زملاؤك ومحادثاتك وملفاتك كما هي. ملاحظة: تسجيل دخول ChatGPT مشترك مع تطبيق Codex على هذا الكمبيوتر.",
    helpATeamProject:
      "افتح مشروع الفريق، واكتب الهدف في سطر أو سطرين (مثلًا: صمّم منشور عرض لموسم الأعياد وقائمة أسعار ورسالة WhatsApp للعملاء) واضغط ابدأ المشروع. يخطط قائد الفريق الخطوات، ويضيف زميلًا لكل نوع عمل، ويعملون جنبًا إلى جنب. ترى كل خطوة، ويمكنك الإيقاف المؤقت أو الإيقاف، وتحصل على تقرير واحد في النهاية.",
    helpAVoice:
      "نعم. اضغط الميكروفون واختر اللغة تحت سأتحدث بـ. في المرة الأولى، يطلب Sahkarmi تنزيل تلك اللغة مرة واحدة (ثم تعمل دون إنترنت). تحدّث، وراجع الكلمات، ثم أرسل.",
    helpClose: "إغلاق المساعدة",
    helpDone: "تم",
    helpGettingStarted: "البداية",
    helpGroupConnect: "الهاتف والمتصفح والأدوات",
    helpGroupFix: "عندما يحدث خطأ",
    helpGroupRoutines: "الروتينات (عمل تلقائي)",
    helpGroupSafety: "الموافقات والخصوصية",
    helpGroupStart: "الانطلاق",
    helpGroupTeam: "فريقك",
    helpHideChecklist: "إخفاء",
    helpNoResults:
      "لا توجد إجابة تطابق «{query}». جرّب كلمة أبسط، أو راسلنا على sahkarmi.site@gmail.com.",
    helpOptional: "اختياري",
    helpQAddNow: "هل يمكنني إضافة تعليمة أثناء عمل الزميل؟",
    helpQApprovals: "لماذا يسألني الزميل قبل أن يتصرف؟",
    helpQAssign: "كيف أختار من يمكنه استخدام تطبيق أو أداة؟",
    helpQBrowser: "كيف يستخدم الزملاء المواقع؟",
    helpQCeo: "كيف يوزع المدير التنفيذي العمل؟",
    helpQContact: "ما زلت أحتاج مساعدة.",
    helpQCrew: "كيف أعطي زميلًا وجهًا ثلاثي الأبعاد؟",
    helpQDeleteWorkspace: "كيف أحذف مساحة عمل؟",
    helpQDescribe: "هل يستطيع Sahkarmi بناء روتين لي؟",
    helpQErrors: "فشل شيء ما. ماذا أفعل؟",
    helpQFirstTask: "كيف أعطي زميلًا مهمة؟",
    helpQFree: "هل Sahkarmi مجاني حقًا؟",
    helpQInterrupted: "رسالتي تقول «متوقفة». ماذا الآن؟",
    helpQMcp: "كيف أضيف خادم أدوات (MCP)؟",
    helpQModels: "أي ذكاء اصطناعي أختار؟",
    helpQPickModel: "كيف أختار الذكاء الاصطناعي ومدى عمق تفكيره؟",
    helpQPrivacy: "أين تُحفظ محادثاتي وملفاتي؟",
    helpQPublishing: "كيف يبقى النشر على وسائل التواصل آمنًا؟",
    helpQReadyMade: "هل توجد روتينات جاهزة؟",
    helpQRerun: "فشلت خطوة واحدة. هل أبدأ من جديد؟",
    helpQRoutine: "ما هو الروتين؟",
    helpQSlow: "كمبيوتري بطيء. هل يمكنني تقييد Sahkarmi؟",
    helpQSteps: "ماذا تفعل أنواع الخطوات؟",
    helpQSwitchAccount: "كيف أستخدم حساب ChatGPT أو Claude آخر؟",
    helpQTeamProject: "كيف أجعل فريقًا كاملًا ينجز مهمة كبيرة؟",
    helpQTelegram: "هل يمكنني استخدام Sahkarmi من هاتفي؟",
    helpQVoice: "هل يمكنني التحدث بالبنغالية أو الهندية؟",
    helpReset: "إعادة ضبط الإرشادات",
    helpResetCancel: "إلغاء",
    helpResetConfirm: "إظهار بطاقة الترحيب وقائمة المهام مرة أخرى؟",
    helpResetDone: "تم. ستظهر بطاقة الترحيب في محادثة فارغة.",
    helpResetYes: "نعم، أعد الضبط",
    helpSearch: "ابحث في المساعدة",
    helpShowAll: "إظهار الكل ({count})",
    helpShowChecklist: "إظهار",
    helpShowFewer: "إظهار أقل",
    helpShowMeAround: "جولة تعريفية",
    helpTeamTitle: "فريقك",
    helpThisScreen: "عن هذه الشاشة",
    helpTipAssign:
      "من يستخدم ماذا: الإعدادات › توزيع المهام تعرض كل API وتطبيق ومهارة وخادم MCP، ومن يملكه، وهل هو جاهز للاستخدام أو ما الذي ينقصه. اضغط تعيين لإعطائه للجميع أو لمساحة عمل أو لزملاء تختارهم.",
    helpTipBrowser:
      "المتصفح: لكل زميل متصفحه وتسجيلات دخوله، فسجّل الدخول مرة واحدة داخل كل زميل يحتاج موقعًا. الصفحات غير المستخدمة لفترة تنام لإبقاء التطبيق خفيفًا؛ وتستيقظ عند فتحها، وما زالت مسجلة الدخول.",
    helpTipCeo:
      "المدير التنفيذي: افتح قائمة مساحة العمل أعلى اليسار، واختر الفريق والمدير التنفيذي، واختر زميلًا. أعطه مهمة؛ فيوزع العمل ويجمع النتائج ويرفع إليك التقرير. يقرر الموافقات فقط للأنواع التي تحددها، لمدة 24 ساعة.",
    helpTipCrew:
      "روبوتات ثلاثية الأبعاد: افتح إعدادات الزميل، واضغط صورته واختر روبوتًا. يتحرك أثناء عمل الزميل. في محادثة فارغة، اضغط روبوتًا لتعطيه لذلك الزميل.",
    helpTipDeleteWorkspace:
      "حذف مساحة عمل: في الفريق والمدير التنفيذي، اختر نقل زملائها أو حذفهم أيضًا، ثم أكّد. الملفات التي حفظوها تبقى على كمبيوترك.",
    helpTipErrors:
      "عندما يفشل شيء، تقول الرسالة بكلمات بسيطة ما حدث وما يجب فعله بعدها، مثلًا إعادة ربط تطبيق أو المحاولة لاحقًا.",
    helpTipMcp:
      "خوادم الأدوات: أضف واحدًا في الإعدادات › خوادم MCP واضغط اختبار الخادم؛ لا يعمل إلا بعد نجاح الاختبار. إذا تعطل خادم أثناء مهمة، يستبعده Sahkarmi لفترة، ويخبرك أيّها، ويرسل رسالتك مرة أخرى.",
    helpTipMemory:
      "حد الذاكرة: الإعدادات › الميزات › حد الذاكرة. اختر كم من RAM يمكن أن يستخدم Sahkarmi. ينبّه مبكرًا، ويعرض متى سيُبلغ الحد بالوتيرة الحالية، ويجعل العمل الجديد في الخلفية ينتظر ليبقى كمبيوترك سريعًا. العمل الجاري لا يُوقف أبدًا.",
    helpTipPublishing:
      "النشر: في أول مرة ينشر فيها زميل على Facebook أو Instagram أو LinkedIn، توافق على الحساب المسجل فيه. بعد ذلك يتوقف إذا سُجّل الدخول بحساب مختلف أو تعذّر تأكيد الحساب. يمكنك إزالة حساب مربوط في الفريق والمدير التنفيذي.",
    helpTipsHint: "نصيحة قصيرة في أول مرة تصل فيها إلى ميزة. كل نصيحة تظهر مرة واحدة.",
    helpTipsLabel: "نصائح بجانب الميزات",
    helpTipTelegram:
      "Telegram: بعد الإقران في الإعدادات › الهاتف، اضغط موافقة أو رفض على الطلب، أو أرسل ‎/pending لترى ما ينتظر. يجب أن يكون Sahkarmi مفتوحًا على كمبيوترك. إرسال ‎/ceo إلى البوت يرسل محادثتك إلى المدير التنفيذي.",
    helpTopicsTitle: "أسئلة وأجوبة",
    screenActivity: "إجراءات منعتها قواعد أذوناتك أو سألت عنها أو سمحت بها. تُزال الأسرار.",
    screenApprovals:
      "يسألك الزملاء هنا قبل الدفع أو الإرسال أو النشر أو التقديم. أنت تقرر، هنا أو على Telegram، وكل قرار يُظهر من اتخذه.",
    screenBusiness: "أهداف تضعها، مثل 40 طلبًا هذا الشهر، ومدى قربك منها.",
    screenCoworker: "اكتب مهمة في المربع أدناه. تظهر الردود والخطوات والملفات في هذه المحادثة.",
    screenFiles: "مجلد واحد يستطيع كل زميل القراءة منه والكتابة فيه. ضع الملفات هنا لمشاركتها.",
    screenKnowledge:
      "ملفات PDF وWord وExcel وPowerPoint والنصوص الخاصة بك، تُقرأ على هذا الكمبيوتر. يبحث فيها الزملاء ويذكرون الصفحة. اختياري: نزّل نموذجًا صغيرًا للبحث حسب المعنى.",
    screenMarketplace: "زملاء ومهارات جاهزة. أضف واحدًا ودوره محدد مسبقًا.",
    screenMemory:
      "حقائق يجب أن يتذكرها زملاؤك دائمًا، مثل الأسعار أو الطريقة التي تحب أن يُنجز بها العمل.",
    screenOrchestrator: "أعطِ هدفًا كبيرًا واحدًا لفريق من الزملاء. يتقاسمون العمل.",
    screenRoutines:
      "الروتين يشغّل الخطوات عبر الزملاء بالترتيب. استورد روتينًا محفوظًا لإعادة استخدامه.",
    screenSchedules: "مهام مضبوطة لتعمل لاحقًا أو تتكرر، مثل تقرير يومي. شغّلها أو أوقفها.",
    screenSettings:
      "اربط ذكاءً اصطناعيًا، وأضف المهارات والأدوات، وأعطها للزملاء في توزيع المهام، واضبط حد الذاكرة في الميزات، وغيّر اللغة والأذونات.",
    screenTasks: "العمل الأخير من كل زميل. يمكنك أيضًا أن تطلب من أي زميل شيئًا جديدًا.",
    screenUsage: "كم استهلك زملاؤك من حد كل ذكاء اصطناعي.",
    tipApproval:
      "زميلك يسأل قبل أن يتصرف. «السماح هذه المرة» يتيح له هذا الشيء وحده فقط؛ «عدم السماح» يوقفه. لا يحدث شيء حتى تختار.",
    tipChatFollowUp:
      "ليس كما تريد تمامًا؟ رد فقط بكلماتك، مثل «اجعله أقصر» أو «اكتبه بلغة أخرى». يواصل زميلك العمل على المهمة نفسها.",
    tipGotIt: "فهمت",
    tipKnowledge:
      "أضف قائمة أسعارك أو سياساتك أو ملاحظاتك هنا. يجيب الزملاء منها ويوضحون من أي ملف جاءت الإجابة.",
    tipMarketplace:
      "اختر زميلًا يناسب عملك واضغط إضافة. ينضم إلى فريقك جاهزًا للعمل، ويمكنك تغييره في أي وقت.",
    tipModels:
      "لست متأكدًا مما تختار؟ النموذج المجاني يعمل دون تسجيل دخول. سجّل الدخول لاحقًا بحسابك في Claude أو ChatGPT أو Gemini لإجابات أقوى.",
    tipRoutineEditor:
      "كل خطوة تذهب إلى زميل واحد وتسلّم نتيجتها إلى التالي. ضع «اسألني أولًا» قبل أي شيء يرسل أو ينشر أو يدفع. لا يعمل شيء حتى تضغط حفظ.",
    tipRoutineRun:
      "كل تشغيل مذكور هنا. إذا تعثرت خطوة، اضغط أعد التشغيل من هنا على تلك الخطوة؛ والخطوات التي قبلها لا تُعاد.",
    tipRoutinesStart:
      "جديد على الروتينات؟ اضغط جاهزة للبدء من روتين مكتمل، أو صِفه وقل ما تريد بكلماتك.",
    tipSchedules:
      "اجعل مهمة تتكرر وحدها: اختر زميلًا، واكتب المهمة واختر الوقت. يجب أن يكون Sahkarmi مفتوحًا في ذلك الوقت.",
    tipTurnOff: "إيقاف النصائح",
    tourApprovalsBody: "قبل الدفع أو الإرسال أو النشر، يطلب الزميل موافقتك هنا.",
    tourApprovalsTitle: "راجع ما يحتاجك",
    tourBack: "رجوع",
    tourBrowserBody:
      "افتح متصفح هذا الزميل لترى المواقع التي يستخدمها، أو تسجّل الدخول له، أو تتولى الأمر.",
    tourBrowserTitle: "شاهد زميلك يعمل",
    tourComposerBody: "اكتب ما تحتاجه واضغط إرسال. يبدأ زميلك العمل عليه.",
    tourComposerTitle: "ابدأ مهمة هنا",
    tourFinish: "إنهاء",
    tourNext: "التالي",
    tourSkip: "تخطٍّ",
    tourStep: "الخطوة {current} من {total}",
    usageAskNo: "لا، شكرًا",
    usageAskTitle: "هل تساعدنا في عدّ مستخدمي Sahkarmi؟",
    usageAskYes: "نعم، احسبني",
    usageCountHelp:
      "مرة يوميًا يرسل Sahkarmi رقمًا عشوائيًا أُنشئ لهذه النسخة، وإصدار التطبيق، وطريقة تثبيته، ومنطقتك الزمنية. لا يرسل أبدًا اسمك أو محادثاتك أو ملفاتك أو حساباتك. أوقفه في أي وقت.",
    usageCountLabel: "احسبني كمستخدم يومي",
    usageCountSaveFailed: "تعذّر حفظ هذا الاختيار. حاول مرة أخرى بعد قليل.",
    welcomeBody:
      "يمكن لزملائك بالذكاء الاصطناعي مساعدتك في العمل على المعلومات، واستخدام الأدوات، وأتمتة المهام.",
    welcomeConnect: "اربط ذكاءً اصطناعيًا",
    welcomeExplore: "استكشف الميزات",
    welcomeNeedsProvider: "اربط ذكاءً اصطناعيًا لتبدأ باستخدام زميلك.",
    welcomeNotNow: "ليس الآن",
    welcomeStart: "ابدأ مهمة",
    welcomeTitle: "مرحبًا بك في Sahkarmi",
  },
  de: {
    engineAutoTurnsHint:
      "Sahkarmi entscheidet bei jedem Start eines Kollegen: so viele, wie der freie Speicher dieses Computers zulässt, wobei 1,5 GB für System und Apps frei bleiben. Mindestens einer arbeitet immer.",
    engineAutoTurnsLabel: "Automatisch: nach freiem Speicher",
    engineCheckHint:
      "Läuft nach jeder Aufgabe im gemeinsamen Ordner, nur soweit deine Berechtigungsregeln es erlauben. Leer lassen zum Überspringen.",
    engineCheckLabel: "Prüfbefehl (Softwareprojekte, optional)",
    engineCheckPlaceholder: "Zum Beispiel: npm test",
    engineDismiss: "Ausblenden",
    engineInterruptedBody:
      "Sahkarmi wurde geschlossen (oder die KI hat gestoppt), während {name} daran gearbeitet hat.",
    engineInterruptedTitle: "Diese Aufgabe wurde vor dem Ende unterbrochen",
    engineMaxTurnsHint:
      "Die anderen warten und starten, sobald einer fertig ist. Auf einem langsamen Computer oder mit 8 GB Speicher niedriger stellen.",
    engineMaxTurnsLabel: "Kollegen, die gleichzeitig arbeiten",
    enginePlannedByCeo: "Geplant von {name}",
    enginePlannedByTemplate: "Standardplan",
    engineReplanned: "Plan {count}-mal zur Korrektur an den CEO zurückgegeben",
    engineReviewTitle: "Zweite Meinung",
    engineRunAgain: "Erneut ausführen",
    engineSaved: "Gespeichert",
    engineSettingsTitle: "Wie viel von diesem Computer Kollegen nutzen dürfen",
    engineUnverifiedHint:
      "Sahkarmi konnte dieses Ergebnis nicht selbst prüfen: Die Antwort nennt keine Dateien zum Ansehen.",
    engineVerdictFailed: "Prüfung fehlgeschlagen",
    engineVerdictPassed: "Geprüft",
    engineVerdictUnverified: "Nicht geprüft",
    engineWatchdogHint:
      "Ein Kollege, der so lange nichts schreibt und nichts tut, wird gestoppt, außer er wartet auf deine Freigabe.",
    engineWatchdogLabel: "Kollegen ohne Fortschritt stoppen nach (Minuten)",
    maxStepsHint:
      "Claude pausiert nach so vielen Schritten, damit es sich nicht endlos wiederholt; bitte es dann weiterzumachen. Für lange Aufgaben erhöhen.",
    maxStepsLabel: "Höchstzahl Schritte, bevor Claude pausiert",
    memoryAutomatic: "Automatisch",
    memoryAutomaticHint:
      "Kein App-Limit: Sahkarmi achtet nur auf den freien Speicher dieses Computers.",
    memoryCustomLabel: "Eigenes Limit (GB)",
    memoryForecast:
      "Beim jetzigen Anstieg (+{rate} MB pro Minute) ist das Limit in etwa {minutes} Minuten erreicht.",
    memoryIntro:
      "Wie viel RAM Sahkarmi und die gestarteten Kollegen-Programme zusammen nutzen dürfen. Laufende Arbeit wird nie wegen Speicher gestoppt; neue Hintergrundarbeit wartet, und ungenutzte Programme schließen sich, um Platz zu machen.",
    memoryLevelOk: "Innerhalb des Limits",
    memoryLevelOver: "Am Limit: Hintergrundarbeit wartet",
    memoryLevelWarn: "Nahe am Limit: Speicher wird gespart",
    memoryLimitTitle: "Speicherlimit",
    memoryMeasuring: "Wird gemessen…",
    memoryPcLow: "Dieser Computer hat wenig freien Speicher",
    memoryProcesses: "{count} Programme",
    memoryRecommended: "Empfohlen für diesen Computer: {limit}",
    memoryUseSuggestion: "Empfehlung übernehmen",
    memoryUsing: "Sahkarmi nutzt {used} von {limit}",
    memoryUsingNoLimit: "Sahkarmi nutzt {used} · dieser Computer hat {free} von {total} frei",
    memoryWarnHint:
      "Ab hier schließen sich ungenutzte Kollegen-Programme und Hintergrundarbeit wartet.",
    memoryWarnLabel: "Warnen und Speicher sparen ab (% des Limits)",
    memoryWhere: "Wohin der Speicher geht",
    meterCpu: "Prozessor {percent} %",
    meterPages: "{count} Browserseiten aktiv",
    performanceByCoworker: "Nach Kollege",
    performanceByModel: "Nach Modell",
    performanceDone: "Erledigt",
    performanceEmpty: "Noch keine fertigen Antworten erfasst.",
    performanceFailed: "Fehlgeschlagen",
    performanceHide: "Leistung ausblenden",
    performanceIntro:
      "Wie die Antworten der Kollegen auf diesem Computer liefen: Dauer, genutzte Schritte und Ergebnis. Nur auf diesem Computer gespeichert; nichts wird gesendet.",
    performanceMedian: "Typische Dauer",
    performanceRecent: "Letzte Antworten",
    performanceRefresh: "Aktualisieren",
    performanceShow: "Leistung anzeigen",
    performanceTitle: "Leistung",
    performanceTools: "Schritte pro Antwort",
    performanceTurns: "Antworten",
    teamCancel: "Abbrechen",
    teamCopied: "Kopiert",
    teamCopyReport: "Bericht kopieren",
    teamEffortHint:
      "Mehr Aufwand denkt länger und liefert bessere Arbeit, dauert aber länger und verbraucht mehr von deinem Limit.",
    teamEffortLabel: "Aufwand",
    teamLead: "Leitung: {name}",
    teamLogTitle: "Was passiert ist",
    teamMembersTitle: "Wer daran arbeitet",
    teamModelHint:
      "Die Teamleitung und neue Kollegen im Team nutzen diese KI. Deine bisherigen Kollegen behalten ihre eigene. Für große Ziele wähle eine bezahlte KI: Kostenlose KIs stoppen, wenn ihr Tageslimit aufgebraucht ist.",
    teamModelLabel: "KI-Modell des Teams",
    teamNeedsYou: "Das Team wartet auf dein OK, bevor es weitermachen kann:",
    teamOpenToDecide: "Öffnen und entscheiden",
    teamPause: "Pausieren",
    teamPlanning: "{name} liest dein Ziel und plant die Schritte…",
    teamReportTitle: "Abschlussbericht",
    teamResult: "Was zurückgegeben wurde",
    teamResume: "Fortsetzen",
    teamRunsTitle: "Deine Projekte",
    teamStartFailed: "Das Projekt konnte nicht starten: {reason}",
    teamStarting: "Startet…",
    teamStatusBlocked: "Blockiert",
    teamStatusCompleted: "Erledigt",
    teamStatusFailed: "Fehlgeschlagen",
    teamStatusIdle: "Bereit",
    teamStatusPaused: "Pausiert",
    teamStatusPending: "Wartet",
    teamStatusPlanning: "Plant",
    teamStatusRepairing: "Wird repariert",
    teamStatusRunning: "Arbeitet",
    teamStatusWaiting: "Wartet",
    teamStepsTitle: "Schritte",
    teamWaiting:
      "Wartet auf dein OK zu „{title}“. Entscheide in Freigaben oder in Telegram; danach läuft das Projekt von selbst weiter.",
    intelAccuracy: "Vorhersagen mit dem echten Ergebnis verglichen: bisher {scored}.",
    intelAddNote: "Notiz hinzufügen",
    intelAdvice: "Rat",
    intelAnalyse: "Plan prüfen",
    intelApplied: "angewendet",
    intelAskButton: "Kollegen einstufen",
    intelAskHint:
      "Beschreibe eine Aufgabe. Sahkarmi ordnet die Kollegen dieses Arbeitsbereichs nach ihrer Bilanz bei solcher Arbeit. Nur ein Rat: Nichts wird gesendet.",
    intelAskPlaceholder: "Zum Beispiel: Den monatlichen Verkaufsbericht erstellen",
    intelAskTitle: "Wer sollte das machen?",
    intelBad: "Nicht gut",
    intelBottlenecks: "Wo die Arbeit hängt (30 Tage)",
    intelCancel: "Abbrechen",
    intelColCoworker: "Kollege",
    intelColFailed: "Fehlgeschlagen",
    intelColKind: "Art der Arbeit",
    intelColScore: "Wertung",
    intelColSuccess: "Erfolg",
    intelColTasks: "Aufgaben",
    intelColTime: "Typische Dauer",
    intelColVerified: "Geprüft",
    intelColWait: "Wartezeit",
    intelConfidence: "Sicherheit: {level}",
    intelControlsHint:
      "Wenn du Intelligenz in Einstellungen › Funktionen ausschaltest, stoppt sie sofort. Du kannst die Fehlervorhersage auch auf eine frühere Version zurücksetzen oder alles Gelernte in diesem Arbeitsbereich vergessen.",
    intelControlsTitle: "Lernen rückgängig machen",
    intelCritical: "längste Kette",
    intelDecisionsEmpty: "Noch keine Entscheidungen. Teamläufe erzeugen sie.",
    intelDecisionsTitle: "Entscheidungen",
    intelDelete: "Löschen",
    intelDurationError:
      "Zeitschätzungen lagen bei {count} Aufgaben meist um etwa {percent} % daneben.",
    intelEdit: "Korrigieren",
    intelExclude: "Weglassen",
    intelFailureRisk: "Fehlerrisiko: {percent} %",
    intelForecastTitle: "Prognose",
    intelGood: "Gut",
    intelGradeFailed: "Fehlgeschlagen",
    intelGradeInconclusive: "Nicht prüfbar",
    intelGradePartial: "Teilweise geprüft",
    intelGradeRunning: "Läuft",
    intelGrades:
      "Geprüft {verified} · teilweise {partial} · fehlgeschlagen {failed} · nicht prüfbar {inconclusive}",
    intelGradeVerified: "Geprüft",
    intelInclude: "Wieder mitzählen",
    intelIssues: "Gefundene Probleme",
    intelKindOfWork: "Art der Arbeit: {category}",
    intelLastError: "Letztes Problem: {error}",
    intelLearnable:
      "{labelled} von {finished} fertigen Arbeiten lehren etwas ({feedback} mit deinem 👍/👎, {excluded} weggelassen).",
    intelLoading: "Wird geladen…",
    intelMemory:
      "Speicher: {free} MB frei von {total} MB ({pressure}). Ein aufwendiger Kollegen-Durchgang braucht etwa {heavy} MB.",
    intelModeAdaptive: "Lernt und passt an",
    intelModeHintAdaptive:
      "Teamläufe dürfen eine Aufgabe einem Kollegen mit klar besserer Bilanz geben, anderen Kollegen Probeaufgaben geben, wenn der übliche bei dieser Arbeit schwach ist, einen fehlenden Kollegen ersetzen und eine Aufgabe stoppen, die zweimal gleich scheitert. Jede Entscheidung steht unten.",
    intelModeHintObserve:
      "Sahkarmi erfasst fertige Arbeit, lernt daraus und gibt Rat. Es ändert nichts. Anpassende Teamläufe kannst du in Einstellungen › Funktionen einschalten.",
    intelModeHintOff:
      "Nichts wird erfasst. Schalte „Intelligenz: aus fertiger Arbeit lernen“ in Einstellungen › Funktionen ein.",
    intelModelNotUseful:
      "Nicht im Einsatz: Nach {updates} Beispielen sagt sie noch nicht besser voraus als der einfache Durchschnitt. Stattdessen zählt die eigene Bilanz jedes Kollegen.",
    intelModelNotYet:
      "Lernt: bisher {updates} Beispiele. Sie wird erst ab 30 Beispielen genutzt und nur, wenn sie die einfache Fehlerquote schlägt.",
    intelModelTitle: "Fehlervorhersage",
    intelModelUseful:
      "Im Einsatz: gelernt aus {updates} Beispielen. Sie sagt besser voraus als der einfache Durchschnitt.",
    intelModeObserve: "Beobachtet",
    intelModeOff: "Aus",
    intelNoErrors: "Keine wiederholten Fehler.",
    intelNoIssues: "Keine Probleme gefunden.",
    intelNoOverload: "Kein Kollege ist überlastet.",
    intelNoteFact: "Fakt",
    intelNotePlaceholder: "z. B. Emma kümmert sich um alle Steuersachen",
    intelNotePreference: "Vorliebe",
    intelNotesEmpty: "Noch keine Notizen.",
    intelNotesHint:
      "Kurze Notizen aus fertiger Arbeit. Was ein Kollege selbst schreibt, gilt als nicht vertrauenswürdig und wird nie für Entscheidungen genutzt. Korrigiere oder lösche jede Notiz.",
    intelNotesTitle: "Notizen und Lehren",
    intelPick: "Wahl: {name}",
    intelPlanSummary:
      "{steps} Schritte in {layers} Stufen, bis zu {parallel} gleichzeitig. Geschätzte Restzeit: {time}. Chance, dass jeder restliche Schritt gelingt: {chance} %.",
    intelPredictedVsActual:
      "Vorhergesagt {predicted} % Risiko · dauerte {took} (geschätzt {estimated})",
    intelQueueRow: "{name}: {queued} wartend, etwa {wait} bis abgearbeitet",
    intelRecentEmpty: "Noch nichts erfasst. Fertige Arbeit der Kollegen erscheint hier.",
    intelRecentTitle: "Letzte Arbeit und ihre Belege",
    intelRecorded: "Erfasste Arbeit",
    intelRecordEmpty: "In diesem Arbeitsbereich ist noch keine fertige Arbeit erfasst.",
    intelRecordTitle: "Bilanz nach Art der Arbeit",
    intelRefresh: "Aktualisieren",
    intelRepeatedErrors: "Wiederholte Fehler (14 Tage)",
    intelReset: "Alles Gelernte vergessen",
    intelResetConfirm:
      "Alle Einträge, Notizen, Entscheidungen und die Fehlervorhersage für diesen Arbeitsbereich löschen? Chats und Dateien bleiben unberührt. Das kann nicht rückgängig gemacht werden.",
    intelResourcesHint:
      "Auf diesem Computer gemessen, nicht geschätzt. Die Prozessorzeit kann andere gleichzeitige Arbeit enthalten.",
    intelResourcesTitle: "Was es kostet",
    intelResourcesTotals:
      "{ops} Aktionen, insgesamt {ms} ms, {cpu} ms Prozessorzeit. Sahkarmi nutzt {rss} MB Arbeitsspeicher. Gespeicherte Daten: {db}.",
    intelRollback: "Auf Version zurücksetzen",
    intelRollbackNone: "Noch keine früheren Versionen.",
    intelRoutingTitle: "Wer in einem Teamprojekt welche Aufgabe bekommt",
    intelRunsEmpty: "Noch keine Teamläufe.",
    intelRunsHint:
      "Prüft den Plan eines Teamlaufs: Reihenfolge, die längste Schrittkette, geschätzte Zeit, Risiken und Probleme wie Schleifen oder zwei Aufgaben, die in dieselbe Datei schreiben.",
    intelRunsTitle: "Planprüfung für Teamläufe",
    intelRuntimes: "Sahkarmi und seine KI-Werkzeuge gerade",
    intelSave: "Speichern",
    intelSimilar: "Ähnliche frühere Arbeit",
    intelSourceEstimate: "Schätzung",
    intelSourceHistory: "gemessen",
    intelSourceModel: "Modell",
    intelStatusTitle: "Was es weiß",
    intelStorage: "{outcomes} Einträge, {experiences} Notizen, {size} auf der Festplatte.",
    intelSuggestions: "Vorgeschlagene Änderungen",
    intelTypicalTime: "Typische Dauer: {median} (langsam: {slow})",
    mcpxAdapter: "Web-API verbinden",
    mcpxAdapterAdd: "Adapter hinzufügen (aus)",
    mcpxAdapterNote:
      "Sahkarmi schreibt einen kleinen MCP-Adapter, der die Web-API dieses Projekts nur auf diesem Computer aufruft (127.0.0.1). Starte zuerst selbst den Server des Projekts; dann drücke Server testen.",
    mcpxAddCandidate: "Hinzufügen",
    mcpxAddedOff:
      "Ein neuer Server bleibt aus, bis Server testen erfolgreich ist. Sahkarmi testet direkt nach dem Hinzufügen.",
    mcpxAllCoworkers: "Alle Kollegen",
    mcpxApprove: "Freigeben und installieren",
    mcpxApproveNote:
      "Nur diese Schritte laufen, in dieser Reihenfolge. Nichts wird aus der README übernommen, und außerhalb dieses Ordners und des Werkzeugordners von Sahkarmi ändert sich nichts.",
    mcpxApproveTitle: "Diese Installation freigeben?",
    mcpxCandidateTemplate: "Noch eine Vorlage ({tokens}): bitte ausfüllen.",
    mcpxChooseCoworkers: "Welche Kollegen diesen Server bekommen",
    mcpxChooseWay: "Wähle, wie er laufen soll",
    mcpxConflict: "{names} gibt es schon. Durch den eingefügten ersetzen?",
    mcpxCoworkers: "Kollegen",
    mcpxCwd: "Startordner (optional)",
    mcpxDiag_auth:
      "Der Server sagt, der Schlüssel oder Token fehlt oder ist falsch. Bearbeite den Server und prüfe ihn.",
    mcpxDiag_buildTools:
      "Er braucht Build-Werkzeuge (C++- oder Rust-Compiler), die Sahkarmi nicht installiert. Wähle ein fertiges Paket oder einen anderen Server.",
    mcpxDiag_commandNotFound:
      "Das Programm ließ sich nicht starten: Es ist nicht installiert, oder Sahkarmi findet es nicht. Installiere es und drücke dann Neu prüfen.",
    mcpxDiag_exited: "Der Server hat direkt nach dem Start gestoppt. Seine Ausgabe steht unten.",
    mcpxDiag_firstRunTimeout:
      "Beim ersten Start hat er wohl noch heruntergeladen. Versuch es erneut und warte etwas länger.",
    mcpxDiag_longPath:
      "Ein Dateipfad wurde länger, als Windows erlaubt (260 Zeichen). Sahkarmi installiert jetzt in einen kürzeren Ordner: Drücke Erneut installieren. Oder schalte lange Pfade in Windows ein.",
    mcpxDiag_moduleMissing:
      "Der Server ist gestartet, aber ihm fehlen Teile (nicht installiert oder im falschen Ordner gestartet).",
    mcpxDiag_noReply:
      "Das Programm ist gestartet, hat aber nie wie ein MCP-Server geantwortet. Vielleicht ist es keiner, oder es wartet auf etwas.",
    mcpxDiag_notMcp:
      "Dieses Programm ist eine Web-App oder API, kein MCP-Server: Es hat eine Webadresse geöffnet, statt zu antworten. Nutze es stattdessen als Fähigkeit.",
    mcpxDiag_pathNotFound:
      "Ein Ordner oder eine Datei in den Einstellungen existiert nicht. Bearbeite den Server.",
    mcpxDiag_portInUse:
      "Der Server will einen Netzwerkport öffnen, der schon belegt ist, oft weil eine weitere Kopie läuft. Schalte Gemeinsam ein, damit nur eine Kopie läuft.",
    mcpxDiag_pythonVersion: "Er braucht eine andere Python-Version (3.11 ist am sichersten).",
    mcpxDiag_stdoutNoise:
      "Der Server gibt normalen Text aus, wo MCP-Nachrichten hingehören. Suche eine Option --quiet oder stdio, oder sag es seinem Autor.",
    mcpxDiag_storeStub:
      "Windows hat statt Python den Microsoft Store geöffnet: Es ist kein echtes Python installiert.",
    mcpxDiag_unknown: "Etwas ist schiefgelaufen. Die Ausgabe des Servers steht unten.",
    mcpxDownload: "Herunterladen",
    mcpxEvidence: "Woher Sahkarmi das weiß",
    mcpxFix_edit: "Server bearbeiten",
    mcpxFix_installNode: "Node.js für mich installieren",
    mcpxFix_installPython: "Python 3.11 für mich installieren",
    mcpxFix_installUv: "uv für mich installieren",
    mcpxFix_recheck: "Neu prüfen",
    mcpxFix_reinstall: "Erneut installieren",
    mcpxFix_retryLong: "Erneut versuchen (länger warten)",
    mcpxFix_shared: "Eine Kopie für alle laufen lassen",
    mcpxFix_skillRoute: "Anders nutzen",
    mcpxFolder: "Ordner",
    mcpxGetIt: "Download-Seite",
    mcpxGetPexels: "Kostenlosen Pexels-Schlüssel holen",
    mcpxHeavy:
      "Dieser ist groß (Video-, Sprach- oder KI-Bibliotheken). Lass immer nur eine Kopie laufen: Er kann einen Computer mit 8 GB Speicher bremsen.",
    mcpxHeavyServer:
      "Dieser Server lädt große Bibliotheken. Schalte Gemeinsam ein, damit er nicht in jedem Chat neu startet.",
    mcpxInstallDone:
      "Installiert. Prüfe das Testergebnis in der Liste unten und schalte ihn dann ein.",
    mcpxInstallFailed: "Die Installation hat gestoppt: {reason}",
    mcpxInstallForMe: "Für mich installieren",
    mcpxInstalling: "Wird installiert… das kann ein paar Minuten dauern.",
    mcpxInstallLog: "Details anzeigen",
    mcpxKeep: "Meinen behalten",
    mcpxKindBuild: "Es ist ein MCP-Server, muss aber zuerst aus dem Quellcode installiert werden.",
    mcpxKindHttp: "Es ist ein gehosteter MCP-Server (eine Webadresse).",
    mcpxKindNotMcp: "Das ist kein MCP-Server.",
    mcpxKindStdio: "Es ist ein MCP-Server: Kollegen können seine Werkzeuge nutzen.",
    mcpxKindUnknown: "Sahkarmi konnte nicht erkennen, was das ist.",
    mcpxLastChecked: "Geprüft {time}",
    mcpxNeeds: "Dieser Computer braucht: {tools}",
    mcpxNeedsTest:
      "Neuer Server: Drücke Server testen. Du kannst ihn einschalten, sobald der Test klappt.",
    mcpxNotMcpApi: "Es betreibt einen eigenen kleinen Webserver (eine API) auf deinem Computer.",
    mcpxNotMcpCli:
      "Es ist ein Programm, das du mit getippten Befehlen startest (ein Kommandozeilen-Werkzeug).",
    mcpxNotMcpWebapp: "Es ist eine App, die sich in deinem Webbrowser öffnet.",
    mcpxNotMcpWhy:
      "Kollegen können es nicht als MCP-Werkzeug einbinden, und als MCP-Server würde es nur scheitern. Sahkarmi kann es für dich installieren und eine Fähigkeit schreiben, die Kollegen erklärt, wie man es startet. Du gibst jeden Lauf frei.",
    mcpxOptional: "optional",
    mcpxPinned: "Geprüfte Version: {commit}.",
    mcpxProblemMissingCommand:
      "Windows findet „{command}“ auf diesem Computer nicht, also bekommen Kollegen die Werkzeuge dieses Servers nicht. Installiere es oder bearbeite den Server mit dem vollen Pfad, dann drücke Neu prüfen.",
    mcpxProblemMissingEnv: "Dieser Server braucht {name}. Bearbeite den Server und füge es hinzu.",
    mcpxProblemMissingFile:
      "Die Datei „{path}“ existiert nicht. Prüfe den Ordner oder lade den Server zuerst herunter.",
    mcpxProblemMissingFolder:
      "Der Ordner „{path}“ existiert nicht. Bearbeite den Server und nimm den Ordner, in dem der Server wirklich liegt.",
    mcpxProblemPlaceholder:
      "Das ist eine Vorlage: Ersetze „{token}“ durch den echten Wert (zum Beispiel den Ordner des Servers) und schalte ihn dann ein.",
    mcpxProblemPlaceholderKey:
      "Das ist eine Vorlage: {key} steht noch auf „{token}“. Bearbeite den Server und trage den echten Wert ein.",
    mcpxProblemStoreStub:
      "„{command}“ ist nur die Microsoft-Store-Verknüpfung, kein echtes Python. Installiere Python 3.11 und drücke dann Neu prüfen.",
    mcpxRecheck: "Neu prüfen",
    mcpxRecheckHint:
      "Gerade etwas installiert? Drücke Neu prüfen: Sahkarmi sucht es erneut, ohne Neustart.",
    mcpxReplace: "Ersetzen",
    mcpxRequired: "erforderlich",
    mcpxShared: "Gemeinsam: einmal für alle Kollegen starten (spart Speicher; stoppt bei Leerlauf)",
    mcpxShowDetails: "Was der Server ausgegeben hat",
    mcpxSize: "Etwa {min} bis {max}",
    mcpxSizeUnknown: "Größe unbekannt",
    mcpxSkillDone: "Fertig. Die Fähigkeit „{name}“ ist in Einstellungen › Fähigkeiten.",
    mcpxSkillIntro:
      "Dieses Projekt ist ein normales Programm, kein MCP-Server. Sahkarmi kann es in einem eigenen Ordner installieren und eine kurze Fähigkeit schreiben, damit deine Kollegen es für dich starten (du gibst jeden Lauf frei).",
    mcpxSkillKeys:
      "Vor dem ersten Video braucht es einen kostenlosen Pexels-Schlüssel (Stockvideos) und eine KI, die das Skript schreibt (dein eigener Schlüssel oder ein kostenloser). Die Stimme ist kostenlos.",
    mcpxSkillOutput:
      "Fertige Videos werden im Ordner MoneyPrinterTurbo gespeichert. Drücke Im Ordner zeigen, um ihn zu öffnen.",
    mcpxSkillTitle: "„{name}“ als Fähigkeit nutzen",
    mcpxSomeCoworkers: "{count} Kollegen",
    mcpxSource: "Von",
    mcpxStep_build: "Bauen",
    mcpxStep_clone: "Code in der geprüften Version herunterladen",
    mcpxStep_dockerPull: "Docker-Image herunterladen",
    mcpxStep_downloadNode: "Node.js (portabel) in den Werkzeugordner von Sahkarmi laden",
    mcpxStep_downloadUv: "uv (Python-Paketmanager) in den Werkzeugordner von Sahkarmi laden",
    mcpxStep_npm: "Das Node.js-Paket in einen eigenen Ordner installieren",
    mcpxStep_pip: "Das Paket installieren (geprüfte Version)",
    mcpxStep_pythonInstall: "Eine private Python-Kopie holen (ändert dein System nicht)",
    mcpxStep_save: "Den Server speichern (ausgeschaltet)",
    mcpxStep_skill: "Eine Sahkarmi-Fähigkeit hinzufügen, die Kollegen die Nutzung erklärt",
    mcpxStep_test: "Testen: verbinden und Werkzeuge auflisten",
    mcpxStep_venv: "Eine eigene Python-Umgebung dafür anlegen",
    mcpxStep_verify: "Prüfen, ob das Programm startet",
    mcpxTest: "Server testen",
    mcpxTestFailed: "Test fehlgeschlagen: {reason}",
    mcpxTesting:
      "Wird getestet… der erste Lauf kann bis zu einer Minute dauern, während er herunterlädt.",
    mcpxTestOk: "Funktioniert: {count} Werkzeuge ({names}).",
    mcpxTestOkNone: "Er startet, bietet aber keine Werkzeuge.",
    mcpxTools: "Werkzeuge",
    mcpxUnknownHint:
      "Keine MCP-Einstellungen, Paketdatei oder MCP-Code gefunden. Wenn die README MCP-JSON zeigt, füge es oben ins Feld ein.",
    mcpxUseAsSkill: "Als Fähigkeit nutzen",
    checkBrowser: "Den Browser beobachten",
    checkBrowserHint:
      "Klicke oben in einem Chat auf Browser, um deinem Kollegen zuzusehen. Klicke auf Übernehmen, um ihn selbst zu nutzen.",
    checkProvider: "Eine KI verbinden",
    checkProviderAction: "Verbinden",
    checkProviderHint: "Deine Kollegen brauchen eine KI zum Denken und Antworten.",
    checkTask: "Starte deine erste Aufgabe",
    checkTaskAction: "Aufgabe starten",
    checkTaskHint: "Tippe ins Chatfeld, was du brauchst, und drücke Senden.",
    checkTools: "Fähigkeiten oder Werkzeuge hinzufügen",
    checkToolsAction: "Fähigkeiten öffnen",
    checkToolsHint:
      "Fähigkeiten sind Schritte, denen ein Kollege folgt. MCP-Server verbinden Werkzeuge, die dein Kollege nutzen kann, zum Beispiel GitHub.",
    checkWorkflow: "Eine Routine wiederverwenden",
    checkWorkflowAction: "Routinen öffnen",
    checkWorkflowHint:
      "Eine Routine führt dieselben Schritte erneut aus. Importiere eine gespeicherte Routine, um sie wiederzuverwenden.",
    crewPickerLabel: "3D-Roboter",
    crewPickRobot: "Roboter {name} verwenden",
    helpAAddNow:
      "Ja. Tippe sie ein und drücke Jetzt zu dieser Aufgabe hinzufügen. Der Kollege übernimmt deine neue Anweisung und macht mit derselben Aufgabe weiter; er fängt nicht neu an. Drücke stattdessen Senden, wenn es warten soll, bis die aktuelle Aufgabe fertig ist.",
    helpAApprovals:
      "Vor allem, was etwas sendet, postet, bezahlt, löscht oder deinen Computer ändert, fragt dich ein Kollege. „Einmal erlauben“ erlaubt nur diese eine Aktion; „Nicht erlauben“ stoppt sie. Du kannst hier oder in Telegram antworten.",
    helpAContact:
      "Schreib uns an sahkarmi.site@gmail.com, was du versucht hast, mit einem Screenshot. Du kannst auch Zeig mir alles drücken für eine kurze Tour.",
    helpADescribe:
      "Ja. Drücke in Routinen auf Beschreiben und sag, was passieren soll, wann und wer es tun soll. Dein CEO entwirft die Schritte; du prüfst sie und drückst Speichern. Vorher läuft nichts.",
    helpAFirstTask:
      "Wähle links einen Kollegen, tippe unten ins Feld in einfachen Worten, was du brauchst, und drücke Enter. Antworten, Schritte und Dateien erscheinen im Chat. Mit der Büroklammer fügst du eine Datei hinzu, mit dem Mikrofon sprichst du.",
    helpAFree:
      "Ja. Starte mit dem kostenlosen Modell, ohne Anmeldung. Für stärkere Antworten melde dich in Einstellungen › KI & Modelle mit deinem eigenen Claude-, ChatGPT- oder Gemini-Konto an; dort gelten die Limits deines Tarifs.",
    helpAInterrupted:
      "Die Aufgabe hat vor dem Ende gestoppt, zum Beispiel weil die App geschlossen wurde. Drücke bei dieser Nachricht erneut Senden, um sie noch einmal zu schicken.",
    helpAllDone:
      "Du hast die wichtigsten Funktionen ausprobiert. Die Hilfe bleibt hier, wenn du sie brauchst.",
    helpAModels:
      "Bleib beim kostenlosen Modell, solange du ausprobierst. Wenn du bessere Antworten willst, öffne Einstellungen › KI & Modelle und melde dich an. Jeder Kollege kann über das Menü über seinem Chat eine andere KI nutzen.",
    helpAPhone:
      "Ja, auf zwei kostenlose Arten, beide in Einstellungen › Telefon. Gleiches WLAN oder Tailscale: Anfragen erlauben, chatten und Routinen starten über eine private Seite auf deinem Handy; einmal einrichten mit der kostenlosen Tailscale-App und einem QR-Code. Telegram: Tippe auf Freigeben oder Ablehnen, oder sende /pending. In beiden Fällen muss Sahkarmi auf deinem Computer laufen (das Infobereich-Symbol reicht).",
    helpAPickModel:
      "Wähle unter dem Nachrichtenfeld die KI für diesen Chat und ihren Aufwand. Niedrig ist schnell für kleine Aufgaben. Hoch oder Max denkt länger und arbeitet bei großen Aufgaben besser, dauert aber länger und verbraucht mehr von deinem Limit. Deine Wahl bleibt für diesen Chat gespeichert.",
    helpAPrivacy:
      "Auf deinem Computer. Deine Chats, Dateien, dein Gedächtnis und Wissen bleiben hier. Eine Nachricht geht nur an die KI, die du für diesen Kollegen gewählt hast.",
    helpAReadyMade:
      "Ja. Drücke in Routinen auf Vorlagen für 10 häufige Geschäftsaufgaben, etwa eine wöchentliche Steuerprüfung, Zahlungserinnerungen und einen Verkaufsbericht am Montag. Drücke Verwenden, ändere, was du willst, und speichere.",
    helpARerun:
      "Nein. Öffne die Routine, finde den Schritt im letzten Lauf und drücke Ab hier neu starten. Dieser Schritt und die folgenden laufen erneut; frühere Ergebnisse und Freigaben werden wiederverwendet.",
    helpARoutine:
      "Eine Routine ist Arbeit, die von selbst läuft: eine Liste von Schritten, jeder von einem Kollegen erledigt, dessen Ergebnis an den nächsten geht. Starte sie mit Jetzt ausführen oder nach Zeitplan, zum Beispiel jeden Montag um 9 Uhr.",
    helpASteps:
      "Kollege erledigt eine Aufgabe: Ein Kollege macht die Arbeit. Ja/Nein-Prüfung: Ein Kollege beantwortet eine Frage, und Nein stoppt die Routine oder springt weiter. Frag mich zuerst: wartet auf deine Freigabe. Ergebnis senden: legt das Ergebnis in eine Datei oder schickt es an dein Telegram.",
    helpASwitchAccount:
      "Öffne Einstellungen › KI & Modelle, drücke neben ChatGPT oder Claude auf Trennen, dann auf Verbinden und melde dich mit dem anderen Konto an. Deine Kollegen, Chats und Dateien bleiben, wie sie sind. Hinweis: Die ChatGPT-Anmeldung wird mit der Codex-App auf diesem Computer geteilt.",
    helpATeamProject:
      "Öffne Teamprojekt, schreib das Ziel in ein oder zwei Zeilen (zum Beispiel: einen Diwali-Angebotspost, eine Preisliste und eine WhatsApp-Nachricht für Kunden erstellen) und drücke Projekt starten. Eine Teamleitung plant die Schritte, holt für jede Art von Arbeit einen Kollegen dazu, und sie arbeiten nebeneinander. Du siehst jeden Schritt, kannst pausieren oder stoppen und bekommst am Ende einen Bericht.",
    helpAVoice:
      "Ja. Drücke das Mikrofon und wähle die Sprache unter Ich spreche. Beim ersten Mal fragt Sahkarmi, ob diese Sprache einmal heruntergeladen werden soll (danach geht es ohne Internet). Sprich, prüfe den Text und sende dann.",
    helpClose: "Hilfe schließen",
    helpDone: "Fertig",
    helpGettingStarted: "Erste Schritte",
    helpGroupConnect: "Telefon, Browser und Werkzeuge",
    helpGroupFix: "Wenn etwas schiefgeht",
    helpGroupRoutines: "Routinen (automatische Arbeit)",
    helpGroupSafety: "Freigaben und Datenschutz",
    helpGroupStart: "Loslegen",
    helpGroupTeam: "Dein Team",
    helpHideChecklist: "Ausblenden",
    helpNoResults:
      "Keine Antwort passt zu „{query}“. Versuch ein einfacheres Wort oder schreib uns an sahkarmi.site@gmail.com.",
    helpOptional: "Optional",
    helpQAddNow: "Kann ich eine Anweisung hinzufügen, während ein Kollege arbeitet?",
    helpQApprovals: "Warum fragt mich ein Kollege, bevor er handelt?",
    helpQAssign: "Wie lege ich fest, wer eine App oder ein Werkzeug nutzen darf?",
    helpQBrowser: "Wie nutzen Kollegen Websites?",
    helpQCeo: "Wie verteilt der CEO die Arbeit?",
    helpQContact: "Ich brauche noch Hilfe.",
    helpQCrew: "Wie gebe ich einem Kollegen ein 3D-Gesicht?",
    helpQDeleteWorkspace: "Wie lösche ich einen Arbeitsbereich?",
    helpQDescribe: "Kann Sahkarmi eine Routine für mich bauen?",
    helpQErrors: "Etwas ist fehlgeschlagen. Was tun?",
    helpQFirstTask: "Wie gebe ich einem Kollegen eine Aufgabe?",
    helpQFree: "Ist Sahkarmi wirklich kostenlos?",
    helpQInterrupted: "Bei meiner Nachricht steht Unterbrochen. Was nun?",
    helpQMcp: "Wie füge ich einen Werkzeugserver (MCP) hinzu?",
    helpQModels: "Welche KI soll ich wählen?",
    helpQPickModel: "Wie wähle ich die KI und wie gründlich sie denkt?",
    helpQPrivacy: "Wo werden meine Chats und Dateien gespeichert?",
    helpQPublishing: "Wie bleibt das Posten in sozialen Medien sicher?",
    helpQReadyMade: "Gibt es fertige Routinen?",
    helpQRerun: "Ein Schritt ist fehlgeschlagen. Muss ich neu anfangen?",
    helpQRoutine: "Was ist eine Routine?",
    helpQSlow: "Mein Computer wirkt langsam. Kann ich Sahkarmi begrenzen?",
    helpQSteps: "Was machen die Schrittarten?",
    helpQSwitchAccount: "Wie nutze ich ein anderes ChatGPT- oder Claude-Konto?",
    helpQTeamProject: "Wie lasse ich ein ganzes Team eine große Aufgabe erledigen?",
    helpQTelegram: "Kann ich Sahkarmi vom Handy aus nutzen?",
    helpQVoice: "Kann ich Bengalisch oder Hindi sprechen?",
    helpReset: "Hinweise zurücksetzen",
    helpResetCancel: "Abbrechen",
    helpResetConfirm: "Willkommenskarte und Checkliste wieder anzeigen?",
    helpResetDone: "Erledigt. Die Willkommenskarte erscheint in einem leeren Chat.",
    helpResetYes: "Ja, zurücksetzen",
    helpSearch: "Hilfe durchsuchen",
    helpShowAll: "Alle anzeigen ({count})",
    helpShowChecklist: "Anzeigen",
    helpShowFewer: "Weniger anzeigen",
    helpShowMeAround: "Zeig mir alles",
    helpTeamTitle: "Dein Team",
    helpThisScreen: "Über diese Ansicht",
    helpTipAssign:
      "Wer was nutzen darf: Einstellungen › Zuweisungen listet jede API, App, Fähigkeit und jeden MCP-Server, wer sie hat und ob sie bereit ist oder was fehlt. Drücke Zuweisen, um sie allen, einem Arbeitsbereich oder ausgewählten Kollegen zu geben.",
    helpTipBrowser:
      "Browser: Jeder Kollege hat einen eigenen Browser und eigene Anmeldungen, also melde dich einmal in jedem Kollegen an, der eine Website braucht. Länger ungenutzte Seiten schlafen, damit die App leicht bleibt; beim Öffnen wachen sie auf, weiterhin angemeldet.",
    helpTipCeo:
      "CEO: Öffne oben links das Arbeitsbereich-Menü, wähle Team und CEO und such einen Kollegen aus. Gib ihm eine Aufgabe; er verteilt die Arbeit, sammelt die Ergebnisse und berichtet dir. Freigaben entscheidet er nur für die Arten, die du ankreuzt, für 24 Stunden.",
    helpTipCrew:
      "3D-Roboter: Öffne die Einstellungen eines Kollegen, drücke auf sein Bild und wähle einen Roboter. Er bewegt sich, während der Kollege arbeitet. In einem leeren Chat drückst du auf einen Roboter, um ihn diesem Kollegen zu geben.",
    helpTipDeleteWorkspace:
      "Arbeitsbereich löschen: Wähle in Team und CEO, ob seine Kollegen verschoben oder mitgelöscht werden, und bestätige. Dateien, die sie gespeichert haben, bleiben auf deinem Computer.",
    helpTipErrors:
      "Wenn etwas fehlschlägt, sagt die Nachricht in einfachen Worten, was passiert ist und was als Nächstes zu tun ist, zum Beispiel eine App neu verbinden oder später erneut versuchen.",
    helpTipMcp:
      "Werkzeugserver: Füge einen in Einstellungen › MCP-Server hinzu und drücke Server testen; er wird erst nach bestandenem Test eingeschaltet. Fällt ein Server während einer Aufgabe aus, lässt Sahkarmi ihn eine Weile weg, sagt dir welchen und sendet deine Nachricht erneut.",
    helpTipMemory:
      "Speicherlimit: Einstellungen › Funktionen › Speicherlimit. Lege fest, wie viel RAM Sahkarmi nutzen darf. Es warnt früh, zeigt, wann das Limit beim jetzigen Tempo erreicht wird, und lässt neue Hintergrundarbeit warten, damit dein Computer schnell bleibt. Laufende Arbeit wird nie gestoppt.",
    helpTipPublishing:
      "Posten: Wenn ein Kollege zum ersten Mal auf Facebook, Instagram oder LinkedIn postet, gibst du das Konto frei, mit dem er angemeldet ist. Danach stoppt er, wenn ein anderes Konto angemeldet ist oder das Konto nicht bestätigt werden kann. Ein verknüpftes Konto kannst du in Team und CEO entfernen.",
    helpTipsHint:
      "Ein kurzer Tipp, wenn du eine Funktion zum ersten Mal erreichst. Jeder erscheint nur einmal.",
    helpTipsLabel: "Tipps neben Funktionen",
    helpTipTelegram:
      "Telegram: Nach dem Koppeln in Einstellungen › Telefon tippst du bei einer Anfrage auf Freigeben oder Ablehnen, oder sendest /pending, um zu sehen, was wartet. Sahkarmi muss auf deinem Computer geöffnet sein. Mit /ceo an den Bot geht dein Chat an den CEO.",
    helpTopicsTitle: "Fragen und Antworten",
    screenActivity:
      "Aktionen, die deine Berechtigungsregeln blockiert, nachgefragt oder erlaubt haben. Geheimnisse sind entfernt.",
    screenApprovals:
      "Kollegen fragen hier, bevor sie bezahlen, senden, posten oder etwas einreichen. Du entscheidest, hier oder in Telegram, und jede Entscheidung zeigt, wer sie getroffen hat.",
    screenBusiness:
      "Ziele, die du setzt, etwa 40 Bestellungen in diesem Monat, und wie nah du dran bist.",
    screenCoworker:
      "Tippe unten eine Aufgabe ein. Antworten, Schritte und Dateien erscheinen in diesem Chat.",
    screenFiles:
      "Ein Ordner, den jeder Kollege lesen und beschreiben kann. Leg Dateien hier ab, um sie zu teilen.",
    screenKnowledge:
      "Deine PDFs, Word-, Excel-, PowerPoint- und Textdateien, gelesen auf diesem Computer. Kollegen durchsuchen sie und nennen die Seite. Optional: ein kleines Modell für die Suche nach Bedeutung herunterladen.",
    screenMarketplace:
      "Fertige Kollegen und Fähigkeiten. Füge einen hinzu, und seine Rolle ist schon eingerichtet.",
    screenMemory:
      "Fakten, die deine Kollegen immer wissen sollen, etwa Preise oder wie du Arbeit erledigt haben willst.",
    screenOrchestrator: "Gib einem Team von Kollegen ein großes Ziel. Sie teilen sich die Arbeit.",
    screenRoutines:
      "Eine Routine führt Schritte über mehrere Kollegen der Reihe nach aus. Importiere eine gespeicherte Routine, um sie wiederzuverwenden.",
    screenSchedules:
      "Aufgaben, die später laufen oder sich wiederholen, etwa ein Tagesbericht. Schalte sie ein oder aus.",
    screenSettings:
      "Eine KI verbinden, Fähigkeiten und Werkzeuge hinzufügen, sie in Zuweisungen an Kollegen geben, das Speicherlimit in Funktionen setzen und Sprache und Berechtigungen ändern.",
    screenTasks:
      "Letzte Arbeit aller Kollegen. Du kannst auch jeden Kollegen um etwas Neues bitten.",
    screenUsage: "Wie viel vom Limit jeder KI deine Kollegen verbraucht haben.",
    tipApproval:
      "Dein Kollege fragt, bevor er handelt. „Einmal erlauben“ lässt ihn nur diese eine Sache tun; „Nicht erlauben“ stoppt sie. Nichts passiert, bis du wählst.",
    tipChatFollowUp:
      "Nicht ganz richtig? Antworte einfach in deinen Worten, etwa „mach es kürzer“ oder „schreib es in einer anderen Sprache“. Dein Kollege arbeitet an derselben Aufgabe weiter.",
    tipGotIt: "Verstanden",
    tipKnowledge:
      "Füge hier deine Preisliste, Regeln oder Notizen hinzu. Kollegen antworten daraus und zeigen, aus welcher Datei die Antwort stammt.",
    tipMarketplace:
      "Wähle einen Kollegen, der zu deiner Arbeit passt, und drücke Hinzufügen. Er kommt startklar in dein Team, und du kannst ihn jederzeit ändern.",
    tipModels:
      "Unsicher, was du wählen sollst? Das kostenlose Modell funktioniert ohne Anmeldung. Melde dich später mit deinem eigenen Claude, ChatGPT oder Gemini an, für stärkere Antworten.",
    tipRoutineEditor:
      "Jeder Schritt geht an einen Kollegen und gibt sein Ergebnis an den nächsten weiter. Setz „Frag mich zuerst“ vor alles, was sendet, postet oder bezahlt. Nichts läuft, bis du speicherst.",
    tipRoutineRun:
      "Jeder Lauf steht hier. Ging ein Schritt schief, drücke bei diesem Schritt Ab hier neu starten; die Schritte davor werden nicht wiederholt.",
    tipRoutinesStart:
      "Neu bei Routinen? Drücke Vorlagen, um mit einer fertigen zu starten, oder Beschreiben und sag in deinen Worten, was du willst.",
    tipSchedules:
      "Lass eine Aufgabe sich selbst wiederholen: Wähle einen Kollegen, schreib die Aufgabe und wähle wann. Sahkarmi muss zu der Zeit geöffnet sein.",
    tipTurnOff: "Tipps ausschalten",
    tourApprovalsBody:
      "Vor dem Bezahlen, Senden oder Posten fragt ein Kollege hier nach deinem OK.",
    tourApprovalsTitle: "Sieh nach, was dich braucht",
    tourBack: "Zurück",
    tourBrowserBody:
      "Öffne den eigenen Browser dieses Kollegen, um die Websites zu sehen, die er nutzt, dich für ihn anzumelden oder zu übernehmen.",
    tourBrowserTitle: "Sieh deinem Kollegen bei der Arbeit zu",
    tourComposerBody: "Tippe ein, was du brauchst, und drücke Senden. Dein Kollege legt los.",
    tourComposerTitle: "Starte hier eine Aufgabe",
    tourFinish: "Fertig",
    tourNext: "Weiter",
    tourSkip: "Überspringen",
    tourStep: "Schritt {current} von {total}",
    usageAskNo: "Nein danke",
    usageAskTitle: "Hilfst du uns, Sahkarmi-Nutzer zu zählen?",
    usageAskYes: "Ja, zähl mich",
    usageCountHelp:
      "Einmal am Tag sendet Sahkarmi eine Zufallszahl für diese Kopie, die App-Version, die Installationsart und deine Zeitzone. Nie deinen Namen, Chats, Dateien oder Konten. Jederzeit abschaltbar.",
    usageCountLabel: "Mich als täglichen Nutzer zählen",
    usageCountSaveFailed:
      "Diese Wahl konnte nicht gespeichert werden. Versuch es gleich noch einmal.",
    welcomeBody:
      "Deine KI-Kollegen helfen dir, mit Informationen zu arbeiten, Werkzeuge zu nutzen und Aufgaben zu automatisieren.",
    welcomeConnect: "Eine KI verbinden",
    welcomeExplore: "Funktionen entdecken",
    welcomeNeedsProvider: "Verbinde eine KI, um deinen KI-Kollegen zu nutzen.",
    welcomeNotNow: "Nicht jetzt",
    welcomeStart: "Aufgabe starten",
    welcomeTitle: "Willkommen bei Sahkarmi",
  },
  es: {
    engineAutoTurnsHint:
      "Sahkarmi decide cada vez que empieza un compañero: tantos como quepan en la memoria libre de este PC, dejando 1,5 GB libres para el sistema y tus apps. Siempre funciona al menos uno.",
    engineAutoTurnsLabel: "Automático: según la memoria libre",
    engineCheckHint:
      "Se ejecuta en la carpeta compartida después de cada tarea, solo si tus reglas de permisos lo permiten. Déjalo vacío para omitirlo.",
    engineCheckLabel: "Comando de comprobación (proyectos de software, opcional)",
    engineCheckPlaceholder: "Por ejemplo: npm test",
    engineDismiss: "Descartar",
    engineInterruptedBody:
      "Sahkarmi se cerró (o la IA se detuvo) mientras {name} trabajaba en ella.",
    engineInterruptedTitle: "Esta tarea se interrumpió antes de terminar",
    engineMaxTurnsHint:
      "Los demás esperan su turno y empiezan en cuanto uno termina. Bájalo en un PC lento o con 8 GB de memoria.",
    engineMaxTurnsLabel: "Compañeros trabajando a la vez",
    enginePlannedByCeo: "Planificado por {name}",
    enginePlannedByTemplate: "Plan estándar",
    engineReplanned: "Plan devuelto al CEO {count} veces para corregirlo",
    engineReviewTitle: "Segunda opinión",
    engineRunAgain: "Ejecutar de nuevo",
    engineSaved: "Guardado",
    engineSettingsTitle: "Cuánto de este PC pueden usar los compañeros",
    engineUnverifiedHint:
      "Sahkarmi no pudo comprobar este resultado por sí mismo: la respuesta no nombra ningún archivo que revisar.",
    engineVerdictFailed: "Comprobación fallida",
    engineVerdictPassed: "Comprobado",
    engineVerdictUnverified: "Sin verificar",
    engineWatchdogHint:
      "Un compañero que no escribe ni hace nada durante este tiempo se detiene, salvo que esté esperando tu aprobación.",
    engineWatchdogLabel: "Detener a un compañero que no avanza durante (minutos)",
    maxStepsHint:
      "Claude se pausa tras esta cantidad de pasos para no repetirse sin fin; pídele que continúe. Súbelo para tareas largas.",
    maxStepsLabel: "Máximo de pasos antes de que Claude se pause",
    memoryAutomatic: "Automático",
    memoryAutomaticHint: "Sin límite propio: Sahkarmi solo vigila la memoria libre de este PC.",
    memoryCustomLabel: "Límite personalizado (GB)",
    memoryForecast:
      "Al ritmo actual (+{rate} MB por minuto), el límite se alcanza en unos {minutes} minutos.",
    memoryIntro:
      "Cuánta RAM pueden usar entre todos Sahkarmi y los programas de compañeros que inicia. El trabajo en marcha nunca se detiene por la memoria; el trabajo nuevo en segundo plano espera y los programas inactivos se cierran para hacer sitio.",
    memoryLevelOk: "Dentro del límite",
    memoryLevelOver: "En el límite: el trabajo en segundo plano espera",
    memoryLevelWarn: "Cerca del límite: ahorrando memoria",
    memoryLimitTitle: "Límite de memoria",
    memoryMeasuring: "Midiendo…",
    memoryPcLow: "A este PC le queda poca memoria libre",
    memoryProcesses: "{count} programas",
    memoryRecommended: "Recomendado para este PC: {limit}",
    memoryUseSuggestion: "Usar recomendación",
    memoryUsing: "Sahkarmi usa {used} de {limit}",
    memoryUsingNoLimit: "Sahkarmi usa {used} · este PC tiene {free} libres de {total}",
    memoryWarnHint:
      "A partir de aquí se cierran los programas de compañeros inactivos y el trabajo en segundo plano espera.",
    memoryWarnLabel: "Avisar y ahorrar memoria desde (% del límite)",
    memoryWhere: "En qué se usa la memoria",
    meterCpu: "Procesador {percent}%",
    meterPages: "{count} páginas del navegador activas",
    performanceByCoworker: "Por compañero",
    performanceByModel: "Por modelo",
    performanceDone: "Hechas",
    performanceEmpty: "Aún no hay respuestas terminadas registradas.",
    performanceFailed: "Fallidas",
    performanceHide: "Ocultar rendimiento",
    performanceIntro:
      "Cómo fueron las respuestas de los compañeros en este PC: tiempo, pasos usados y resultado. Se guarda solo en este PC; no se envía nada a ningún sitio.",
    performanceMedian: "Tiempo habitual",
    performanceRecent: "Respuestas recientes",
    performanceRefresh: "Actualizar",
    performanceShow: "Mostrar rendimiento",
    performanceTitle: "Rendimiento",
    performanceTools: "Pasos por respuesta",
    performanceTurns: "Respuestas",
    teamCancel: "Cancelar",
    teamCopied: "Copiado",
    teamCopyReport: "Copiar informe",
    teamEffortHint:
      "Con más esfuerzo piensa más y hace mejor trabajo, pero tarda más y gasta más de tu límite.",
    teamEffortLabel: "Esfuerzo",
    teamLead: "Líder: {name}",
    teamLogTitle: "Qué pasó",
    teamMembersTitle: "Quién trabaja en ello",
    teamModelHint:
      "El líder del equipo y los compañeros nuevos del equipo usan esta IA. Los compañeros que ya tienes mantienen la suya. Para objetivos grandes, elige una IA de pago: las gratuitas se detienen al agotar su límite diario.",
    teamModelLabel: "Modelo de IA del equipo",
    teamNeedsYou: "El equipo espera tu OK para poder seguir:",
    teamOpenToDecide: "Abrir y decidir",
    teamPause: "Pausar",
    teamPlanning: "{name} está leyendo tu objetivo y planificando los pasos…",
    teamReportTitle: "Informe final",
    teamResult: "Lo que entregaron",
    teamResume: "Reanudar",
    teamRunsTitle: "Tus proyectos",
    teamStartFailed: "El proyecto no pudo empezar: {reason}",
    teamStarting: "Empezando…",
    teamStatusBlocked: "Bloqueado",
    teamStatusCompleted: "Hecho",
    teamStatusFailed: "Falló",
    teamStatusIdle: "Listo",
    teamStatusPaused: "En pausa",
    teamStatusPending: "En espera",
    teamStatusPlanning: "Planificando",
    teamStatusRepairing: "Corrigiendo",
    teamStatusRunning: "Trabajando",
    teamStatusWaiting: "Esperando",
    teamStepsTitle: "Pasos",
    teamWaiting:
      "Esperando tu OK en «{title}». Decídelo en la pantalla Aprobaciones o en Telegram; después el proyecto sigue solo.",
    intelAccuracy: "Predicciones comparadas con lo que pasó: {scored} hasta ahora.",
    intelAddNote: "Añadir una nota",
    intelAdvice: "consejo",
    intelAnalyse: "Revisar plan",
    intelApplied: "aplicado",
    intelAskButton: "Ordenar compañeros",
    intelAskHint:
      "Describe una tarea. Sahkarmi ordena a los compañeros de este espacio de trabajo según su historial en ese tipo de trabajo. Solo es un consejo: no se envía nada.",
    intelAskPlaceholder: "Por ejemplo: Preparar el informe mensual de ventas",
    intelAskTitle: "¿Quién debería hacer esto?",
    intelBad: "No es bueno",
    intelBottlenecks: "Dónde se atasca el trabajo (30 días)",
    intelCancel: "Cancelar",
    intelColCoworker: "Compañero",
    intelColFailed: "Fallidas",
    intelColKind: "Tipo de trabajo",
    intelColScore: "Puntuación",
    intelColSuccess: "Éxito",
    intelColTasks: "Tareas",
    intelColTime: "Tiempo habitual",
    intelColVerified: "Verificadas",
    intelColWait: "Espera",
    intelConfidence: "Confianza: {level}",
    intelControlsHint:
      "Desactivar Aprendizajes en Ajustes › Funciones lo detiene al instante. También puedes devolver la predicción de fallos a una versión anterior u olvidar todo lo aprendido en este espacio de trabajo.",
    intelControlsTitle: "Deshacer el aprendizaje",
    intelCritical: "cadena más larga",
    intelDecisionsEmpty: "Aún no hay decisiones. Las crean las ejecuciones de equipo.",
    intelDecisionsTitle: "Decisiones",
    intelDelete: "Eliminar",
    intelDurationError:
      "Las estimaciones de tiempo solían desviarse un {percent}% en {count} tareas.",
    intelEdit: "Corregir",
    intelExclude: "Excluir",
    intelFailureRisk: "Probabilidad de fallo: {percent}%",
    intelForecastTitle: "Previsión",
    intelGood: "Bueno",
    intelGradeFailed: "Falló",
    intelGradeInconclusive: "No comprobable",
    intelGradePartial: "Verificado en parte",
    intelGradeRunning: "En curso",
    intelGrades:
      "Verificadas {verified} · en parte {partial} · fallidas {failed} · no comprobables {inconclusive}",
    intelGradeVerified: "Verificado",
    intelInclude: "Volver a contar",
    intelIssues: "Problemas encontrados",
    intelKindOfWork: "Tipo de trabajo: {category}",
    intelLastError: "Último problema: {error}",
    intelLearnable:
      "{labelled} de {finished} trabajos terminados enseñan algo ({feedback} con tu 👍/👎, {excluded} excluidos).",
    intelLoading: "Cargando…",
    intelMemory:
      "Memoria: {free} MB libres de {total} MB ({pressure}). Un turno pesado de un compañero necesita unos {heavy} MB.",
    intelModeAdaptive: "Aprende y se ajusta",
    intelModeHintAdaptive:
      "Las ejecuciones de equipo pueden dar una tarea a un compañero con un historial claramente mejor, dar tareas de prueba a otros compañeros cuando el habitual rinde mal en ese tipo de trabajo, sustituir a un compañero que ya no está y detener una tarea que falla dos veces de la misma forma. Todas las decisiones aparecen abajo.",
    intelModeHintObserve:
      "Sahkarmi registra el trabajo terminado, aprende de él y da consejos. No cambia nada. Las ejecuciones de equipo adaptativas se activan en Ajustes › Funciones.",
    intelModeHintOff:
      "No se registra nada. Activa «Aprendizajes: aprender del trabajo terminado» en Ajustes › Funciones.",
    intelModelNotUseful:
      "Sin uso: tras {updates} ejemplos todavía no predice mejor que la media simple. Se usa el historial propio de cada compañero.",
    intelModelNotYet:
      "Aprendiendo: {updates} ejemplos hasta ahora. Solo se usa a partir de 30 ejemplos y si supera la tasa de fallos simple.",
    intelModelTitle: "Predicción de fallos",
    intelModelUseful: "En uso: aprendió de {updates} ejemplos. Predice mejor que la media simple.",
    intelModeObserve: "Observando",
    intelModeOff: "Desactivado",
    intelNoErrors: "No hay errores repetidos.",
    intelNoIssues: "No se encontraron problemas.",
    intelNoOverload: "Ningún compañero está sobrecargado.",
    intelNoteFact: "Dato",
    intelNotePlaceholder: "p. ej., Emma se encarga de todo lo de impuestos",
    intelNotePreference: "Preferencia",
    intelNotesEmpty: "Aún no hay notas.",
    intelNotesHint:
      "Notas breves del trabajo terminado. Las palabras de un compañero se marcan como no fiables y nunca se usan para decidir. Corrige o elimina cualquier nota.",
    intelNotesTitle: "Notas y lecciones",
    intelPick: "Elegido: {name}",
    intelPlanSummary:
      "{steps} pasos en {layers} etapas, hasta {parallel} a la vez. Tiempo restante previsto: {time}. Probabilidad de que todos los pasos restantes salgan bien: {chance}%.",
    intelPredictedVsActual: "Riesgo previsto {predicted}% · tardó {took} (estimado {estimated})",
    intelQueueRow: "{name}: {queued} en espera, unos {wait} para terminarlas",
    intelRecentEmpty:
      "Aún no hay nada registrado. Aquí aparece el trabajo terminado de los compañeros.",
    intelRecentTitle: "Trabajo reciente y sus pruebas",
    intelRecorded: "Trabajo registrado",
    intelRecordEmpty: "Aún no hay trabajo terminado registrado en este espacio de trabajo.",
    intelRecordTitle: "Historial por tipo de trabajo",
    intelRefresh: "Actualizar",
    intelRepeatedErrors: "Errores repetidos (14 días)",
    intelReset: "Olvidar todo lo aprendido",
    intelResetConfirm:
      "¿Eliminar todos los registros, notas, decisiones y la predicción de fallos de este espacio de trabajo? Los chats y archivos no se tocan. No se puede deshacer.",
    intelResourcesHint:
      "Medido en este PC, no estimado. El tiempo de procesador puede incluir otro trabajo hecho al mismo tiempo.",
    intelResourcesTitle: "Lo que cuesta",
    intelResourcesTotals:
      "{ops} acciones, {ms} ms en total, {cpu} ms de procesador. Sahkarmi usa {rss} MB de memoria del PC. Datos guardados: {db}.",
    intelRollback: "Volver a la versión",
    intelRollbackNone: "Aún no hay versiones anteriores.",
    intelRoutingTitle: "Quién recibe cada tarea en un proyecto de equipo",
    intelRunsEmpty: "Aún no hay ejecuciones de equipo.",
    intelRunsHint:
      "Revisa el plan de una ejecución de equipo: orden, la cadena de pasos más larga, tiempo previsto, riesgos y problemas como bucles o dos tareas que escriben el mismo archivo.",
    intelRunsTitle: "Revisión del plan del equipo",
    intelRuntimes: "Sahkarmi y sus herramientas de IA ahora",
    intelSave: "Guardar",
    intelSimilar: "Trabajos anteriores parecidos",
    intelSourceEstimate: "estimación",
    intelSourceHistory: "medido",
    intelSourceModel: "modelo",
    intelStatusTitle: "Lo que sabe",
    intelStorage: "{outcomes} registros, {experiences} notas, {size} en disco.",
    intelSuggestions: "Cambios sugeridos",
    intelTypicalTime: "Tiempo habitual: {median} (lento: {slow})",
    mcpxAdapter: "Conectar su API web",
    mcpxAdapterAdd: "Añadir adaptador (desactivado)",
    mcpxAdapterNote:
      "Sahkarmi escribe un pequeño adaptador MCP que llama a la API web de este proyecto solo en este PC (127.0.0.1). Primero inicia tú el servidor del propio proyecto; luego pulsa Probar servidor.",
    mcpxAddCandidate: "Añadirlo",
    mcpxAddedOff:
      "Un servidor nuevo queda desactivado hasta que pase Probar servidor. Sahkarmi hace la prueba justo después de añadirlo.",
    mcpxAllCoworkers: "Todos los compañeros",
    mcpxApprove: "Aprobar e instalar",
    mcpxApproveNote:
      "Solo se ejecutan estos pasos, en este orden. No se copia nada del README y no cambia nada fuera de esta carpeta y la carpeta de herramientas de Sahkarmi.",
    mcpxApproveTitle: "¿Aprobar esta instalación?",
    mcpxCandidateTemplate: "Sigue siendo una plantilla ({tokens}): rellena estos datos.",
    mcpxChooseCoworkers: "Qué compañeros reciben este servidor",
    mcpxChooseWay: "Elige cómo ejecutarlo",
    mcpxConflict: "{names} ya existe. ¿Reemplazarlo por el que pegaste?",
    mcpxCoworkers: "Compañeros",
    mcpxCwd: "Carpeta de inicio (opcional)",
    mcpxDiag_auth:
      "El servidor dice que falta la clave o el token, o que es incorrecto. Edita el servidor y revísalo.",
    mcpxDiag_buildTools:
      "Necesita herramientas de compilación (compiladores de C++ o Rust) que Sahkarmi no instala. Elige un paquete listo para usar u otro servidor.",
    mcpxDiag_commandNotFound:
      "No se pudo iniciar el programa: no está instalado o Sahkarmi no lo encuentra. Instálalo y pulsa Volver a comprobar.",
    mcpxDiag_exited: "El servidor se detuvo justo después de iniciarse. Abajo está lo que mostró.",
    mcpxDiag_firstRunTimeout:
      "Probablemente aún estaba descargando en su primera ejecución. Inténtalo de nuevo y espera un poco más.",
    mcpxDiag_longPath:
      "Una ruta de archivo superó lo que permite Windows (260 caracteres). Sahkarmi ahora instala en una carpeta más corta: pulsa Instalar de nuevo. O activa las rutas largas de Windows.",
    mcpxDiag_moduleMissing:
      "El servidor se inició, pero le faltan partes (no están instaladas o se inició en la carpeta equivocada).",
    mcpxDiag_noReply:
      "El programa se inició, pero nunca respondió como un servidor MCP. Puede que no lo sea, o que esté esperando algo.",
    mcpxDiag_notMcp:
      "Este programa es una app web o una API, no un servidor MCP: abrió una dirección web en vez de responder. Úsalo como Habilidad.",
    mcpxDiag_pathNotFound:
      "Una carpeta o un archivo de la configuración no existe. Edita el servidor.",
    mcpxDiag_portInUse:
      "El servidor intenta abrir un puerto de red que ya está ocupado, a menudo porque hay otra copia en marcha. Activa Compartido para que solo funcione una copia.",
    mcpxDiag_pythonVersion: "Necesita otra versión de Python (la 3.11 es la más segura).",
    mcpxDiag_stdoutNoise:
      "El servidor muestra texto normal donde deberían ir los mensajes MCP. Busca una opción --quiet o stdio, o avisa a su autor.",
    mcpxDiag_storeStub:
      "Windows abrió Microsoft Store en vez de Python: no hay un Python real instalado.",
    mcpxDiag_unknown: "Algo salió mal. Abajo está lo que mostró el servidor.",
    mcpxDownload: "Descargar",
    mcpxEvidence: "Cómo lo sabe Sahkarmi",
    mcpxFix_edit: "Editar servidor",
    mcpxFix_installNode: "Instalar Node.js por mí",
    mcpxFix_installPython: "Instalar Python 3.11 por mí",
    mcpxFix_installUv: "Instalar uv por mí",
    mcpxFix_recheck: "Volver a comprobar",
    mcpxFix_reinstall: "Instalar de nuevo",
    mcpxFix_retryLong: "Reintentar (esperar más)",
    mcpxFix_shared: "Una sola copia para todos",
    mcpxFix_skillRoute: "Usarlo de otra forma",
    mcpxFolder: "Carpeta",
    mcpxGetIt: "Página de descarga",
    mcpxGetPexels: "Consigue una clave gratis de Pexels",
    mcpxHeavy:
      "Este es grande (librerías de vídeo, voz o IA). Ejecuta una copia a la vez: puede ralentizar un PC con 8 GB de memoria.",
    mcpxHeavyServer:
      "Este servidor carga librerías grandes. Activa Compartido para que no se inicie una vez por chat.",
    mcpxInstallDone:
      "Instalado. Mira el resultado de la prueba en la lista de abajo y luego actívalo.",
    mcpxInstallFailed: "La instalación se detuvo: {reason}",
    mcpxInstallForMe: "Instalar por mí",
    mcpxInstalling: "Instalando… puede tardar unos minutos.",
    mcpxInstallLog: "Ver detalles",
    mcpxKeep: "Mantener el mío",
    mcpxKindBuild: "Es un servidor MCP, pero primero hay que instalarlo desde su código fuente.",
    mcpxKindHttp: "Es un servidor MCP alojado (una dirección web).",
    mcpxKindNotMcp: "Esto no es un servidor MCP.",
    mcpxKindStdio: "Es un servidor MCP: los compañeros pueden usar sus herramientas.",
    mcpxKindUnknown: "Sahkarmi no pudo saber qué es esto.",
    mcpxLastChecked: "Comprobado {time}",
    mcpxNeeds: "Este PC necesita: {tools}",
    mcpxNeedsTest: "Servidor nuevo: pulsa Probar servidor. Podrás activarlo cuando pase la prueba.",
    mcpxNotMcpApi: "Ejecuta su propio servidor web pequeño (una API) en tu PC.",
    mcpxNotMcpCli:
      "Es un programa que se usa escribiendo comandos (una herramienta de línea de comandos).",
    mcpxNotMcpWebapp: "Es una app que se abre en tu navegador web.",
    mcpxNotMcpWhy:
      "Los compañeros no pueden conectarlo como herramientas MCP, y añadirlo como servidor MCP solo fallaría. Sahkarmi puede instalarlo por ti y escribir una Habilidad que explique a los compañeros cómo ejecutarlo. Tú apruebas cada ejecución.",
    mcpxOptional: "opcional",
    mcpxPinned: "Versión comprobada: {commit}.",
    mcpxProblemMissingCommand:
      "Windows no encuentra «{command}» en este PC, así que los compañeros no tendrán las herramientas de este servidor. Instálalo, o edita el servidor y usa su ruta completa; luego pulsa Volver a comprobar.",
    mcpxProblemMissingEnv: "Este servidor necesita {name}. Edita el servidor y añádelo.",
    mcpxProblemMissingFile:
      "El archivo «{path}» no existe. Revisa la carpeta o descarga primero el servidor.",
    mcpxProblemMissingFolder:
      "La carpeta «{path}» no existe. Edita el servidor y usa la carpeta donde está realmente.",
    mcpxProblemPlaceholder:
      "Esto es una plantilla: cambia «{token}» por el valor real (por ejemplo, la carpeta donde está el servidor) y luego actívalo.",
    mcpxProblemPlaceholderKey:
      "Esto es una plantilla: {key} todavía dice «{token}». Edita el servidor y pon el valor real.",
    mcpxProblemStoreStub:
      "«{command}» es solo el acceso directo de Microsoft Store, no un Python real. Instala Python 3.11 y pulsa Volver a comprobar.",
    mcpxRecheck: "Volver a comprobar",
    mcpxRecheckHint:
      "¿Acabas de instalar algo? Pulsa Volver a comprobar: Sahkarmi lo busca de nuevo, sin reiniciar.",
    mcpxReplace: "Reemplazar",
    mcpxRequired: "obligatorio",
    mcpxShared:
      "Compartido: se inicia una vez para todos los compañeros (ahorra memoria; se detiene si está inactivo)",
    mcpxShowDetails: "Lo que mostró el servidor",
    mcpxSize: "Entre {min} y {max}",
    mcpxSizeUnknown: "Tamaño desconocido",
    mcpxSkillDone: "Listo. La Habilidad «{name}» está en Ajustes › Habilidades.",
    mcpxSkillIntro:
      "Este proyecto es un programa normal, no un servidor MCP. Sahkarmi puede instalarlo en su propia carpeta y escribir una Habilidad corta para que tus compañeros lo ejecuten por ti (tú apruebas cada ejecución).",
    mcpxSkillKeys:
      "Antes del primer vídeo necesita una clave gratis de Pexels (vídeos de archivo) y una IA que escriba el guion (tu propia clave o una gratuita). La voz es gratis.",
    mcpxSkillOutput:
      "Los vídeos terminados se guardan en la carpeta de MoneyPrinterTurbo. Pulsa Mostrar en la carpeta para abrirla.",
    mcpxSkillTitle: "Usar «{name}» como Habilidad",
    mcpxSomeCoworkers: "{count} compañeros",
    mcpxSource: "Origen",
    mcpxStep_build: "Compilarlo",
    mcpxStep_clone: "Descargar el código en la versión comprobada",
    mcpxStep_dockerPull: "Descargar la imagen de Docker",
    mcpxStep_downloadNode: "Descargar Node.js (portable) en la carpeta de herramientas de Sahkarmi",
    mcpxStep_downloadUv:
      "Descargar uv (gestor de paquetes de Python) en la carpeta de herramientas de Sahkarmi",
    mcpxStep_npm: "Instalar el paquete de Node.js en su propia carpeta",
    mcpxStep_pip: "Instalar el paquete (versión comprobada)",
    mcpxStep_pythonInstall: "Obtener una copia privada de Python (no cambia tu sistema)",
    mcpxStep_save: "Guardar el servidor (desactivado)",
    mcpxStep_skill: "Añadir una Habilidad de Sahkarmi que explique a los compañeros cómo usarlo",
    mcpxStep_test: "Probarlo: conectar y listar sus herramientas",
    mcpxStep_venv: "Crear un entorno de Python aparte para él",
    mcpxStep_verify: "Comprobar que el programa se inicia",
    mcpxTest: "Probar servidor",
    mcpxTestFailed: "La prueba falló: {reason}",
    mcpxTesting: "Probando… la primera vez puede tardar hasta un minuto mientras descarga.",
    mcpxTestOk: "Funciona: {count} herramientas ({names}).",
    mcpxTestOkNone: "Se inicia, pero no ofrece herramientas.",
    mcpxTools: "Herramientas",
    mcpxUnknownHint:
      "No se encontró configuración MCP, archivo de paquete ni código MCP. Si su README muestra JSON de MCP, pégalo en el cuadro de arriba.",
    mcpxUseAsSkill: "Usar como habilidad",
    checkBrowser: "Mira el navegador",
    checkBrowserHint:
      "Haz clic en Navegador, arriba en un chat, para ver a tu compañero. Haz clic en Tomar el control para usarlo tú.",
    checkProvider: "Conecta una IA",
    checkProviderAction: "Conectar",
    checkProviderHint: "Tus compañeros necesitan una IA para pensar y responder.",
    checkTask: "Empieza tu primera tarea",
    checkTaskAction: "Empezar una tarea",
    checkTaskHint: "Escribe lo que necesitas en el cuadro del chat y pulsa Enviar.",
    checkTools: "Añade habilidades o herramientas",
    checkToolsAction: "Abrir Habilidades",
    checkToolsHint:
      "Las habilidades son pasos que sigue un compañero. Los servidores MCP conectan herramientas que tu compañero puede usar, como GitHub.",
    checkWorkflow: "Reutiliza una rutina",
    checkWorkflowAction: "Abrir Rutinas",
    checkWorkflowHint:
      "Una rutina repite los mismos pasos. Importa una rutina guardada para reutilizarla.",
    crewPickerLabel: "Robot 3D",
    crewPickRobot: "Usar el robot {name}",
    helpAAddNow:
      "Sí. Escríbela y pulsa Añadir a esta tarea ahora. El compañero toma tu nueva instrucción y sigue con la misma tarea; no empieza de cero. Pulsa Enviar si debe esperar a que termine la tarea actual.",
    helpAApprovals:
      "Antes de cualquier cosa que envíe, publique, pague, borre o cambie tu PC, un compañero te pregunta. «Permitir una vez» permite solo esa acción; «No permitir» la detiene. Puedes responder aquí o en Telegram.",
    helpAContact:
      "Escríbenos a sahkarmi.site@gmail.com con lo que probaste y una captura de pantalla. También puedes pulsar Muéstrame la app para un recorrido corto.",
    helpADescribe:
      "Sí. En Rutinas pulsa Descríbela y di qué debe pasar, cuándo y quién debe hacerlo. Tu CEO prepara los pasos; tú los revisas y pulsas Guardar. No se ejecuta nada antes.",
    helpAFirstTask:
      "Elige un compañero a la izquierda, escribe lo que necesitas con palabras sencillas en el cuadro de abajo y pulsa Enter. Las respuestas, los pasos y los archivos aparecen en el chat. Usa el clip para añadir un archivo y el micrófono para hablar.",
    helpAFree:
      "Sí. Empieza con el modelo gratuito, sin iniciar sesión. Para respuestas mejores, inicia sesión con tu propia cuenta de Claude, ChatGPT o Gemini en Ajustes › IA y modelos; ahí se aplican los límites de tu plan.",
    helpAInterrupted:
      "La tarea se detuvo antes de terminar, por ejemplo porque se cerró la app. Pulsa Enviar otra vez en ese mensaje para enviarlo de nuevo.",
    helpAllDone: "Ya probaste las funciones principales. La ayuda sigue aquí cuando la necesites.",
    helpAModels:
      "Quédate con el modelo gratuito mientras pruebas. Cuando quieras mejores respuestas, abre Ajustes › IA y modelos e inicia sesión. Cada compañero puede usar una IA distinta desde el menú que hay sobre su chat.",
    helpAPhone:
      "Sí, de dos formas gratuitas, ambas en Ajustes › Teléfono. Misma Wi-Fi o Tailscale: permite solicitudes, chatea y ejecuta rutinas desde una página privada en tu teléfono; se configura una vez con la app gratuita Tailscale y un código QR. Telegram: toca Aprobar o Rechazar, o envía /pending. En ambos casos, Sahkarmi debe estar abierto en tu PC (basta con la bandeja del sistema).",
    helpAPickModel:
      "Bajo el cuadro de mensaje, elige la IA para este chat y su Esfuerzo. Bajo es rápido para tareas pequeñas. Alto o Máx. piensa más y hace mejor trabajo en tareas grandes, pero tarda más y gasta más de tu límite. Tu elección se guarda para este chat.",
    helpAPrivacy:
      "En tu PC. Tus chats, archivos, memoria y conocimiento se quedan aquí. Un mensaje solo va a la IA que elegiste para ese compañero.",
    helpAReadyMade:
      "Sí. En Rutinas pulsa Listos para usar y verás 10 tareas comunes de negocio, como una revisión semanal de impuestos, recordatorios de pago y un informe de ventas del lunes. Pulsa Usar esto, cambia lo que quieras y guarda.",
    helpARerun:
      "No. Abre la rutina, busca el paso en la última ejecución y pulsa Repetir desde aquí. Ese paso y los siguientes se ejecutan de nuevo; los resultados y aprobaciones anteriores se reutilizan.",
    helpARoutine:
      "Una rutina es trabajo que se hace solo: una lista de pasos, cada uno hecho por un compañero, que pasa el resultado al siguiente. Ejecútala con Ejecutar ahora o con un horario, por ejemplo cada lunes a las 9.",
    helpASteps:
      "Un compañero hace una tarea: un compañero hace el trabajo. Comprobar sí / no: un compañero responde una pregunta, y No detiene la rutina o salta pasos. Pregúntame antes: espera tu aprobación. Enviar el resultado: guarda el resultado en un archivo o lo manda a tu Telegram.",
    helpASwitchAccount:
      "Abre Ajustes › IA y modelos, pulsa Desconectar junto a ChatGPT o Claude y luego pulsa Conectar e inicia sesión con la otra cuenta. Tus compañeros, chats y archivos siguen igual. Nota: el inicio de sesión de ChatGPT se comparte con la app Codex de este PC.",
    helpATeamProject:
      "Abre Proyecto de equipo, escribe el objetivo en una o dos líneas (por ejemplo: haz una publicación con una oferta de temporada, una lista de precios y un mensaje de WhatsApp para clientes) y pulsa Iniciar el proyecto. Un líder de equipo planifica los pasos, añade un compañero para cada tipo de trabajo y trabajan en paralelo. Ves cada paso, puedes pausar o detener, y recibes un informe al final.",
    helpAVoice:
      "Sí. Pulsa el micrófono y elige el idioma en Voy a hablar en. La primera vez, Sahkarmi pide descargar ese idioma una sola vez (después funciona sin internet). Habla, revisa las palabras y envía.",
    helpClose: "Cerrar ayuda",
    helpDone: "Hecho",
    helpGettingStarted: "Primeros pasos",
    helpGroupConnect: "Teléfono, navegador y herramientas",
    helpGroupFix: "Cuando algo sale mal",
    helpGroupRoutines: "Rutinas (trabajo automático)",
    helpGroupSafety: "Aprobaciones y privacidad",
    helpGroupStart: "Para empezar",
    helpGroupTeam: "Tu equipo",
    helpHideChecklist: "Ocultar",
    helpNoResults:
      "Ninguna respuesta coincide con «{query}». Prueba una palabra más sencilla o escríbenos a sahkarmi.site@gmail.com.",
    helpOptional: "Opcional",
    helpQAddNow: "¿Puedo añadir una instrucción mientras un compañero trabaja?",
    helpQApprovals: "¿Por qué un compañero me pregunta antes de actuar?",
    helpQAssign: "¿Cómo elijo quién puede usar una app o herramienta?",
    helpQBrowser: "¿Cómo usan los compañeros los sitios web?",
    helpQCeo: "¿Cómo reparte el trabajo el CEO?",
    helpQContact: "Todavía necesito ayuda.",
    helpQCrew: "¿Cómo le doy una cara 3D a un compañero?",
    helpQDeleteWorkspace: "¿Cómo elimino un espacio de trabajo?",
    helpQDescribe: "¿Puede Sahkarmi crearme una rutina?",
    helpQErrors: "Algo falló. ¿Qué hago?",
    helpQFirstTask: "¿Cómo le doy una tarea a un compañero?",
    helpQFree: "¿Sahkarmi es gratis de verdad?",
    helpQInterrupted: "Mi mensaje dice Interrumpido. ¿Y ahora qué?",
    helpQMcp: "¿Cómo añado un servidor de herramientas (MCP)?",
    helpQModels: "¿Qué IA debería elegir?",
    helpQPickModel: "¿Cómo elijo la IA y cuánto piensa?",
    helpQPrivacy: "¿Dónde se guardan mis chats y archivos?",
    helpQPublishing: "¿Cómo se protegen las publicaciones en redes sociales?",
    helpQReadyMade: "¿Hay rutinas listas para usar?",
    helpQRerun: "Falló un paso. ¿Tengo que empezar de nuevo?",
    helpQRoutine: "¿Qué es una rutina?",
    helpQSlow: "Mi PC va lento. ¿Puedo limitar Sahkarmi?",
    helpQSteps: "¿Qué hace cada tipo de paso?",
    helpQSwitchAccount: "¿Cómo uso otra cuenta de ChatGPT o Claude?",
    helpQTeamProject: "¿Cómo hago que todo un equipo haga una tarea grande?",
    helpQTelegram: "¿Puedo usar Sahkarmi desde mi teléfono?",
    helpQVoice: "¿Puedo hablar en bengalí o hindi?",
    helpReset: "Restablecer la guía",
    helpResetCancel: "Cancelar",
    helpResetConfirm: "¿Mostrar otra vez la tarjeta de bienvenida y la lista de pasos?",
    helpResetDone: "Listo. La tarjeta de bienvenida aparecerá en un chat vacío.",
    helpResetYes: "Sí, restablecer",
    helpSearch: "Buscar en la ayuda",
    helpShowAll: "Mostrar todo ({count})",
    helpShowChecklist: "Mostrar",
    helpShowFewer: "Mostrar menos",
    helpShowMeAround: "Muéstrame la app",
    helpTeamTitle: "Tu equipo",
    helpThisScreen: "Sobre esta pantalla",
    helpTipAssign:
      "Quién puede usar qué: Ajustes › Asignaciones muestra cada API, app, habilidad y servidor MCP, quién lo tiene y si está listo para usar o qué falta. Pulsa Asignar para dárselo a todos, a un espacio de trabajo o a compañeros concretos.",
    helpTipBrowser:
      "Navegador: cada compañero tiene su propio navegador y sus inicios de sesión, así que inicia sesión una vez dentro de cada compañero que necesite un sitio. Las páginas sin usar durante un rato se duermen para que la app vaya ligera; se despiertan al abrirlas, con la sesión aún iniciada.",
    helpTipCeo:
      "CEO: abre el menú del espacio de trabajo arriba a la izquierda, elige Equipo y CEO y escoge un compañero. Dale una tarea; reparte el trabajo, reúne los resultados y te informa. Solo decide aprobaciones de los tipos que marques, durante 24 horas.",
    helpTipCrew:
      "Robots 3D: abre los Ajustes de un compañero, pulsa su imagen y elige un robot. Se mueve mientras el compañero trabaja. En un chat vacío, pulsa un robot para dárselo a ese compañero.",
    helpTipDeleteWorkspace:
      "Eliminar un espacio de trabajo: en Equipo y CEO, elige mover sus compañeros o eliminarlos también, y confirma. Los archivos que guardaron se quedan en tu PC.",
    helpTipErrors:
      "Cuando algo falla, el mensaje explica con palabras sencillas qué pasó y qué hacer, por ejemplo volver a conectar una app o intentarlo más tarde.",
    helpTipMcp:
      "Servidores de herramientas: añade uno en Ajustes › Servidores MCP y pulsa Probar servidor; solo se activa cuando pasa la prueba. Si un servidor falla durante una tarea, Sahkarmi lo deja fuera un rato, te dice cuál y vuelve a enviar tu mensaje.",
    helpTipMemory:
      "Límite de memoria: Ajustes › Funciones › Límite de memoria. Elige cuánta RAM puede usar Sahkarmi. Avisa con tiempo, muestra cuándo se alcanzará el límite al ritmo actual y hace esperar al trabajo nuevo en segundo plano para que tu PC siga rápido. El trabajo en marcha nunca se detiene.",
    helpTipPublishing:
      "Publicaciones: la primera vez que un compañero publica en Facebook, Instagram o LinkedIn, apruebas la cuenta con la que ha iniciado sesión. Después se detiene si hay otra cuenta iniciada o si no se puede confirmar la cuenta. Puedes quitar una cuenta vinculada en Equipo y CEO.",
    helpTipsHint:
      "Un consejo corto la primera vez que llegas a una función. Cada uno aparece una sola vez.",
    helpTipsLabel: "Consejos junto a las funciones",
    helpTipTelegram:
      "Telegram: tras vincularlo en Ajustes › Teléfono, toca Aprobar o Rechazar en una solicitud, o envía /pending para ver lo que espera. Sahkarmi debe estar abierto en tu PC. Si le dices /ceo al bot, tu chat va al CEO.",
    helpTopicsTitle: "Preguntas y respuestas",
    screenActivity:
      "Acciones que tus reglas de permisos bloquearon, consultaron o permitieron. Los datos secretos se eliminan.",
    screenApprovals:
      "Los compañeros preguntan aquí antes de pagar, enviar, publicar o presentar algo. Tú decides, aquí o en Telegram, y cada decisión muestra quién la tomó.",
    screenBusiness: "Objetivos que tú fijas, como 40 pedidos este mes, y lo cerca que estás.",
    screenCoworker:
      "Escribe una tarea en el cuadro de abajo. Las respuestas, los pasos y los archivos aparecen en este chat.",
    screenFiles:
      "Una carpeta que todos los compañeros pueden leer y escribir. Pon archivos aquí para compartirlos.",
    screenKnowledge:
      "Tus archivos PDF, Word, Excel, PowerPoint y de texto, leídos en este PC. Los compañeros buscan en ellos y citan la página. Opcional: descarga un modelo pequeño para buscar por significado.",
    screenMarketplace:
      "Compañeros y habilidades listos para usar. Añade uno y su función ya viene configurada.",
    screenMemory:
      "Datos que tus compañeros deben recordar siempre, como precios o cómo te gusta que se hagan las cosas.",
    screenOrchestrator: "Da un gran objetivo a un equipo de compañeros. Se reparten el trabajo.",
    screenRoutines:
      "Una rutina ejecuta pasos entre compañeros, en orden. Importa una rutina guardada para reutilizarla.",
    screenSchedules:
      "Tareas programadas para más tarde o que se repiten, como un informe diario. Actívalas o desactívalas.",
    screenSettings:
      "Conecta una IA, añade habilidades y herramientas, dáselas a los compañeros en Asignaciones, fija el límite de memoria en Funciones y cambia el idioma y los permisos.",
    screenTasks:
      "Trabajo reciente de todos los compañeros. También puedes pedirle algo nuevo a cualquier compañero.",
    screenUsage: "Cuánto del límite de cada IA han usado tus compañeros.",
    tipApproval:
      "Tu compañero te pregunta antes de actuar. «Permitir una vez» le deja hacer solo esto; «No permitir» lo detiene. No pasa nada hasta que elijas.",
    tipChatFollowUp:
      "¿No es exactamente lo que querías? Responde con tus palabras, como «hazlo más corto» o «escríbelo en otro idioma». Tu compañero sigue con la misma tarea.",
    tipGotIt: "Entendido",
    tipKnowledge:
      "Añade aquí tu lista de precios, políticas o notas. Los compañeros responden a partir de ellas y muestran de qué archivo salió la respuesta.",
    tipMarketplace:
      "Elige un compañero que encaje con tu trabajo y pulsa Añadir. Se une a tu equipo listo para usar y puedes cambiarlo cuando quieras.",
    tipModels:
      "¿No sabes qué elegir? El modelo gratuito funciona sin iniciar sesión. Más tarde, inicia sesión con tu propia cuenta de Claude, ChatGPT o Gemini para respuestas mejores.",
    tipRoutineEditor:
      "Cada paso va a un compañero y pasa su resultado al siguiente. Pon «Pregúntame antes» antes de cualquier cosa que envíe, publique o pague. No se ejecuta nada hasta que pulses Guardar.",
    tipRoutineRun:
      "Aquí aparece cada ejecución. Si un paso salió mal, pulsa Repetir desde aquí en ese paso; los pasos anteriores no se repiten.",
    tipRoutinesStart:
      "¿Eres nuevo en las rutinas? Pulsa Listos para usar para empezar con una ya hecha, o Descríbela y di lo que quieres con tus palabras.",
    tipSchedules:
      "Haz que una tarea se repita sola: elige un compañero, escribe la tarea y elige cuándo. Sahkarmi debe estar abierto a esa hora.",
    tipTurnOff: "Desactivar consejos",
    tourApprovalsBody: "Antes de pagar, enviar o publicar, un compañero te pide aquí tu OK.",
    tourApprovalsTitle: "Revisa lo que te necesita",
    tourBack: "Atrás",
    tourBrowserBody:
      "Abre el navegador propio de este compañero para ver los sitios web que usa, iniciar sesión por él o tomar el control.",
    tourBrowserTitle: "Mira trabajar a tu compañero",
    tourComposerBody:
      "Escribe lo que necesitas y pulsa Enviar. Tu compañero empieza a trabajar en ello.",
    tourComposerTitle: "Empieza una tarea aquí",
    tourFinish: "Terminar",
    tourNext: "Siguiente",
    tourSkip: "Omitir",
    tourStep: "Paso {current} de {total}",
    usageAskNo: "No, gracias",
    usageAskTitle: "¿Nos ayudas a contar usuarios de Sahkarmi?",
    usageAskYes: "Sí, cuéntame",
    usageCountHelp:
      "Una vez al día, Sahkarmi envía un número aleatorio creado para esta copia, la versión de la app, cómo se instaló y tu zona horaria. Nunca tu nombre, chats, archivos ni cuentas. Desactívalo cuando quieras.",
    usageCountLabel: "Contarme como usuario diario",
    usageCountSaveFailed: "No se pudo guardar esta elección. Inténtalo de nuevo en un momento.",
    welcomeBody:
      "Tus compañeros de IA pueden ayudarte a trabajar con información, usar herramientas y automatizar tareas.",
    welcomeConnect: "Conectar una IA",
    welcomeExplore: "Explorar funciones",
    welcomeNeedsProvider: "Conecta una IA para empezar a usar tu compañero de IA.",
    welcomeNotNow: "Ahora no",
    welcomeStart: "Empezar una tarea",
    welcomeTitle: "Te damos la bienvenida a Sahkarmi",
  },
  fr: {
    engineAutoTurnsHint:
      "Sahkarmi décide à chaque démarrage d'un collègue : autant que la mémoire libre de cet ordinateur le permet, en gardant 1,5 GB libres pour le système et vos applis. Au moins un fonctionne toujours.",
    engineAutoTurnsLabel: "Auto : selon la mémoire libre",
    engineCheckHint:
      "S'exécute dans le Dossier partagé après chaque tâche, seulement si vos règles d'autorisation le permettent. Laissez vide pour ignorer.",
    engineCheckLabel: "Commande de vérification (projets logiciels, facultatif)",
    engineCheckPlaceholder: "Par exemple : npm test",
    engineDismiss: "Fermer",
    engineInterruptedBody:
      "Sahkarmi s'est fermé (ou l'IA s'est arrêtée) pendant que {name} y travaillait.",
    engineInterruptedTitle: "Cette tâche a été interrompue avant la fin",
    engineMaxTurnsHint:
      "Les autres attendent leur tour et démarrent dès que l'un a fini. Baissez ce nombre sur un ordinateur lent ou avec 8 GB de mémoire.",
    engineMaxTurnsLabel: "Collègues qui travaillent en même temps",
    enginePlannedByCeo: "Planifié par {name}",
    enginePlannedByTemplate: "Plan standard",
    engineReplanned: "Plan renvoyé {count} fois au CEO pour correction",
    engineReviewTitle: "Deuxième avis",
    engineRunAgain: "Relancer",
    engineSaved: "Enregistré",
    engineSettingsTitle: "Quelle part de cet ordinateur les collègues peuvent utiliser",
    engineUnverifiedHint:
      "Sahkarmi n'a pas pu vérifier ce résultat : la réponse ne cite aucun fichier à examiner.",
    engineVerdictFailed: "Vérification échouée",
    engineVerdictPassed: "Vérifié",
    engineVerdictUnverified: "Non vérifié",
    engineWatchdogHint:
      "Un collègue qui n'écrit rien et ne fait rien pendant ce temps est arrêté, sauf s'il attend votre validation.",
    engineWatchdogLabel: "Arrêter un collègue qui n'avance plus depuis (minutes)",
    maxStepsHint:
      "Claude fait une pause après ce nombre d'étapes, pour ne pas tourner en rond ; demandez-lui de continuer. Augmentez-le pour les longues tâches.",
    maxStepsLabel: "Nombre d'étapes max avant une pause de Claude",
    memoryAutomatic: "Automatique",
    memoryAutomaticHint:
      "Pas de limite pour l'appli : Sahkarmi surveille seulement la mémoire libre de cet ordinateur.",
    memoryCustomLabel: "Limite personnalisée (GB)",
    memoryForecast:
      "Au rythme actuel (+{rate} MB par minute), la limite sera atteinte dans environ {minutes} minutes.",
    memoryIntro:
      "La quantité de RAM que Sahkarmi et les programmes des collègues qu'il lance peuvent utiliser ensemble. Le travail en cours n'est jamais arrêté pour la mémoire ; le nouveau travail en arrière-plan attend, et les programmes inactifs se ferment pour libérer de la place.",
    memoryLevelOk: "Dans la limite",
    memoryLevelOver: "Limite atteinte : le travail en arrière-plan attend",
    memoryLevelWarn: "Proche de la limite : économie de mémoire",
    memoryLimitTitle: "Limite de mémoire",
    memoryMeasuring: "Mesure en cours…",
    memoryPcLow: "Cet ordinateur manque de mémoire libre",
    memoryProcesses: "{count} programmes",
    memoryRecommended: "Conseillé pour cet ordinateur : {limit}",
    memoryUseSuggestion: "Utiliser le conseil",
    memoryUsing: "Sahkarmi utilise {used} sur {limit}",
    memoryUsingNoLimit: "Sahkarmi utilise {used} · cet ordinateur a {free} libres sur {total}",
    memoryWarnHint:
      "À partir de là, les programmes inactifs des collègues se ferment et le travail en arrière-plan attend.",
    memoryWarnLabel: "Avertir et économiser la mémoire à partir de (% de la limite)",
    memoryWhere: "Où va la mémoire",
    meterCpu: "Processeur {percent} %",
    meterPages: "{count} pages de navigateur actives",
    performanceByCoworker: "Par collègue",
    performanceByModel: "Par modèle",
    performanceDone: "Terminé",
    performanceEmpty: "Aucune réponse terminée enregistrée pour l'instant.",
    performanceFailed: "Échoué",
    performanceHide: "Masquer les performances",
    performanceIntro:
      "Comment se sont passées les réponses des collègues sur cet ordinateur : durée, étapes utilisées et résultat. Stocké uniquement sur cet ordinateur ; rien n'est envoyé.",
    performanceMedian: "Durée habituelle",
    performanceRecent: "Réponses récentes",
    performanceRefresh: "Actualiser",
    performanceShow: "Afficher les performances",
    performanceTitle: "Performances",
    performanceTools: "Étapes par réponse",
    performanceTurns: "Réponses",
    teamCancel: "Annuler",
    teamCopied: "Copié",
    teamCopyReport: "Copier le rapport",
    teamEffortHint:
      "Un effort plus élevé réfléchit plus longtemps et donne un meilleur travail, mais prend plus de temps et utilise davantage votre limite.",
    teamEffortLabel: "Effort",
    teamLead: "Responsable : {name}",
    teamLogTitle: "Ce qui s'est passé",
    teamMembersTitle: "Qui travaille dessus",
    teamModelHint:
      "Le responsable de l'équipe et les nouveaux collègues de l'équipe utilisent cette IA. Vos collègues existants gardent la leur. Pour les grands objectifs, choisissez une IA payante : les IA gratuites s'arrêtent quand leur limite du jour est atteinte.",
    teamModelLabel: "Modèle d'IA de l'équipe",
    teamNeedsYou: "L'équipe attend votre OK avant de continuer :",
    teamOpenToDecide: "Ouvrir et décider",
    teamPause: "Mettre en pause",
    teamPlanning: "{name} lit votre objectif et planifie les étapes…",
    teamReportTitle: "Rapport final",
    teamResult: "Ce qu'ils ont rendu",
    teamResume: "Reprendre",
    teamRunsTitle: "Vos projets",
    teamStartFailed: "Le projet n'a pas pu démarrer : {reason}",
    teamStarting: "Démarrage…",
    teamStatusBlocked: "Bloqué",
    teamStatusCompleted: "Terminé",
    teamStatusFailed: "Échoué",
    teamStatusIdle: "Prêt",
    teamStatusPaused: "En pause",
    teamStatusPending: "En attente",
    teamStatusPlanning: "Planification",
    teamStatusRepairing: "Correction",
    teamStatusRunning: "En cours",
    teamStatusWaiting: "En attente",
    teamStepsTitle: "Étapes",
    teamWaiting:
      "En attente de votre OK pour « {title} ». Décidez dans l'écran Validations ou sur Telegram ; le projet continue ensuite tout seul.",
    intelAccuracy: "Prévisions comparées à la réalité : {scored} pour l'instant.",
    intelAddNote: "Ajouter une note",
    intelAdvice: "conseil",
    intelAnalyse: "Vérifier le plan",
    intelApplied: "appliqué",
    intelAskButton: "Classer les collègues",
    intelAskHint:
      "Décrivez une tâche. Sahkarmi classe les collègues de cet espace de travail selon leurs résultats sur ce type de travail. Simple conseil : rien n'est envoyé.",
    intelAskPlaceholder: "Par exemple : préparer le rapport des ventes du mois",
    intelAskTitle: "Qui devrait s'en charger ?",
    intelBad: "Pas bien",
    intelBottlenecks: "Où le travail bloque (30 jours)",
    intelCancel: "Annuler",
    intelColCoworker: "Collègue",
    intelColFailed: "Échecs",
    intelColKind: "Type de travail",
    intelColScore: "Note",
    intelColSuccess: "Réussite",
    intelColTasks: "Tâches",
    intelColTime: "Durée habituelle",
    intelColVerified: "Vérifié",
    intelColWait: "Attente",
    intelConfidence: "Confiance : {level}",
    intelControlsHint:
      "Désactiver les Enseignements dans Paramètres › Fonctionnalités les arrête aussitôt. Vous pouvez aussi revenir à une version antérieure de la prévision d'échec, ou oublier tout ce qui a été appris dans cet espace de travail.",
    intelControlsTitle: "Annuler l'apprentissage",
    intelCritical: "chaîne la plus longue",
    intelDecisionsEmpty: "Aucune décision pour l'instant. Les projets d'équipe en créent.",
    intelDecisionsTitle: "Décisions",
    intelDelete: "Supprimer",
    intelDurationError:
      "Les estimations de durée se trompaient en général d'environ {percent} % sur {count} tâches.",
    intelEdit: "Corriger",
    intelExclude: "Exclure",
    intelFailureRisk: "Risque d'échec : {percent} %",
    intelForecastTitle: "Prévision",
    intelGood: "Bien",
    intelGradeFailed: "Échoué",
    intelGradeInconclusive: "Invérifiable",
    intelGradePartial: "En partie vérifié",
    intelGradeRunning: "En cours",
    intelGrades:
      "Vérifiés {verified} · en partie {partial} · échoués {failed} · invérifiables {inconclusive}",
    intelGradeVerified: "Vérifié",
    intelInclude: "Compter à nouveau",
    intelIssues: "Problèmes trouvés",
    intelKindOfWork: "Type de travail : {category}",
    intelLastError: "Dernier problème : {error}",
    intelLearnable:
      "{labelled} des {finished} travaux terminés apprennent quelque chose ({feedback} avec vos 👍/👎, {excluded} exclus).",
    intelLoading: "Chargement…",
    intelMemory:
      "Mémoire : {free} MB libres sur {total} MB ({pressure}). Un tour lourd d'un collègue demande environ {heavy} MB.",
    intelModeAdaptive: "Apprend et s'adapte",
    intelModeHintAdaptive:
      "Les projets d'équipe peuvent confier une tâche à un collègue aux résultats nettement meilleurs, donner des tâches d'essai à d'autres collègues quand l'habituel s'en sort mal sur ce type de travail, remplacer un collègue disparu, et arrêter une tâche qui échoue deux fois de la même façon. Chaque décision est listée ci-dessous.",
    intelModeHintObserve:
      "Sahkarmi enregistre le travail terminé, en tire des leçons et donne des conseils. Il ne change rien. Les projets d'équipe adaptatifs s'activent dans Paramètres › Fonctionnalités.",
    intelModeHintOff:
      "Rien n'est enregistré. Activez « Enseignements : apprendre du travail terminé » dans Paramètres › Fonctionnalités.",
    intelModelNotUseful:
      "Pas utilisée : après {updates} exemples, elle ne prédit pas encore mieux que la simple moyenne. Les résultats propres à chaque collègue sont utilisés à la place.",
    intelModelNotYet:
      "Apprentissage : {updates} exemples pour l'instant. Elle n'est utilisée qu'après 30 exemples, et seulement si elle fait mieux que le simple taux d'échec.",
    intelModelTitle: "Prévision d'échec",
    intelModelUseful:
      "Utilisée : apprise sur {updates} exemples. Elle prédit mieux que la simple moyenne.",
    intelModeObserve: "Observation",
    intelModeOff: "Désactivé",
    intelNoErrors: "Aucune erreur répétée.",
    intelNoIssues: "Aucun problème trouvé.",
    intelNoOverload: "Aucun collègue n'est surchargé.",
    intelNoteFact: "Fait",
    intelNotePlaceholder: "ex. Emma gère toute la TVA",
    intelNotePreference: "Préférence",
    intelNotesEmpty: "Aucune note pour l'instant.",
    intelNotesHint:
      "Courtes notes tirées du travail terminé. Les propres mots d'un collègue sont marqués non fiables et jamais utilisés pour décider. Corrigez ou supprimez n'importe quelle note.",
    intelNotesTitle: "Notes et leçons",
    intelPick: "Choix : {name}",
    intelPlanSummary:
      "{steps} étapes en {layers} phases, jusqu'à {parallel} à la fois. Temps restant prévu : {time}. Chance que toutes les étapes restantes réussissent : {chance} %.",
    intelPredictedVsActual: "Risque prévu {predicted} % · a pris {took} (estimé {estimated})",
    intelQueueRow: "{name} : {queued} en attente, environ {wait} pour tout traiter",
    intelRecentEmpty:
      "Rien d'enregistré pour l'instant. Le travail terminé des collègues apparaît ici.",
    intelRecentTitle: "Travail récent et ses preuves",
    intelRecorded: "Travail enregistré",
    intelRecordEmpty: "Aucun travail terminé enregistré dans cet espace de travail pour l'instant.",
    intelRecordTitle: "Résultats par type de travail",
    intelRefresh: "Actualiser",
    intelRepeatedErrors: "Erreurs répétées (14 jours)",
    intelReset: "Oublier tout l'apprentissage",
    intelResetConfirm:
      "Supprimer tous les enregistrements, notes, décisions et la prévision d'échec de cet espace de travail ? Les discussions et fichiers ne sont pas touchés. Impossible de revenir en arrière.",
    intelResourcesHint:
      "Mesuré sur cet ordinateur, pas estimé. Le temps processeur peut inclure d'autres travaux faits au même moment.",
    intelResourcesTitle: "Ce que ça coûte",
    intelResourcesTotals:
      "{ops} actions, {ms} ms au total, {cpu} ms de temps processeur. Sahkarmi utilise {rss} MB de mémoire. Données enregistrées : {db}.",
    intelRollback: "Revenir à la version",
    intelRollbackNone: "Pas encore de version antérieure.",
    intelRoutingTitle: "Qui reçoit quelle tâche dans un projet d'équipe",
    intelRunsEmpty: "Aucun projet d'équipe pour l'instant.",
    intelRunsHint:
      "Vérifie le plan d'un projet d'équipe : ordre, plus longue chaîne d'étapes, durée prévue, risques, et problèmes comme des boucles ou deux tâches qui écrivent le même fichier.",
    intelRunsTitle: "Vérification du plan d'équipe",
    intelRuntimes: "Sahkarmi et ses outils d'IA en ce moment",
    intelSave: "Enregistrer",
    intelSimilar: "Travaux similaires précédents",
    intelSourceEstimate: "estimation",
    intelSourceHistory: "mesuré",
    intelSourceModel: "modèle",
    intelStatusTitle: "Ce qu'il sait",
    intelStorage: "{outcomes} enregistrements, {experiences} notes, {size} sur le disque.",
    intelSuggestions: "Changements suggérés",
    intelTypicalTime: "Durée habituelle : {median} (lent : {slow})",
    mcpxAdapter: "Connecter son API web",
    mcpxAdapterAdd: "Ajouter l'adaptateur (désactivé)",
    mcpxAdapterNote:
      "Sahkarmi écrit un petit adaptateur MCP qui appelle l'API web de ce projet sur cet ordinateur uniquement (127.0.0.1). Lancez d'abord vous-même le serveur du projet, puis appuyez sur Tester le serveur.",
    mcpxAddCandidate: "L'ajouter",
    mcpxAddedOff:
      "Un nouveau serveur reste désactivé tant que Tester le serveur n'a pas réussi. Sahkarmi lance le test juste après l'ajout.",
    mcpxAllCoworkers: "Tous les collègues",
    mcpxApprove: "Valider et installer",
    mcpxApproveNote:
      "Seules ces étapes s'exécutent, dans cet ordre. Rien n'est copié depuis le README, et rien ne change en dehors de ce dossier et du dossier d'outils de Sahkarmi.",
    mcpxApproveTitle: "Valider cette installation ?",
    mcpxCandidateTemplate: "Encore un modèle ({tokens}) : complétez ces champs.",
    mcpxChooseCoworkers: "Quels collègues reçoivent ce serveur",
    mcpxChooseWay: "Choisissez comment le lancer",
    mcpxConflict: "{names} existe déjà. Le remplacer par celui collé ?",
    mcpxCoworkers: "Collègues",
    mcpxCwd: "Dossier de démarrage (facultatif)",
    mcpxDiag_auth:
      "Le serveur indique que la clé ou le jeton manque ou est faux. Modifiez le serveur et vérifiez-le.",
    mcpxDiag_buildTools:
      "Il a besoin d'outils de compilation (compilateurs C++ ou Rust) que Sahkarmi n'installera pas. Choisissez un paquet tout prêt ou un autre serveur.",
    mcpxDiag_commandNotFound:
      "Le programme n'a pas pu démarrer : il n'est pas installé, ou Sahkarmi ne le trouve pas. Installez-le, puis appuyez sur Revérifier.",
    mcpxDiag_exited:
      "Le serveur s'est arrêté juste après le démarrage. Ce qu'il a affiché est ci-dessous.",
    mcpxDiag_firstRunTimeout:
      "Il était sans doute encore en train de télécharger au premier lancement. Réessayez et attendez un peu plus.",
    mcpxDiag_longPath:
      "Un chemin de fichier dépasse la longueur permise par Windows (260 caractères). Sahkarmi installe maintenant dans un dossier plus court : appuyez sur Installer à nouveau. Ou activez les chemins longs de Windows.",
    mcpxDiag_moduleMissing:
      "Le serveur a démarré mais des éléments manquent (non installés, ou lancé dans le mauvais dossier).",
    mcpxDiag_noReply:
      "Le programme a démarré mais n'a jamais répondu comme un serveur MCP. Ce n'en est peut-être pas un, ou il attend quelque chose.",
    mcpxDiag_notMcp:
      "Ce programme est une appli web ou une API, pas un serveur MCP : il a ouvert une adresse web au lieu de répondre. Utilisez-le plutôt comme Compétence.",
    mcpxDiag_pathNotFound:
      "Un dossier ou un fichier des réglages n'existe pas. Modifiez le serveur.",
    mcpxDiag_portInUse:
      "Le serveur essaie d'ouvrir un port réseau déjà pris, souvent parce qu'une autre copie tourne. Activez Partagé pour qu'une seule copie tourne.",
    mcpxDiag_pythonVersion: "Il lui faut une autre version de Python (3.11 est le plus sûr).",
    mcpxDiag_stdoutNoise:
      "Le serveur affiche du texte normal là où les messages MCP devraient passer. Cherchez une option --quiet ou stdio, ou prévenez son auteur.",
    mcpxDiag_storeStub:
      "Windows a ouvert le Microsoft Store au lieu de Python : aucun vrai Python n'est installé.",
    mcpxDiag_unknown: "Un problème est survenu. Ce que le serveur a affiché est ci-dessous.",
    mcpxDownload: "Télécharger",
    mcpxEvidence: "Comment Sahkarmi le sait",
    mcpxFix_edit: "Modifier le serveur",
    mcpxFix_installNode: "Installer Node.js pour moi",
    mcpxFix_installPython: "Installer Python 3.11 pour moi",
    mcpxFix_installUv: "Installer uv pour moi",
    mcpxFix_recheck: "Revérifier",
    mcpxFix_reinstall: "Installer à nouveau",
    mcpxFix_retryLong: "Réessayer (attendre plus)",
    mcpxFix_shared: "Une seule copie pour tous",
    mcpxFix_skillRoute: "L'utiliser autrement",
    mcpxFolder: "Dossier",
    mcpxGetIt: "Page de téléchargement",
    mcpxGetPexels: "Obtenir une clé Pexels gratuite",
    mcpxHeavy:
      "Celui-ci est lourd (vidéo, voix ou bibliothèques d'IA). Lancez une seule copie à la fois : il peut ralentir un ordinateur avec 8 GB de mémoire.",
    mcpxHeavyServer:
      "Ce serveur charge de grosses bibliothèques. Activez Partagé pour qu'il ne démarre pas une fois par discussion.",
    mcpxInstallDone:
      "Installé. Vérifiez le résultat du test dans la liste ci-dessous, puis activez-le.",
    mcpxInstallFailed: "L'installation s'est arrêtée : {reason}",
    mcpxInstallForMe: "Installer pour moi",
    mcpxInstalling: "Installation… cela peut prendre quelques minutes.",
    mcpxInstallLog: "Afficher les détails",
    mcpxKeep: "Garder le mien",
    mcpxKindBuild: "C'est un serveur MCP, mais il faut d'abord l'installer depuis son code source.",
    mcpxKindHttp: "C'est un serveur MCP hébergé (une adresse web).",
    mcpxKindNotMcp: "Ce n'est pas un serveur MCP.",
    mcpxKindStdio: "C'est un serveur MCP : les collègues peuvent utiliser ses outils.",
    mcpxKindUnknown: "Sahkarmi n'a pas pu savoir ce que c'est.",
    mcpxLastChecked: "Vérifié {time}",
    mcpxNeeds: "Cet ordinateur a besoin de : {tools}",
    mcpxNeedsTest:
      "Nouveau serveur : appuyez sur Tester le serveur. Vous pourrez l'activer une fois le test réussi.",
    mcpxNotMcpApi: "Il fait tourner son propre petit serveur web (une API) sur votre ordinateur.",
    mcpxNotMcpCli:
      "C'est un programme qu'on lance en tapant des commandes (un outil en ligne de commande).",
    mcpxNotMcpWebapp: "C'est une appli qui s'ouvre dans votre navigateur web.",
    mcpxNotMcpWhy:
      "Les collègues ne peuvent pas le brancher comme outils MCP, et l'ajouter comme serveur MCP échouerait. Sahkarmi peut l'installer pour vous et écrire une Compétence qui explique aux collègues comment le lancer. Vous validez chaque lancement.",
    mcpxOptional: "facultatif",
    mcpxPinned: "Version vérifiée : {commit}.",
    mcpxProblemMissingCommand:
      "Windows ne trouve pas « {command} » sur cet ordinateur, donc les collègues n'auront pas les outils de ce serveur. Installez-le, ou modifiez le serveur avec son chemin complet, puis appuyez sur Revérifier.",
    mcpxProblemMissingEnv: "Ce serveur a besoin de {name}. Modifiez le serveur et ajoutez-le.",
    mcpxProblemMissingFile:
      "Le fichier « {path} » n'existe pas. Vérifiez le dossier, ou téléchargez d'abord le serveur.",
    mcpxProblemMissingFolder:
      "Le dossier « {path} » n'existe pas. Modifiez le serveur et indiquez le dossier où il se trouve vraiment.",
    mcpxProblemPlaceholder:
      "C'est un modèle : remplacez « {token} » par la vraie valeur (par exemple le dossier du serveur), puis activez-le.",
    mcpxProblemPlaceholderKey:
      "C'est un modèle : {key} indique encore « {token} ». Modifiez le serveur et mettez la vraie valeur.",
    mcpxProblemStoreStub:
      "« {command} » n'est que le raccourci du Microsoft Store, pas un vrai Python. Installez Python 3.11, puis appuyez sur Revérifier.",
    mcpxRecheck: "Revérifier",
    mcpxRecheckHint:
      "Vous venez d'installer quelque chose ? Appuyez sur Revérifier : Sahkarmi le recherche de nouveau, sans redémarrage.",
    mcpxReplace: "Remplacer",
    mcpxRequired: "obligatoire",
    mcpxShared:
      "Partagé : démarrer une fois pour tous les collègues (économise la mémoire ; s'arrête en cas d'inactivité)",
    mcpxShowDetails: "Ce que le serveur a affiché",
    mcpxSize: "Environ {min} à {max}",
    mcpxSizeUnknown: "Taille inconnue",
    mcpxSkillDone: "Terminé. La Compétence « {name} » est dans Paramètres › Compétences.",
    mcpxSkillIntro:
      "Ce projet est un programme normal, pas un serveur MCP. Sahkarmi peut l'installer dans son propre dossier et écrire une courte Compétence, pour que vos collègues le lancent pour vous (vous validez chaque lancement).",
    mcpxSkillKeys:
      "Avant la première vidéo, il faut une clé Pexels gratuite (vidéos d'illustration) et une IA pour écrire le script (votre propre clé ou une gratuite). La voix est gratuite.",
    mcpxSkillOutput:
      "Les vidéos terminées sont enregistrées dans le dossier MoneyPrinterTurbo. Appuyez sur Afficher dans le dossier pour l'ouvrir.",
    mcpxSkillTitle: "Utiliser « {name} » comme Compétence",
    mcpxSomeCoworkers: "{count} collègues",
    mcpxSource: "Source",
    mcpxStep_build: "Le compiler",
    mcpxStep_clone: "Télécharger le code à la version vérifiée",
    mcpxStep_dockerPull: "Télécharger l'image Docker",
    mcpxStep_downloadNode: "Télécharger Node.js (portable) dans le dossier d'outils de Sahkarmi",
    mcpxStep_downloadUv:
      "Télécharger uv (gestionnaire de paquets Python) dans le dossier d'outils de Sahkarmi",
    mcpxStep_npm: "Installer le paquet Node.js dans son propre dossier",
    mcpxStep_pip: "Installer le paquet (version vérifiée)",
    mcpxStep_pythonInstall: "Obtenir une copie privée de Python (ne modifie pas votre système)",
    mcpxStep_save: "Enregistrer le serveur (désactivé)",
    mcpxStep_skill: "Ajouter une Compétence Sahkarmi qui explique aux collègues comment l'utiliser",
    mcpxStep_test: "Le tester : se connecter et lister ses outils",
    mcpxStep_venv: "Créer un environnement Python séparé pour lui",
    mcpxStep_verify: "Vérifier que le programme démarre",
    mcpxTest: "Tester le serveur",
    mcpxTestFailed: "Échec du test : {reason}",
    mcpxTesting:
      "Test en cours… le premier lancement peut prendre jusqu'à une minute le temps du téléchargement.",
    mcpxTestOk: "Fonctionne : {count} outils ({names}).",
    mcpxTestOkNone: "Il démarre, mais ne propose aucun outil.",
    mcpxTools: "Outils",
    mcpxUnknownHint:
      "Aucun réglage MCP, fichier de paquet ou code MCP trouvé. Si son README montre du JSON MCP, collez-le dans la case ci-dessus.",
    mcpxUseAsSkill: "Utiliser comme compétence",
    checkBrowser: "Regarder le navigateur",
    checkBrowserHint:
      "Cliquez sur Navigateur en haut d'une discussion pour regarder votre collègue. Cliquez sur Prendre la main pour l'utiliser vous-même.",
    checkProvider: "Connecter une IA",
    checkProviderAction: "Connecter",
    checkProviderHint: "Vos collègues ont besoin d'une IA pour réfléchir et répondre.",
    checkTask: "Lancer votre première tâche",
    checkTaskAction: "Lancer une tâche",
    checkTaskHint:
      "Tapez ce dont vous avez besoin dans la zone de discussion et appuyez sur Envoyer.",
    checkTools: "Ajouter des Compétences ou des outils",
    checkToolsAction: "Ouvrir les Compétences",
    checkToolsHint:
      "Les Compétences sont des étapes qu'un collègue suit. Les serveurs MCP branchent des outils que votre collègue peut utiliser, comme GitHub.",
    checkWorkflow: "Réutiliser une routine",
    checkWorkflowAction: "Ouvrir les Routines",
    checkWorkflowHint:
      "Une routine refait les mêmes étapes. Importez une routine enregistrée pour la réutiliser.",
    crewPickerLabel: "Robot 3D",
    crewPickRobot: "Utiliser le robot {name}",
    helpAAddNow:
      "Oui. Tapez-la et appuyez sur Ajouter à cette tâche maintenant. Le collègue prend votre nouvelle consigne et continue la même tâche ; il ne recommence pas. Appuyez plutôt sur Envoyer s'il doit attendre la fin de la tâche en cours.",
    helpAApprovals:
      "Avant tout ce qui envoie, publie, paie, supprime ou modifie votre ordinateur, un collègue vous demande. « Autoriser une fois » permet uniquement cette action ; « Ne pas autoriser » l'arrête. Vous pouvez répondre ici ou sur Telegram.",
    helpAContact:
      "Écrivez-nous à sahkarmi.site@gmail.com en expliquant ce que vous avez essayé, avec une capture d'écran. Vous pouvez aussi appuyer sur Faire le tour pour une courte visite.",
    helpADescribe:
      "Oui. Dans Routines, appuyez sur Décrire et dites ce qui doit se passer, quand et par qui. Votre CEO rédige les étapes ; vous les vérifiez et appuyez sur Enregistrer. Rien ne tourne avant.",
    helpAFirstTask:
      "Choisissez un collègue à gauche, tapez ce dont vous avez besoin avec des mots simples dans la zone en bas et appuyez sur Entrée. Les réponses, étapes et fichiers apparaissent dans la discussion. Utilisez le trombone pour ajouter un fichier et le micro pour parler.",
    helpAFree:
      "Oui. Commencez avec le modèle gratuit, sans connexion. Pour de meilleures réponses, connectez-vous avec votre propre compte Claude, ChatGPT ou Gemini dans Paramètres › IA et modèles ; les limites de votre abonnement s'appliquent alors.",
    helpAInterrupted:
      "La tâche s'est arrêtée avant la fin, par exemple parce que l'appli s'est fermée. Appuyez de nouveau sur Envoyer sur ce message pour le renvoyer.",
    helpAllDone:
      "Vous avez essayé les fonctions principales. L'aide reste ici quand vous en avez besoin.",
    helpAModels:
      "Gardez le modèle gratuit pendant vos essais. Quand vous voulez de meilleures réponses, ouvrez Paramètres › IA et modèles et connectez-vous. Chaque collègue peut utiliser une IA différente via le menu au-dessus de sa discussion.",
    helpAPhone:
      "Oui, de deux façons gratuites, toutes deux dans Paramètres › Téléphone. Même Wi-Fi ou Tailscale : validez les demandes, discutez et lancez des routines depuis une page privée sur votre téléphone ; à configurer une fois avec l'appli gratuite Tailscale et un QR code. Telegram : touchez Valider ou Refuser, ou envoyez /pending. Dans les deux cas, Sahkarmi doit tourner sur votre ordinateur (la zone de notification suffit).",
    helpAPickModel:
      "Sous la zone de message, choisissez l'IA de cette discussion et son Effort. Faible est rapide pour les petites tâches. Élevé ou Max réfléchit plus longtemps et travaille mieux sur les grosses tâches, mais prend plus de temps et utilise davantage votre limite. Votre choix est gardé pour cette discussion.",
    helpAPrivacy:
      "Sur votre ordinateur. Vos discussions, fichiers, mémoire et connaissances restent ici. Un message part uniquement vers l'IA que vous avez choisie pour ce collègue.",
    helpAReadyMade:
      "Oui. Dans Routines, appuyez sur Prêts à l'emploi pour 10 tâches courantes, comme un contrôle fiscal hebdomadaire, des relances de paiement et un rapport des ventes du lundi. Appuyez sur Utiliser, modifiez ce que vous voulez et enregistrez.",
    helpARerun:
      "Non. Ouvrez la routine, trouvez l'étape dans le dernier lancement et appuyez sur Relancer d'ici. Cette étape et les suivantes repartent ; les résultats et validations précédents sont réutilisés.",
    helpARoutine:
      "Une routine, c'est du travail qui se fait tout seul : une liste d'étapes, chacune faite par un collègue, dont le résultat passe au suivant. Lancez-la avec Lancer maintenant ou selon un planning, par exemple chaque lundi à 9 h.",
    helpASteps:
      "Un collègue fait une tâche : un collègue fait le travail. Vérifier oui / non : un collègue répond à une question, et Non arrête la routine ou saute plus loin. Me demander d'abord : attend votre validation. Envoyer le résultat : met le résultat dans un fichier ou sur votre Telegram.",
    helpASwitchAccount:
      "Ouvrez Paramètres › IA et modèles, appuyez sur Déconnecter à côté de ChatGPT ou Claude, puis sur Connecter et connectez-vous avec l'autre compte. Vos collègues, discussions et fichiers restent tels quels. À noter : la connexion ChatGPT est partagée avec l'appli Codex sur cet ordinateur.",
    helpATeamProject:
      "Ouvrez Projet d'équipe, écrivez l'objectif en une ou deux lignes (par exemple : faire une publication d'offre de fêtes, une liste de prix et un message WhatsApp pour les clients) et appuyez sur Lancer le projet. Un responsable d'équipe planifie les étapes, ajoute un collègue pour chaque type de travail, et ils travaillent côte à côte. Vous voyez chaque étape, pouvez mettre en pause ou arrêter, et recevez un seul rapport à la fin.",
    helpAVoice:
      "Oui. Appuyez sur le micro et choisissez la langue sous Je vais parler en. La première fois, Sahkarmi propose de télécharger cette langue une fois (elle marche ensuite sans internet). Parlez, vérifiez les mots, puis envoyez.",
    helpClose: "Fermer l'aide",
    helpDone: "Terminé",
    helpGettingStarted: "Premiers pas",
    helpGroupConnect: "Téléphone, navigateur et outils",
    helpGroupFix: "Quand quelque chose ne va pas",
    helpGroupRoutines: "Routines (travail automatique)",
    helpGroupSafety: "Validations et confidentialité",
    helpGroupStart: "Pour bien démarrer",
    helpGroupTeam: "Votre équipe",
    helpHideChecklist: "Masquer",
    helpNoResults:
      "Aucune réponse ne correspond à « {query} ». Essayez un mot plus simple, ou écrivez-nous à sahkarmi.site@gmail.com.",
    helpOptional: "Facultatif",
    helpQAddNow: "Puis-je ajouter une consigne pendant qu'un collègue travaille ?",
    helpQApprovals: "Pourquoi un collègue me demande-t-il avant d'agir ?",
    helpQAssign: "Comment choisir qui peut utiliser une appli ou un outil ?",
    helpQBrowser: "Comment les collègues utilisent-ils les sites web ?",
    helpQCeo: "Comment le CEO répartit-il le travail ?",
    helpQContact: "J'ai encore besoin d'aide.",
    helpQCrew: "Comment donner un visage 3D à un collègue ?",
    helpQDeleteWorkspace: "Comment supprimer un espace de travail ?",
    helpQDescribe: "Sahkarmi peut-il créer une routine pour moi ?",
    helpQErrors: "Quelque chose a échoué. Que faire ?",
    helpQFirstTask: "Comment confier une tâche à un collègue ?",
    helpQFree: "Sahkarmi est-il vraiment gratuit ?",
    helpQInterrupted: "Mon message indique Interrompu. Et maintenant ?",
    helpQMcp: "Comment ajouter un serveur d'outils (MCP) ?",
    helpQModels: "Quelle IA choisir ?",
    helpQPickModel: "Comment choisir l'IA et son niveau de réflexion ?",
    helpQPrivacy: "Où sont gardés mes discussions et fichiers ?",
    helpQPublishing: "Comment les publications sur les réseaux sociaux sont-elles sécurisées ?",
    helpQReadyMade: "Y a-t-il des routines prêtes à l'emploi ?",
    helpQRerun: "Une étape a échoué. Dois-je tout recommencer ?",
    helpQRoutine: "Qu'est-ce qu'une routine ?",
    helpQSlow: "Mon ordinateur est lent. Puis-je limiter Sahkarmi ?",
    helpQSteps: "À quoi servent les types d'étapes ?",
    helpQSwitchAccount: "Comment utiliser un autre compte ChatGPT ou Claude ?",
    helpQTeamProject: "Comment confier une grosse tâche à toute une équipe ?",
    helpQTelegram: "Puis-je utiliser Sahkarmi depuis mon téléphone ?",
    helpQVoice: "Puis-je parler en bengali ou en hindi ?",
    helpReset: "Réinitialiser l'aide",
    helpResetCancel: "Annuler",
    helpResetConfirm: "Afficher de nouveau la carte de bienvenue et la liste de démarrage ?",
    helpResetDone: "Terminé. La carte de bienvenue s'affichera dans une discussion vide.",
    helpResetYes: "Oui, réinitialiser",
    helpSearch: "Rechercher dans l'aide",
    helpShowAll: "Tout afficher ({count})",
    helpShowChecklist: "Afficher",
    helpShowFewer: "Afficher moins",
    helpShowMeAround: "Faire le tour",
    helpTeamTitle: "Votre équipe",
    helpThisScreen: "À propos de cet écran",
    helpTipAssign:
      "Qui peut utiliser quoi : Paramètres › Attributions liste chaque API, appli, compétence et serveur MCP, qui l'a, et s'il est prêt ou ce qui manque. Appuyez sur Attribuer pour le donner à tout le monde, à un espace de travail ou à des collègues choisis.",
    helpTipBrowser:
      "Navigateur : chaque collègue a son propre navigateur et ses connexions, alors connectez-vous une fois dans chaque collègue qui a besoin d'un site. Les pages inutilisées depuis un moment se mettent en veille pour garder l'appli légère ; elles se réveillent à l'ouverture, toujours connectées.",
    helpTipCeo:
      "CEO : ouvrez le menu de l'espace de travail en haut à gauche, choisissez Équipe et CEO, puis un collègue. Confiez-lui une tâche ; il répartit le travail, rassemble les résultats et vous fait un rapport. Il ne décide des validations que pour les types que vous cochez, pendant 24 heures.",
    helpTipCrew:
      "Robots 3D : ouvrez les Paramètres d'un collègue, appuyez sur son image et choisissez un robot. Il bouge pendant que le collègue travaille. Dans une discussion vide, appuyez sur un robot pour le donner à ce collègue.",
    helpTipDeleteWorkspace:
      "Supprimer un espace de travail : dans Équipe et CEO, choisissez de déplacer ses collègues ou de les supprimer aussi, puis confirmez. Les fichiers qu'ils ont enregistrés restent sur votre ordinateur.",
    helpTipErrors:
      "Quand quelque chose échoue, le message explique simplement ce qui s'est passé et quoi faire ensuite, par exemple reconnecter une appli ou réessayer plus tard.",
    helpTipMcp:
      "Serveurs d'outils : ajoutez-en un dans Paramètres › Serveurs MCP et appuyez sur Tester le serveur ; il ne s'active qu'une fois le test réussi. Si un serveur tombe en panne pendant une tâche, Sahkarmi le met de côté un moment, vous dit lequel, et renvoie votre message.",
    helpTipMemory:
      "Limite de mémoire : Paramètres › Fonctionnalités › Limite de mémoire. Choisissez combien de RAM Sahkarmi peut utiliser. Il prévient tôt, indique quand la limite sera atteinte au rythme actuel, et fait attendre le nouveau travail en arrière-plan pour que votre ordinateur reste rapide. Le travail en cours n'est jamais arrêté.",
    helpTipPublishing:
      "Publications : la première fois qu'un collègue publie sur Facebook, Instagram ou LinkedIn, vous validez le compte sur lequel il est connecté. Ensuite, il s'arrête si un autre compte est connecté ou si le compte ne peut pas être confirmé. Vous pouvez retirer un compte lié dans Équipe et CEO.",
    helpTipsHint:
      "Une courte astuce la première fois que vous arrivez sur une fonction. Chacune ne s'affiche qu'une fois.",
    helpTipsLabel: "Astuces à côté des fonctions",
    helpTipTelegram:
      "Telegram : après l'association dans Paramètres › Téléphone, touchez Valider ou Refuser sur une demande, ou envoyez /pending pour voir ce qui attend. Sahkarmi doit être ouvert sur votre ordinateur. Envoyer /ceo au bot transmet votre discussion au CEO.",
    helpTopicsTitle: "Questions et réponses",
    screenActivity:
      "Les actions que vos règles d'autorisation ont bloquées, demandées ou permises. Les secrets sont retirés.",
    screenApprovals:
      "Les collègues demandent ici avant de payer, envoyer, publier ou soumettre. Vous décidez, ici ou sur Telegram, et chaque décision indique qui l'a prise.",
    screenBusiness:
      "Les objectifs que vous fixez, comme 40 commandes ce mois-ci, et où vous en êtes.",
    screenCoworker:
      "Tapez une tâche dans la zone ci-dessous. Les réponses, étapes et fichiers apparaissent dans cette discussion.",
    screenFiles:
      "Un dossier que chaque collègue peut lire et modifier. Mettez-y des fichiers pour les partager.",
    screenKnowledge:
      "Vos fichiers PDF, Word, Excel, PowerPoint et texte, lus sur cet ordinateur. Les collègues y cherchent et citent la page. Facultatif : téléchargez un petit modèle pour chercher par le sens.",
    screenMarketplace:
      "Des collègues et compétences prêts à l'emploi. Ajoutez-en un, son rôle est déjà défini.",
    screenMemory:
      "Les infos que vos collègues doivent toujours retenir, comme les prix ou votre façon de travailler.",
    screenOrchestrator:
      "Confiez un grand objectif à une équipe de collègues. Ils se partagent le travail.",
    screenRoutines:
      "Une routine enchaîne des étapes entre collègues, dans l'ordre. Importez une routine enregistrée pour la réutiliser.",
    screenSchedules:
      "Les tâches prévues pour plus tard ou répétées, comme un rapport quotidien. Activez-les ou désactivez-les.",
    screenSettings:
      "Connectez une IA, ajoutez des compétences et des outils, donnez-les aux collègues dans Attributions, réglez la limite de mémoire dans Fonctionnalités, et changez la langue et les autorisations.",
    screenTasks:
      "Le travail récent de chaque collègue. Vous pouvez aussi demander quelque chose de nouveau à n'importe quel collègue.",
    screenUsage: "Quelle part de la limite de chaque IA vos collègues ont utilisée.",
    tipApproval:
      "Votre collègue demande avant d'agir. « Autoriser une fois » lui permet de faire uniquement cette chose ; « Ne pas autoriser » l'arrête. Rien ne se passe tant que vous n'avez pas choisi.",
    tipChatFollowUp:
      "Pas tout à fait ça ? Répondez simplement avec vos mots, comme « fais plus court » ou « écris-le dans une autre langue ». Votre collègue continue sur la même tâche.",
    tipGotIt: "Compris",
    tipKnowledge:
      "Ajoutez ici votre liste de prix, vos règles ou vos notes. Les collègues répondent à partir d'eux et indiquent de quel fichier vient la réponse.",
    tipMarketplace:
      "Choisissez un collègue adapté à votre travail et appuyez sur Ajouter. Il rejoint votre équipe prêt à l'emploi, et vous pouvez le modifier à tout moment.",
    tipModels:
      "Vous hésitez ? Le modèle gratuit fonctionne sans connexion. Connectez plus tard votre propre Claude, ChatGPT ou Gemini pour de meilleures réponses.",
    tipRoutineEditor:
      "Chaque étape va à un collègue et transmet son résultat à la suivante. Mettez « Me demander d'abord » avant tout ce qui envoie, publie ou paie. Rien ne tourne tant que vous n'avez pas enregistré.",
    tipRoutineRun:
      "Chaque lancement est listé ici. Si une étape a mal tourné, appuyez sur Relancer d'ici sur cette étape ; les étapes précédentes ne sont pas refaites.",
    tipRoutinesStart:
      "Nouveau dans les routines ? Appuyez sur Prêts à l'emploi pour partir d'une routine toute faite, ou sur Décrire et dites ce que vous voulez avec vos mots.",
    tipSchedules:
      "Faites répéter une tâche toute seule : choisissez un collègue, écrivez la tâche et choisissez quand. Sahkarmi doit être ouvert à ce moment-là.",
    tipTurnOff: "Désactiver les astuces",
    tourApprovalsBody: "Avant de payer, envoyer ou publier, un collègue vous demande votre OK ici.",
    tourApprovalsTitle: "Voir ce qui vous attend",
    tourBack: "Retour",
    tourBrowserBody:
      "Ouvrez le navigateur de ce collègue pour voir les sites qu'il utilise, vous y connecter pour lui, ou prendre la main.",
    tourBrowserTitle: "Regardez votre collègue travailler",
    tourComposerBody:
      "Tapez ce dont vous avez besoin et appuyez sur Envoyer. Votre collègue s'y met.",
    tourComposerTitle: "Lancez une tâche ici",
    tourFinish: "Terminer",
    tourNext: "Suivant",
    tourSkip: "Passer",
    tourStep: "Étape {current} sur {total}",
    usageAskNo: "Non merci",
    usageAskTitle: "Nous aider à compter les utilisateurs de Sahkarmi ?",
    usageAskYes: "Oui, comptez-moi",
    usageCountHelp:
      "Une fois par jour, Sahkarmi envoie un nombre aléatoire créé pour cette copie, la version de l'appli, son mode d'installation et votre fuseau horaire. Jamais votre nom, vos discussions, fichiers ou comptes. Désactivable à tout moment.",
    usageCountLabel: "Me compter comme utilisateur quotidien",
    usageCountSaveFailed: "Impossible d'enregistrer ce choix. Réessayez dans un instant.",
    welcomeBody:
      "Vos collègues IA peuvent vous aider à traiter des informations, utiliser des outils et automatiser des tâches.",
    welcomeConnect: "Connecter une IA",
    welcomeExplore: "Découvrir les fonctionnalités",
    welcomeNeedsProvider: "Connectez une IA pour commencer à utiliser votre collègue IA.",
    welcomeNotNow: "Pas maintenant",
    welcomeStart: "Lancer une tâche",
    welcomeTitle: "Bienvenue dans Sahkarmi",
  },
  he: {
    engineAutoTurnsHint:
      "Sahkarmi מחליט בכל פעם שעמית מתחיל: כמה שהזיכרון הפנוי של המחשב מאפשר, תוך השארת 1.5 GB פנויים למערכת ולאפליקציות שלכם. לפחות אחד תמיד עובד.",
    engineAutoTurnsLabel: "אוטומטי: לפי הזיכרון הפנוי",
    engineCheckHint:
      "רץ בתיקייה המשותפת אחרי כל משימה, רק כפי שכללי ההרשאות שלכם מתירים. השאירו ריק כדי לדלג.",
    engineCheckLabel: "פקודת בדיקה (פרויקטי תוכנה, לא חובה)",
    engineCheckPlaceholder: "לדוגמה: npm test",
    engineDismiss: "סגירה",
    engineInterruptedBody: "Sahkarmi נסגר (או שה-AI נעצר) בזמן ש-{name} עבד על זה.",
    engineInterruptedTitle: "המשימה הזו נקטעה לפני שהסתיימה",
    engineMaxTurnsHint:
      "האחרים מחכים לתורם ומתחילים ברגע שאחד מסיים. הורידו את המספר במחשב איטי או במחשב עם 8 GB זיכרון.",
    engineMaxTurnsLabel: "עמיתים שעובדים בו-זמנית",
    enginePlannedByCeo: "תוכנן על ידי {name}",
    enginePlannedByTemplate: "תוכנית רגילה",
    engineReplanned: "התוכנית הוחזרה למנכ״ל לתיקון {count} פעמים",
    engineReviewTitle: "דעה נוספת",
    engineRunAgain: "הפעל שוב",
    engineSaved: "נשמר",
    engineSettingsTitle: "כמה מהמחשב הזה העמיתים יכולים לנצל",
    engineUnverifiedHint: "Sahkarmi לא הצליח לבדוק את התוצאה בעצמו: התשובה לא מציינת קבצים לבדיקה.",
    engineVerdictFailed: "הבדיקה נכשלה",
    engineVerdictPassed: "נבדק",
    engineVerdictUnverified: "לא אומת",
    engineWatchdogHint:
      "עמית שלא כותב ולא עושה כלום במשך הזמן הזה ייעצר, אלא אם הוא מחכה לאישור שלכם.",
    engineWatchdogLabel: "עצירת עמית שלא מתקדם במשך (דקות)",
    maxStepsHint:
      "Claude עוצר אחרי מספר השלבים הזה, כדי שלא יחזור על עצמו בלי סוף; בקשו ממנו להמשיך. הגדילו את המספר למשימות ארוכות.",
    maxStepsLabel: "מקסימום שלבים לפני ש-Claude עוצר",
    memoryAutomatic: "אוטומטי",
    memoryAutomaticHint: "אין מגבלה לאפליקציה: Sahkarmi רק עוקב אחרי הזיכרון הפנוי של המחשב.",
    memoryCustomLabel: "מגבלה מותאמת (GB)",
    memoryForecast: "בקצב הגידול הנוכחי (+{rate} MB לדקה) המגבלה תושג בעוד כ-{minutes} דקות.",
    memoryIntro:
      "כמה RAM מותר ל-Sahkarmi ולתוכנות העמיתים שהוא מפעיל לנצל יחד. עבודה שכבר רצה אף פעם לא נעצרת בגלל זיכרון; עבודת רקע חדשה מחכה, ותוכנות לא פעילות נסגרות כדי לפנות מקום.",
    memoryLevelOk: "בתוך המגבלה",
    memoryLevelOver: "במגבלה: עבודת הרקע מחכה",
    memoryLevelWarn: "קרוב למגבלה: חוסכים זיכרון",
    memoryLimitTitle: "מגבלת זיכרון",
    memoryMeasuring: "מודד…",
    memoryPcLow: "למחשב הזה נשאר מעט זיכרון פנוי",
    memoryProcesses: "{count} תוכנות",
    memoryRecommended: "מומלץ למחשב הזה: {limit}",
    memoryUseSuggestion: "השתמש בהמלצה",
    memoryUsing: "Sahkarmi משתמש ב-{used} מתוך {limit}",
    memoryUsingNoLimit: "Sahkarmi משתמש ב-{used} · במחשב הזה פנויים {free} מתוך {total}",
    memoryWarnHint: "מכאן תוכנות עמיתים לא פעילות נסגרות ועבודת הרקע מחכה.",
    memoryWarnLabel: "אזהרה וחיסכון בזיכרון החל מ- (% מהמגבלה)",
    memoryWhere: "לאן הולך הזיכרון",
    meterCpu: "מעבד {percent}%",
    meterPages: "{count} דפי דפדפן פעילים",
    performanceByCoworker: "לפי עמית",
    performanceByModel: "לפי מודל",
    performanceDone: "הושלם",
    performanceEmpty: "עדיין לא נרשמו תשובות שהסתיימו.",
    performanceFailed: "נכשל",
    performanceHide: "הסתר ביצועים",
    performanceIntro:
      "איך הלכו תשובות העמיתים במחשב הזה: זמן, שלבים ותוצאה. נשמר רק במחשב הזה; שום דבר לא נשלח לשום מקום.",
    performanceMedian: "זמן טיפוסי",
    performanceRecent: "תשובות אחרונות",
    performanceRefresh: "רענון",
    performanceShow: "הצג ביצועים",
    performanceTitle: "ביצועים",
    performanceTools: "שלבים לתשובה",
    performanceTurns: "תשובות",
    teamCancel: "ביטול",
    teamCopied: "הועתק",
    teamCopyReport: "העתק דוח",
    teamEffortHint:
      "מאמץ גבוה יותר חושב יותר זמן ומפיק עבודה טובה יותר, אבל לוקח יותר זמן ומנצל יותר מהמכסה שלכם.",
    teamEffortLabel: "מאמץ",
    teamLead: "ראש הצוות: {name}",
    teamLogTitle: "מה קרה",
    teamMembersTitle: "מי עובד על זה",
    teamModelHint:
      "ראש הצוות ועמיתים חדשים בצוות משתמשים ב-AI הזה. עמיתים קיימים שומרים על שלהם. למטרות גדולות בחרו AI בתשלום: AI חינמי נעצר כשהמכסה היומית נגמרת.",
    teamModelLabel: "מודל ה-AI של הצוות",
    teamNeedsYou: "הצוות מחכה לאישור שלכם כדי להמשיך:",
    teamOpenToDecide: "פתחו והחליטו",
    teamPause: "השהיה",
    teamPlanning: "{name} קורא את המטרה שלכם ומתכנן את השלבים…",
    teamReportTitle: "דוח סופי",
    teamResult: "מה הם החזירו",
    teamResume: "המשך",
    teamRunsTitle: "הפרויקטים שלכם",
    teamStartFailed: "לא ניתן היה להתחיל את הפרויקט: {reason}",
    teamStarting: "מתחיל…",
    teamStatusBlocked: "חסום",
    teamStatusCompleted: "הושלם",
    teamStatusFailed: "נכשל",
    teamStatusIdle: "מוכן",
    teamStatusPaused: "מושהה",
    teamStatusPending: "ממתין",
    teamStatusPlanning: "מתכנן",
    teamStatusRepairing: "מתקן",
    teamStatusRunning: "עובד",
    teamStatusWaiting: "ממתין",
    teamStepsTitle: "שלבים",
    teamWaiting:
      "מחכה לאישור שלכם על „{title}“. החליטו במסך האישורים או ב-Telegram; אחרי זה הפרויקט ממשיך לבד.",
    intelAccuracy: "תחזיות שנבדקו מול מה שקרה בפועל: {scored} עד עכשיו.",
    intelAddNote: "הוסף הערה",
    intelAdvice: "עצה",
    intelAnalyse: "בדוק תוכנית",
    intelApplied: "הוחל",
    intelAskButton: "דרג עמיתים",
    intelAskHint:
      "תארו משימה. Sahkarmi מדרג את העמיתים בסביבת העבודה הזו לפי הניסיון שלהם בעבודה מהסוג הזה. עצה בלבד: שום דבר לא נשלח.",
    intelAskPlaceholder: "לדוגמה: הכנת דוח המכירות החודשי",
    intelAskTitle: "מי צריך לעשות את זה?",
    intelBad: "לא טוב",
    intelBottlenecks: "איפה העבודה נתקעת (30 יום)",
    intelCancel: "ביטול",
    intelColCoworker: "עמית",
    intelColFailed: "נכשלו",
    intelColKind: "סוג עבודה",
    intelColScore: "ציון",
    intelColSuccess: "הצלחה",
    intelColTasks: "משימות",
    intelColTime: "זמן טיפוסי",
    intelColVerified: "אומתו",
    intelColWait: "המתנה",
    intelConfidence: "רמת ביטחון: {level}",
    intelControlsHint:
      "כיבוי של תובנות בהגדרות › תכונות עוצר אותן מיד. אפשר גם להחזיר את חיזוי הכישלונות לגרסה קודמת, או למחוק את כל מה שנלמד בסביבת העבודה הזו.",
    intelControlsTitle: "ביטול למידה",
    intelCritical: "השרשרת הארוכה ביותר",
    intelDecisionsEmpty: "אין עדיין החלטות. הרצות צוות יוצרות אותן.",
    intelDecisionsTitle: "החלטות",
    intelDelete: "מחיקה",
    intelDurationError: "הערכות הזמן היו בדרך כלל שגויות בכ-{percent}% ב-{count} משימות.",
    intelEdit: "תיקון",
    intelExclude: "השמט",
    intelFailureRisk: "סיכוי לכישלון: {percent}%",
    intelForecastTitle: "תחזית",
    intelGood: "טוב",
    intelGradeFailed: "נכשל",
    intelGradeInconclusive: "לא ניתן לבדוק",
    intelGradePartial: "אומת חלקית",
    intelGradeRunning: "רץ",
    intelGrades:
      "אומתו {verified} · חלקית {partial} · נכשלו {failed} · לא ניתנים לבדיקה {inconclusive}",
    intelGradeVerified: "אומת",
    intelInclude: "כלול שוב",
    intelIssues: "בעיות שנמצאו",
    intelKindOfWork: "סוג עבודה: {category}",
    intelLastError: "הבעיה האחרונה: {error}",
    intelLearnable:
      "{labelled} מתוך {finished} עבודות שהסתיימו מלמדות משהו ({feedback} עם ה-👍/👎 שלכם, {excluded} הושמטו).",
    intelLoading: "טוען…",
    intelMemory:
      "זיכרון: {free} MB פנויים מתוך {total} MB ({pressure}). תור כבד של עמית צריך כ-{heavy} MB.",
    intelModeAdaptive: "לומד ומתאים את עצמו",
    intelModeHintAdaptive:
      "הרצות צוות יכולות להעביר משימה לעמית עם ניסיון טוב יותר בבירור, לתת לעמיתים אחרים משימות ניסיון כשהעמית הרגיל מתקשה בסוג העבודה הזה, להחליף עמית שכבר לא קיים, ולעצור משימה שנכשלת באותה דרך פעמיים. כל החלטה מופיעה למטה.",
    intelModeHintObserve:
      "Sahkarmi רושם ולומד מעבודה שהסתיימה ונותן עצות. הוא לא משנה כלום. אפשר להפעיל הרצות צוות מסתגלות בהגדרות › תכונות.",
    intelModeHintOff:
      "שום דבר לא נרשם. הפעילו את „תובנות: ללמוד מעבודה שהסתיימה“ בהגדרות › תכונות.",
    intelModelNotUseful:
      "לא בשימוש: אחרי {updates} דוגמאות הוא עדיין לא חוזה טוב יותר מהממוצע הפשוט. במקום זה משתמשים בניסיון של כל עמית.",
    intelModelNotYet:
      "לומד: {updates} דוגמאות עד עכשיו. הוא נכנס לשימוש רק אחרי 30 דוגמאות, ורק אם הוא טוב יותר משיעור הכישלונות הפשוט.",
    intelModelTitle: "חיזוי כישלונות",
    intelModelUseful: "בשימוש: למד מ-{updates} דוגמאות. הוא חוזה טוב יותר מהממוצע הפשוט.",
    intelModeObserve: "צופה",
    intelModeOff: "כבוי",
    intelNoErrors: "אין שגיאות חוזרות.",
    intelNoIssues: "לא נמצאו בעיות.",
    intelNoOverload: "אף עמית לא עמוס מדי.",
    intelNoteFact: "עובדה",
    intelNotePlaceholder: "למשל: אמה מטפלת בכל ענייני המע״מ",
    intelNotePreference: "העדפה",
    intelNotesEmpty: "אין עדיין הערות.",
    intelNotesHint:
      "הערות קצרות מעבודה שהסתיימה. מילים של עמית עצמו מסומנות כלא אמינות ולעולם לא משמשות להחלטות. אפשר לתקן או למחוק כל הערה.",
    intelNotesTitle: "הערות ולקחים",
    intelPick: "בחירה: {name}",
    intelPlanSummary:
      "{steps} שלבים ב-{layers} שלבי ביצוע, עד {parallel} בו-זמנית. זמן משוער שנותר: {time}. סיכוי שכל השלבים שנותרו יצליחו: {chance}%.",
    intelPredictedVsActual: "סיכון חזוי {predicted}% · לקח {took} (הערכה {estimated})",
    intelQueueRow: "{name}: {queued} ממתינות, כ-{wait} עד שיתפנה",
    intelRecentEmpty: "עדיין לא נרשם כלום. עבודה של עמיתים שהסתיימה תופיע כאן.",
    intelRecentTitle: "עבודה אחרונה והראיות שלה",
    intelRecorded: "עבודה נרשמה",
    intelRecordEmpty: "עדיין לא נרשמה עבודה שהסתיימה בסביבת העבודה הזו.",
    intelRecordTitle: "ניסיון לפי סוג עבודה",
    intelRefresh: "רענון",
    intelRepeatedErrors: "שגיאות חוזרות (14 יום)",
    intelReset: "למחוק את כל הלמידה",
    intelResetConfirm:
      "למחוק כל רשומה, הערה, החלטה ואת חיזוי הכישלונות של סביבת העבודה הזו? צ'אטים וקבצים לא נפגעים. אי אפשר לבטל את זה.",
    intelResourcesHint:
      "נמדד במחשב הזה, לא הערכה. זמן המעבד עשוי לכלול עבודה אחרת שנעשתה באותו רגע.",
    intelResourcesTitle: "כמה זה עולה",
    intelResourcesTotals:
      "{ops} פעולות, {ms} ms בסך הכול, {cpu} ms של זמן מעבד. Sahkarmi משתמש ב-{rss} MB מזיכרון המחשב. נתונים שמורים: {db}.",
    intelRollback: "חזרה לגרסה",
    intelRollbackNone: "אין עדיין גרסאות קודמות.",
    intelRoutingTitle: "מי מקבל איזו משימה בפרויקט צוות",
    intelRunsEmpty: "אין עדיין הרצות צוות.",
    intelRunsHint:
      "בודק את התוכנית של הרצת צוות: סדר, שרשרת השלבים הארוכה ביותר, זמן משוער, סיכונים, ובעיות כמו לולאות או שתי משימות שכותבות לאותו קובץ.",
    intelRunsTitle: "בדיקת תוכנית של הרצת צוות",
    intelRuntimes: "Sahkarmi וכלי ה-AI שלו כרגע",
    intelSave: "שמירה",
    intelSimilar: "עבודה דומה מהעבר",
    intelSourceEstimate: "הערכה",
    intelSourceHistory: "נמדד",
    intelSourceModel: "מודל",
    intelStatusTitle: "מה הוא יודע",
    intelStorage: "{outcomes} רשומות, {experiences} הערות, {size} בדיסק.",
    intelSuggestions: "שינויים מוצעים",
    intelTypicalTime: "זמן טיפוסי: {median} (איטי: {slow})",
    mcpxAdapter: "חיבור ה-API שלו לאינטרנט",
    mcpxAdapterAdd: "הוספת מתאם (כבוי)",
    mcpxAdapterNote:
      "Sahkarmi כותב מתאם MCP קטן שקורא ל-API של הפרויקט הזה במחשב הזה בלבד (127.0.0.1). קודם הפעילו בעצמכם את השרת של הפרויקט; אחר כך לחצו על „בדיקת שרת“.",
    mcpxAddCandidate: "הוספה",
    mcpxAddedOff: "שרת חדש נשאר כבוי עד שהבדיקה עוברת. Sahkarmi מריץ את הבדיקה מיד אחרי ההוספה.",
    mcpxAllCoworkers: "כל העמיתים",
    mcpxApprove: "אישור והתקנה",
    mcpxApproveNote:
      "רק השלבים האלה רצים, בסדר הזה. שום דבר לא מועתק מה-README, ושום דבר מחוץ לתיקייה הזו ולתיקיית הכלים של Sahkarmi לא משתנה.",
    mcpxApproveTitle: "לאשר את ההתקנה הזו?",
    mcpxCandidateTemplate: "עדיין תבנית ({tokens}): מלאו את הערכים האלה.",
    mcpxChooseCoworkers: "אילו עמיתים יקבלו את השרת הזה",
    mcpxChooseWay: "בחרו איך להריץ אותו",
    mcpxConflict: "{names} כבר קיים. להחליף אותו במה שהודבק?",
    mcpxCoworkers: "עמיתים",
    mcpxCwd: "תיקיית התחלה (לא חובה)",
    mcpxDiag_auth: "השרת אומר שהמפתח או הטוקן חסרים או שגויים. ערכו את השרת ובדקו אותו.",
    mcpxDiag_buildTools:
      "הוא צריך כלי בנייה (מהדרי C++ או Rust) ש-Sahkarmi לא מתקין. בחרו חבילה מוכנה או שרת אחר.",
    mcpxDiag_commandNotFound:
      "לא ניתן היה להפעיל את התוכנה: היא לא מותקנת, או ש-Sahkarmi לא מוצא אותה. התקינו אותה ולחצו על „בדיקה חוזרת“.",
    mcpxDiag_exited: "השרת נעצר מיד אחרי שהתחיל. מה שהוא הדפיס מופיע למטה.",
    mcpxDiag_firstRunTimeout: "כנראה שהוא עדיין הוריד קבצים בהפעלה הראשונה. נסו שוב וחכו עוד קצת.",
    mcpxDiag_longPath:
      "נתיב קובץ נהיה ארוך ממה ש-Windows מאפשר (260 תווים). Sahkarmi מתקין עכשיו לתיקייה קצרה יותר: לחצו שוב על „התקנה מחדש“. או הפעילו נתיבים ארוכים ב-Windows.",
    mcpxDiag_moduleMissing:
      "השרת התחיל, אבל חסרים בו חלקים (לא הותקנו, או שהוא הופעל בתיקייה הלא נכונה).",
    mcpxDiag_noReply:
      "התוכנה התחילה אבל אף פעם לא ענתה כמו שרת MCP. ייתכן שהיא לא כזו, או שהיא מחכה למשהו.",
    mcpxDiag_notMcp:
      "התוכנה הזו היא אפליקציית אינטרנט או API, לא שרת MCP: היא פתחה כתובת אינטרנט במקום לענות. השתמשו בה כמיומנות.",
    mcpxDiag_pathNotFound: "תיקייה או קובץ בהגדרות לא קיימים. ערכו את השרת.",
    mcpxDiag_portInUse:
      "השרת מנסה לפתוח פורט רשת שכבר תפוס, לרוב כי עותק אחר רץ. הפעילו את „משותף“ כדי שרק עותק אחד ירוץ.",
    mcpxDiag_pythonVersion: "הוא צריך גרסת Python אחרת (3.11 הכי בטוחה).",
    mcpxDiag_stdoutNoise:
      "השרת מדפיס טקסט רגיל במקום שבו אמורות להיות הודעות MCP. חפשו אפשרות --quiet או stdio, או פנו למפתח שלו.",
    mcpxDiag_storeStub: "Windows פתח את Microsoft Store במקום Python: אין Python אמיתי מותקן.",
    mcpxDiag_unknown: "משהו השתבש. מה שהשרת הדפיס מופיע למטה.",
    mcpxDownload: "הורדה",
    mcpxEvidence: "איך Sahkarmi יודע",
    mcpxFix_edit: "עריכת שרת",
    mcpxFix_installNode: "התקינו לי Node.js",
    mcpxFix_installPython: "התקינו לי Python 3.11",
    mcpxFix_installUv: "התקינו לי uv",
    mcpxFix_recheck: "בדיקה חוזרת",
    mcpxFix_reinstall: "התקנה מחדש",
    mcpxFix_retryLong: "נסו שוב (המתנה ארוכה יותר)",
    mcpxFix_shared: "עותק אחד לכולם",
    mcpxFix_skillRoute: "שימוש בדרך אחרת",
    mcpxFolder: "תיקייה",
    mcpxGetIt: "דף הורדה",
    mcpxGetPexels: "קבלו מפתח Pexels חינמי",
    mcpxHeavy:
      "הוא גדול (ספריות וידאו, דיבור או AI). הריצו עותק אחד בכל פעם: הוא עלול להאט מחשב עם 8 GB זיכרון.",
    mcpxHeavyServer:
      "השרת הזה טוען ספריות גדולות. הפעילו את „משותף“ כדי שלא יופעל פעם אחת לכל צ'אט.",
    mcpxInstallDone: "הותקן. בדקו את תוצאת הבדיקה ברשימה למטה, ואז הפעילו אותו.",
    mcpxInstallFailed: "ההתקנה נעצרה: {reason}",
    mcpxInstallForMe: "התקינו בשבילי",
    mcpxInstalling: "מתקין… זה יכול לקחת כמה דקות.",
    mcpxInstallLog: "הצגת פרטים",
    mcpxKeep: "השאר את שלי",
    mcpxKindBuild: "זה שרת MCP, אבל קודם צריך להתקין אותו מקוד המקור.",
    mcpxKindHttp: "זה שרת MCP מתארח (כתובת אינטרנט).",
    mcpxKindNotMcp: "זה לא שרת MCP.",
    mcpxKindStdio: "זה שרת MCP: עמיתים יכולים להשתמש בכלים שלו.",
    mcpxKindUnknown: "Sahkarmi לא הצליח לזהות מה זה.",
    mcpxLastChecked: "נבדק {time}",
    mcpxNeeds: "המחשב הזה צריך: {tools}",
    mcpxNeedsTest: "שרת חדש: לחצו על „בדיקת שרת“. אפשר להפעיל אותו אחרי שהבדיקה עוברת.",
    mcpxNotMcpApi: "הוא מריץ שרת אינטרנט קטן משלו (API) במחשב שלכם.",
    mcpxNotMcpCli: "זו תוכנה שמפעילים עם פקודות מוקלדות (כלי שורת פקודה).",
    mcpxNotMcpWebapp: "זו אפליקציה שנפתחת בדפדפן האינטרנט שלכם.",
    mcpxNotMcpWhy:
      "עמיתים לא יכולים לחבר אותה ככלי MCP, והוספה שלה כשרת MCP רק תיכשל. Sahkarmi יכול להתקין אותה בשבילכם ולכתוב מיומנות שמסבירה לעמיתים איך להריץ אותה. אתם מאשרים כל הרצה.",
    mcpxOptional: "לא חובה",
    mcpxPinned: "גרסה שנבדקה: {commit}.",
    mcpxProblemMissingCommand:
      "Windows לא מוצא את „{command}“ במחשב הזה, ולכן עמיתים לא יקבלו את הכלים של השרת. התקינו אותו, או ערכו את השרת והשתמשו בנתיב המלא, ואז לחצו על „בדיקה חוזרת“.",
    mcpxProblemMissingEnv: "השרת הזה צריך את {name}. ערכו את השרת והוסיפו אותו.",
    mcpxProblemMissingFile: "הקובץ „{path}“ לא קיים. בדקו את התיקייה, או הורידו קודם את השרת.",
    mcpxProblemMissingFolder:
      "התיקייה „{path}“ לא קיימת. ערכו את השרת והשתמשו בתיקייה שבה השרת באמת נמצא.",
    mcpxProblemPlaceholder:
      "זו תבנית: החליפו את „{token}“ בערך האמיתי (למשל התיקייה שבה השרת נמצא), ואז הפעילו אותו.",
    mcpxProblemPlaceholderKey:
      "זו תבנית: ב-{key} עדיין כתוב „{token}“. ערכו את השרת והכניסו את הערך האמיתי.",
    mcpxProblemStoreStub:
      "„{command}“ הוא רק קיצור הדרך של Microsoft Store, לא Python אמיתי. התקינו Python 3.11 ולחצו על „בדיקה חוזרת“.",
    mcpxRecheck: "בדיקה חוזרת",
    mcpxRecheckHint:
      "התקנתם משהו עכשיו? לחצו על „בדיקה חוזרת“: Sahkarmi יחפש אותו שוב, בלי צורך בהפעלה מחדש.",
    mcpxReplace: "החלפה",
    mcpxRequired: "חובה",
    mcpxShared: "משותף: הפעלה אחת לכל העמיתים (חוסך זיכרון; נעצר כשלא בשימוש)",
    mcpxShowDetails: "מה השרת הדפיס",
    mcpxSize: "בערך {min} עד {max}",
    mcpxSizeUnknown: "הגודל לא ידוע",
    mcpxSkillDone: "בוצע. המיומנות „{name}“ נמצאת בהגדרות › מיומנויות.",
    mcpxSkillIntro:
      "הפרויקט הזה הוא תוכנה רגילה, לא שרת MCP. Sahkarmi יכול להתקין אותו בתיקייה משלו ולכתוב מיומנות קצרה, כדי שהעמיתים שלכם יריצו אותו בשבילכם (אתם מאשרים כל הרצה).",
    mcpxSkillKeys:
      "לפני הסרטון הראשון הוא צריך מפתח Pexels חינמי (צילומי מלאי) ו-AI שיכתוב את התסריט (מפתח משלכם או חינמי). הקול חינמי.",
    mcpxSkillOutput:
      "סרטונים מוכנים נשמרים בתיקייה MoneyPrinterTurbo. לחצו על „הצגה בתיקייה“ כדי לפתוח אותה.",
    mcpxSkillTitle: "שימוש ב-„{name}“ כמיומנות",
    mcpxSomeCoworkers: "{count} עמיתים",
    mcpxSource: "מקור",
    mcpxStep_build: "בנייה",
    mcpxStep_clone: "הורדת הקוד בגרסה שנבדקה",
    mcpxStep_dockerPull: "הורדת תמונת Docker",
    mcpxStep_downloadNode: "הורדת Node.js (נייד) לתיקיית הכלים של Sahkarmi",
    mcpxStep_downloadUv: "הורדת uv (מנהל חבילות Python) לתיקיית הכלים של Sahkarmi",
    mcpxStep_npm: "התקנת חבילת Node.js בתיקייה משלה",
    mcpxStep_pip: "התקנת החבילה (גרסה שנבדקה)",
    mcpxStep_pythonInstall: "קבלת עותק פרטי של Python (לא משנה את המערכת שלכם)",
    mcpxStep_save: "שמירת השרת (כבוי)",
    mcpxStep_skill: "הוספת מיומנות Sahkarmi שמסבירה לעמיתים איך להשתמש בו",
    mcpxStep_test: "בדיקה: התחברות והצגת הכלים שלו",
    mcpxStep_venv: "יצירת סביבת Python נפרדת בשבילו",
    mcpxStep_verify: "בדיקה שהתוכנה מתחילה",
    mcpxTest: "בדיקת שרת",
    mcpxTestFailed: "הבדיקה נכשלה: {reason}",
    mcpxTesting: "בודק… ההפעלה הראשונה יכולה לקחת עד דקה בזמן שהוא מוריד.",
    mcpxTestOk: "עובד: {count} כלים ({names}).",
    mcpxTestOkNone: "הוא מתחיל, אבל לא מציע כלים.",
    mcpxTools: "כלים",
    mcpxUnknownHint:
      "לא נמצאו הגדרות MCP, קובץ חבילה או קוד MCP. אם ב-README שלו מופיע JSON של MCP, הדביקו אותו בתיבה למעלה.",
    mcpxUseAsSkill: "שימוש כמיומנות",
    checkBrowser: "צפו בדפדפן",
    checkBrowserHint:
      "לחצו על „דפדפן“ בראש הצ'אט כדי לצפות בעמית. לחצו על „השתלטות“ כדי להשתמש בו בעצמכם.",
    checkProvider: "חיבור AI",
    checkProviderAction: "התחברות",
    checkProviderHint: "העמיתים שלכם צריכים AI כדי לחשוב ולענות.",
    checkTask: "התחילו את המשימה הראשונה",
    checkTaskAction: "התחלת משימה",
    checkTaskHint: "כתבו מה אתם צריכים בתיבת הצ'אט ולחצו על „שליחה“.",
    checkTools: "הוספת מיומנויות או כלים",
    checkToolsAction: "פתיחת מיומנויות",
    checkToolsHint:
      "מיומנויות הן שלבים שעמית מבצע. שרתי MCP מחברים כלים שהעמית יכול להשתמש בהם, כמו GitHub.",
    checkWorkflow: "שימוש חוזר בשגרה",
    checkWorkflowAction: "פתיחת שגרות",
    checkWorkflowHint: "שגרה מריצה שוב את אותם שלבים. ייבאו שגרה שמורה כדי להשתמש בה שוב.",
    crewPickerLabel: "רובוט תלת-ממדי",
    crewPickRobot: "שימוש ברובוט {name}",
    helpAAddNow:
      "כן. כתבו אותה ולחצו על „הוספה למשימה עכשיו“. העמית מקבל את ההוראה החדשה וממשיך באותה משימה; הוא לא מתחיל מההתחלה. לחצו על „שליחה“ אם הוא צריך לחכות עד שהמשימה הנוכחית תסתיים.",
    helpAApprovals:
      "לפני כל דבר ששולח, מפרסם, משלם, מוחק או משנה את המחשב שלכם, עמית שואל אתכם. „אפשר פעם אחת“ מתיר רק את הפעולה הזו; „אל תאפשר“ עוצר אותה. אפשר לענות כאן או ב-Telegram.",
    helpAContact:
      "כתבו לנו ל-sahkarmi.site@gmail.com מה ניסיתם וצרפו צילום מסך. אפשר גם ללחוץ על „סיור קצר“ להדרכה קצרה.",
    helpADescribe:
      "כן. בשגרות לחצו על „תארו אותה“ ואמרו מה צריך לקרות, מתי ומי צריך לעשות את זה. המנכ״ל שלכם מנסח את השלבים; אתם בודקים ולוחצים על „שמירה“. שום דבר לא רץ לפני זה.",
    helpAFirstTask:
      "בחרו עמית בצד, כתבו במילים פשוטות מה אתם צריכים בתיבה למטה ולחצו Enter. תשובות, שלבים וקבצים מופיעים בצ'אט. השתמשו באטב כדי להוסיף קובץ ובמיקרופון כדי לדבר.",
    helpAFree:
      "כן. התחילו עם המודל החינמי, בלי צורך בהתחברות. לתשובות חזקות יותר, התחברו עם חשבון Claude, ChatGPT או Gemini משלכם בהגדרות › AI ומודלים; שם חלות המגבלות של התוכנית שלכם.",
    helpAInterrupted:
      "המשימה נעצרה לפני שהסתיימה, למשל כי האפליקציה נסגרה. לחצו שוב על „שליחה“ באותה הודעה כדי לשלוח אותה שוב.",
    helpAllDone: "ניסיתם את התכונות העיקריות. העזרה נשארת כאן כשתצטרכו אותה.",
    helpAModels:
      "השאירו את המודל החינמי בזמן שאתם מנסים. כשתרצו תשובות טובות יותר, פתחו את הגדרות › AI ומודלים והתחברו. כל עמית יכול להשתמש ב-AI אחר מהתפריט שמעל הצ'אט שלו.",
    helpAPhone:
      "כן, בשתי דרכים חינמיות, שתיהן בהגדרות › טלפון. אותה רשת Wi-Fi או Tailscale: אשרו בקשות, שוחחו והריצו שגרות מדף פרטי בטלפון; מגדירים פעם אחת עם האפליקציה החינמית Tailscale וקוד QR. Telegram: הקישו „אישור“ או „דחייה“, או שלחו /pending. בכל מקרה, Sahkarmi חייב לרוץ במחשב שלכם (מספיק במגש המערכת).",
    helpAPickModel:
      "מתחת לתיבת ההודעה בחרו את ה-AI לצ'אט הזה ואת רמת המאמץ. נמוך מהיר למשימות קטנות. גבוה או מקסימום חושבים יותר זמן ועושים עבודה טובה יותר במשימות גדולות, אבל לוקחים יותר זמן ומנצלים יותר מהמכסה שלכם. הבחירה נשמרת לצ'אט הזה.",
    helpAPrivacy:
      "במחשב שלכם. הצ'אטים, הקבצים, הזיכרון והידע שלכם נשארים כאן. הודעה נשלחת רק ל-AI שבחרתם לאותו עמית.",
    helpAReadyMade:
      "כן. בשגרות לחצו על „מוכנים“ ל-10 משימות עסקיות נפוצות, כמו בדיקת מס שבועית, תזכורות תשלום ודוח מכירות של יום שני. לחצו על „השתמשו בזה“, שנו מה שתרצו ושמרו.",
    helpARerun:
      "לא. פתחו את השגרה, מצאו את השלב בהרצה האחרונה ולחצו על „הרצה מחדש מכאן“. השלב הזה והשלבים שאחריו רצים שוב; תוצאות ואישורים קודמים נשמרים לשימוש.",
    helpARoutine:
      "שגרה היא עבודה שרצה לבד: רשימת שלבים, שכל אחד מהם נעשה על ידי עמית אחד, והתוצאה עוברת לבא בתור. הריצו אותה עם „הפעל עכשיו“ או לפי לוח זמנים, למשל בכל יום שני ב-9 בבוקר.",
    helpASteps:
      "עמית מבצע משימה: עמית עושה את העבודה. בדיקת כן / לא: עמית עונה על שאלה, ו„לא“ עוצר את השגרה או מדלג קדימה. שאל אותי קודם: מחכה לאישור שלכם. שליחת התוצאה: שומרת את התוצאה בקובץ או שולחת ל-Telegram שלכם.",
    helpASwitchAccount:
      "פתחו את הגדרות › AI ומודלים, לחצו על „ניתוק“ ליד ChatGPT או Claude, ואז לחצו על „התחברות“ והתחברו עם החשבון השני. העמיתים, הצ'אטים והקבצים שלכם נשארים כמו שהם. שימו לב: ההתחברות של ChatGPT משותפת עם אפליקציית Codex במחשב הזה.",
    helpATeamProject:
      "פתחו את „פרויקט צוות“, כתבו את המטרה בשורה או שתיים (למשל: פוסט מבצע לחג, מחירון והודעת WhatsApp ללקוחות) ולחצו על „התחלת הפרויקט“. ראש צוות מתכנן את השלבים, מוסיף עמית לכל סוג עבודה, והם עובדים במקביל. אתם רואים כל שלב, יכולים להשהות או לעצור, ומקבלים דוח אחד בסוף.",
    helpAVoice:
      "כן. לחצו על המיקרופון ובחרו את השפה תחת „אני אדבר ב“. בפעם הראשונה Sahkarmi מבקש להוריד את השפה פעם אחת (אחר כך היא עובדת בלי אינטרנט). דברו, בדקו את המילים ושלחו.",
    helpClose: "סגירת העזרה",
    helpDone: "בוצע",
    helpGettingStarted: "צעדים ראשונים",
    helpGroupConnect: "טלפון, דפדפן וכלים",
    helpGroupFix: "כשמשהו משתבש",
    helpGroupRoutines: "שגרות (עבודה אוטומטית)",
    helpGroupSafety: "אישורים ופרטיות",
    helpGroupStart: "מתחילים",
    helpGroupTeam: "הצוות שלכם",
    helpHideChecklist: "הסתרה",
    helpNoResults:
      "אין תשובה שמתאימה ל-„{query}“. נסו מילה פשוטה יותר, או כתבו לנו ל-sahkarmi.site@gmail.com.",
    helpOptional: "לא חובה",
    helpQAddNow: "אפשר להוסיף הוראה בזמן שעמית עובד?",
    helpQApprovals: "למה עמית שואל אותי לפני שהוא פועל?",
    helpQAssign: "איך בוחרים מי יכול להשתמש באפליקציה או בכלי?",
    helpQBrowser: "איך עמיתים משתמשים באתרים?",
    helpQCeo: "איך המנכ״ל מחלק את העבודה?",
    helpQContact: "אני עדיין צריך עזרה.",
    helpQCrew: "איך נותנים לעמית פנים בתלת-ממד?",
    helpQDeleteWorkspace: "איך מוחקים סביבת עבודה?",
    helpQDescribe: "Sahkarmi יכול לבנות לי שגרה?",
    helpQErrors: "משהו נכשל. מה עושים?",
    helpQFirstTask: "איך נותנים לעמית משימה?",
    helpQFree: "Sahkarmi באמת חינמי?",
    helpQInterrupted: "בהודעה שלי כתוב „נקטע“. מה עכשיו?",
    helpQMcp: "איך מוסיפים שרת כלים (MCP)?",
    helpQModels: "איזה AI כדאי לבחור?",
    helpQPickModel: "איך בוחרים את ה-AI וכמה לעומק הוא חושב?",
    helpQPrivacy: "איפה נשמרים הצ'אטים והקבצים שלי?",
    helpQPublishing: "איך פרסום ברשתות החברתיות נשאר בטוח?",
    helpQReadyMade: "יש שגרות מוכנות?",
    helpQRerun: "שלב אחד נכשל. צריך להתחיל מחדש?",
    helpQRoutine: "מה זו שגרה?",
    helpQSlow: "המחשב שלי מרגיש איטי. אפשר להגביל את Sahkarmi?",
    helpQSteps: "מה עושים סוגי השלבים?",
    helpQSwitchAccount: "איך משתמשים בחשבון ChatGPT או Claude אחר?",
    helpQTeamProject: "איך גורמים לצוות שלם לעשות משימה גדולה?",
    helpQTelegram: "אפשר להשתמש ב-Sahkarmi מהטלפון?",
    helpQVoice: "אפשר לדבר בבנגלית או בהינדית?",
    helpReset: "איפוס ההדרכה",
    helpResetCancel: "ביטול",
    helpResetConfirm: "להציג שוב את כרטיס הפתיחה ורשימת המשימות?",
    helpResetDone: "בוצע. כרטיס הפתיחה יופיע בצ'אט ריק.",
    helpResetYes: "כן, לאפס",
    helpSearch: "חיפוש בעזרה",
    helpShowAll: "הצג הכול ({count})",
    helpShowChecklist: "הצגה",
    helpShowFewer: "הצג פחות",
    helpShowMeAround: "סיור קצר",
    helpTeamTitle: "הצוות שלכם",
    helpThisScreen: "על המסך הזה",
    helpTipAssign:
      "מי יכול להשתמש במה: הגדרות › הקצאות מציג כל API, אפליקציה, מיומנות ושרת MCP, למי יש אותם, והאם הם מוכנים לשימוש או מה חסר. לחצו על „הקצאה“ כדי לתת אותם לכולם, לסביבת עבודה או לעמיתים נבחרים.",
    helpTipBrowser:
      "דפדפן: לכל עמית יש דפדפן וכניסות משלו, אז התחברו פעם אחת בתוך כל עמית שצריך אתר. דפים שלא היו בשימוש זמן מה נרדמים כדי שהאפליקציה תישאר קלה; הם מתעוררים כשפותחים אותם, ועדיין מחוברים.",
    helpTipCeo:
      "מנכ״ל: פתחו את תפריט סביבת העבודה בפינה העליונה, בחרו „צוות ומנכ״ל“ ובחרו עמית. תנו לו משימה; הוא מחלק את העבודה, אוסף את התוצאות ומדווח לכם. הוא מחליט על אישורים רק מהסוגים שסימנתם, למשך 24 שעות.",
    helpTipCrew:
      "רובוטים בתלת-ממד: פתחו את ההגדרות של עמית, לחצו על התמונה שלו ובחרו רובוט. הוא זז בזמן שהעמית עובד. בצ'אט ריק, לחצו על רובוט כדי לתת אותו לעמית הזה.",
    helpTipDeleteWorkspace:
      "מחיקת סביבת עבודה: ב„צוות ומנכ״ל“ בחרו אם להעביר את העמיתים שלה או למחוק גם אותם, ואז אשרו. קבצים שהם שמרו נשארים במחשב שלכם.",
    helpTipErrors:
      "כשמשהו נכשל, ההודעה אומרת במילים פשוטות מה קרה ומה לעשות הלאה, למשל לחבר מחדש אפליקציה או לנסות שוב מאוחר יותר.",
    helpTipMcp:
      "שרתי כלים: הוסיפו אחד בהגדרות › שרתי MCP ולחצו על „בדיקת שרת“; הוא מופעל רק אחרי שהבדיקה עוברת. אם שרת מתקלקל במהלך משימה, Sahkarmi משאיר אותו בצד לזמן מה, אומר לכם איזה, ושולח שוב את ההודעה שלכם.",
    helpTipMemory:
      "מגבלת זיכרון: הגדרות › תכונות › מגבלת זיכרון. בחרו כמה RAM מותר ל-Sahkarmi לנצל. הוא מזהיר מוקדם, מראה מתי המגבלה תושג בקצב הנוכחי, וגורם לעבודת רקע חדשה לחכות כדי שהמחשב יישאר מהיר. עבודה שכבר רצה אף פעם לא נעצרת.",
    helpTipPublishing:
      "פרסום: בפעם הראשונה שעמית מפרסם ב-Facebook, Instagram או LinkedIn, אתם מאשרים את החשבון שהוא מחובר אליו. אחרי זה הוא עוצר אם מחובר חשבון אחר או אם אי אפשר לאמת את החשבון. אפשר להסיר חשבון מקושר ב„צוות ומנכ״ל“.",
    helpTipsHint: "טיפ קצר בפעם הראשונה שמגיעים לתכונה. כל טיפ מופיע פעם אחת.",
    helpTipsLabel: "טיפים ליד תכונות",
    helpTipTelegram:
      "Telegram: אחרי הצימוד בהגדרות › טלפון, הקישו „אישור“ או „דחייה“ על בקשה, או שלחו /pending כדי לראות מה ממתין. Sahkarmi חייב להיות פתוח במחשב שלכם. שליחת /ceo לבוט מעבירה את הצ'אט שלכם למנכ״ל.",
    helpTopicsTitle: "שאלות ותשובות",
    screenActivity: "פעולות שכללי ההרשאות שלכם חסמו, שאלו עליהן או אפשרו. סודות מוסרים.",
    screenApprovals:
      "עמיתים שואלים כאן לפני תשלום, שליחה, פרסום או הגשה. אתם מחליטים, כאן או ב-Telegram, וכל החלטה מראה מי קיבל אותה.",
    screenBusiness: "יעדים שהצבתם, כמו 40 הזמנות החודש, וכמה אתם קרובים אליהם.",
    screenCoworker: "כתבו משימה בתיבה למטה. תשובות, שלבים וקבצים מופיעים בצ'אט הזה.",
    screenFiles: "תיקייה אחת שכל עמית יכול לקרוא ולכתוב בה. שימו כאן קבצים כדי לשתף אותם.",
    screenKnowledge:
      "קובצי PDF, Word, Excel, PowerPoint וטקסט שלכם, נקראים במחשב הזה. עמיתים מחפשים בהם ומציינים את העמוד. לא חובה: הורידו מודל קטן אחד לחיפוש לפי משמעות.",
    screenMarketplace: "עמיתים ומיומנויות מוכנים. הוסיפו אחד והתפקיד שלו כבר מוגדר.",
    screenMemory:
      "עובדות שהעמיתים שלכם צריכים לזכור תמיד, כמו מחירים או איך אתם אוהבים שהעבודה נעשית.",
    screenOrchestrator: "תנו מטרה גדולה אחת לצוות של עמיתים. הם מחלקים ביניהם את העבודה.",
    screenRoutines: "שגרה מריצה שלבים אצל עמיתים לפי הסדר. ייבאו שגרה שמורה כדי להשתמש בה שוב.",
    screenSchedules: "משימות שנקבעו לרוץ מאוחר יותר או לחזור, כמו דוח יומי. הפעילו או כבו אותן.",
    screenSettings:
      "חברו AI, הוסיפו מיומנויות וכלים, תנו אותם לעמיתים בהקצאות, הגדירו את מגבלת הזיכרון בתכונות, ושנו שפה והרשאות.",
    screenTasks: "עבודה אחרונה מכל העמיתים. אפשר גם לבקש משהו חדש מכל עמית.",
    screenUsage: "כמה מהמכסה של כל AI העמיתים שלכם כבר ניצלו.",
    tipApproval:
      "העמית שלכם שואל לפני שהוא פועל. „אפשר פעם אחת“ מתיר לו לעשות רק את הדבר הזה; „אל תאפשר“ עוצר אותו. שום דבר לא קורה עד שתבחרו.",
    tipChatFollowUp:
      "לא בדיוק מה שרציתם? פשוט ענו במילים שלכם, כמו „תקצר“ או „תכתוב בשפה אחרת“. העמית ממשיך לעבוד על אותה משימה.",
    tipGotIt: "הבנתי",
    tipKnowledge:
      "הוסיפו כאן את המחירון, המדיניות או ההערות שלכם. עמיתים עונים מתוכם ומראים מאיזה קובץ הגיעה התשובה.",
    tipMarketplace:
      "בחרו עמית שמתאים לעבודה שלכם ולחצו על „הוספה“. הוא מצטרף לצוות מוכן לעבודה, ואפשר לשנות אותו בכל עת.",
    tipModels:
      "לא בטוחים מה לבחור? המודל החינמי עובד בלי התחברות. אפשר להתחבר אחר כך עם Claude, ChatGPT או Gemini משלכם לתשובות חזקות יותר.",
    tipRoutineEditor:
      "כל שלב עובר לעמית אחד ומעביר את התוצאה שלו לבא בתור. שימו „שאל אותי קודם“ לפני כל דבר ששולח, מפרסם או משלם. שום דבר לא רץ עד שלוחצים על „שמירה“.",
    tipRoutineRun:
      "כל הרצה מופיעה כאן. אם שלב אחד השתבש, לחצו על „הרצה מחדש מכאן“ באותו שלב; השלבים שלפניו לא מבוצעים שוב.",
    tipRoutinesStart:
      "חדשים בשגרות? לחצו על „מוכנים“ כדי להתחיל משגרה מוכנה, או על „תארו אותה“ ואמרו במילים שלכם מה אתם רוצים.",
    tipSchedules:
      "גרמו למשימה לחזור מעצמה: בחרו עמית, כתבו את המשימה ובחרו מתי. Sahkarmi חייב להיות פתוח באותה שעה.",
    tipTurnOff: "כיבוי טיפים",
    tourApprovalsBody: "לפני תשלום, שליחה או פרסום, עמית מבקש כאן את האישור שלכם.",
    tourApprovalsTitle: "בדקו מה מחכה לכם",
    tourBack: "חזרה",
    tourBrowserBody:
      "פתחו את הדפדפן של העמית הזה כדי לראות את האתרים שהוא משתמש בהם, להתחבר בשבילו או להשתלט.",
    tourBrowserTitle: "צפו בעמית עובד",
    tourComposerBody: "כתבו מה אתם צריכים ולחצו על „שליחה“. העמית מתחיל לעבוד על זה.",
    tourComposerTitle: "התחילו משימה כאן",
    tourFinish: "סיום",
    tourNext: "הבא",
    tourSkip: "דלג",
    tourStep: "שלב {current} מתוך {total}",
    usageAskNo: "לא תודה",
    usageAskTitle: "לעזור לנו לספור את משתמשי Sahkarmi?",
    usageAskYes: "כן, תספרו אותי",
    usageCountHelp:
      "פעם ביום Sahkarmi שולח מספר אקראי שנוצר לעותק הזה, את גרסת האפליקציה, איך היא הותקנה ואת אזור הזמן שלכם. אף פעם לא את השם, הצ'אטים, הקבצים או החשבונות שלכם. אפשר לכבות את זה בכל עת.",
    usageCountLabel: "ספרו אותי כמשתמש יומי",
    usageCountSaveFailed: "לא ניתן היה לשמור את הבחירה. נסו שוב בעוד רגע.",
    welcomeBody:
      "עמיתי ה-AI שלכם יכולים לעזור לכם לעבוד עם מידע, להשתמש בכלים ולבצע משימות אוטומטית.",
    welcomeConnect: "חיבור AI",
    welcomeExplore: "גלו את התכונות",
    welcomeNeedsProvider: "חברו AI כדי להתחיל לעבוד עם עמית ה-AI שלכם.",
    welcomeNotNow: "לא עכשיו",
    welcomeStart: "התחלת משימה",
    welcomeTitle: "ברוכים הבאים ל-Sahkarmi",
  },
  it: {
    engineAutoTurnsHint:
      "Sahkarmi decide ogni volta che un collega parte: quanti ne entrano nella memoria libera del computer, lasciando 1,5 GB liberi per il sistema e le tue app. Almeno uno lavora sempre.",
    engineAutoTurnsLabel: "Automatico: segui la memoria libera",
    engineCheckHint:
      "Viene eseguito nella cartella condivisa dopo ogni attività, solo se le tue regole sui permessi lo consentono. Lascia vuoto per saltarlo.",
    engineCheckLabel: "Comando di controllo (progetti software, facoltativo)",
    engineCheckPlaceholder: "Per esempio: npm test",
    engineDismiss: "Chiudi",
    engineInterruptedBody:
      "Sahkarmi si è chiuso (o l'IA si è fermata) mentre {name} ci stava lavorando.",
    engineInterruptedTitle: "Questa attività si è interrotta prima di finire",
    engineMaxTurnsHint:
      "Gli altri aspettano il loro turno e partono appena uno finisce. Abbassalo su un computer lento o con 8 GB di memoria.",
    engineMaxTurnsLabel: "Colleghi al lavoro contemporaneamente",
    enginePlannedByCeo: "Pianificato da {name}",
    enginePlannedByTemplate: "Piano standard",
    engineReplanned: "Piano rimandato al CEO {count} volte per correggerlo",
    engineReviewTitle: "Secondo parere",
    engineRunAgain: "Esegui di nuovo",
    engineSaved: "Salvato",
    engineSettingsTitle: "Quanto di questo computer possono usare i colleghi",
    engineUnverifiedHint:
      "Sahkarmi non ha potuto controllare da solo questo risultato: la risposta non indica file da guardare.",
    engineVerdictFailed: "Controllo fallito",
    engineVerdictPassed: "Controllato",
    engineVerdictUnverified: "Non verificato",
    engineWatchdogHint:
      "Un collega che non scrive e non fa nulla per tutto questo tempo viene fermato, a meno che non aspetti la tua approvazione.",
    engineWatchdogLabel: "Ferma un collega che non fa progressi per (minuti)",
    maxStepsHint:
      "Claude si ferma dopo questo numero di passi, così non può ripetersi all'infinito; chiedigli di continuare. Alzalo per le attività lunghe.",
    maxStepsLabel: "Passi massimi prima che Claude si fermi",
    memoryAutomatic: "Automatico",
    memoryAutomaticHint:
      "Nessun limite per l'app: Sahkarmi controlla solo la memoria libera del computer.",
    memoryCustomLabel: "Limite personalizzato (GB)",
    memoryForecast:
      "Con la crescita attuale (+{rate} MB al minuto) il limite si raggiunge in circa {minutes} minuti.",
    memoryIntro:
      "Quanta RAM possono usare insieme Sahkarmi e i programmi dei colleghi che avvia. Il lavoro già in corso non viene mai fermato per la memoria; il nuovo lavoro in background aspetta e i programmi inattivi si chiudono per fare spazio.",
    memoryLevelOk: "Entro il limite",
    memoryLevelOver: "Al limite: il lavoro in background aspetta",
    memoryLevelWarn: "Vicino al limite: risparmio memoria",
    memoryLimitTitle: "Limite di memoria",
    memoryMeasuring: "Misurazione…",
    memoryPcLow: "Questo computer ha poca memoria libera",
    memoryProcesses: "{count} programmi",
    memoryRecommended: "Consigliato per questo computer: {limit}",
    memoryUseSuggestion: "Usa il consiglio",
    memoryUsing: "Sahkarmi usa {used} di {limit}",
    memoryUsingNoLimit: "Sahkarmi usa {used} · questo computer ha {free} liberi su {total}",
    memoryWarnHint:
      "Da qui i programmi inattivi dei colleghi si chiudono e il lavoro in background aspetta.",
    memoryWarnLabel: "Avvisa e risparmia memoria da (% del limite)",
    memoryWhere: "Dove va la memoria",
    meterCpu: "Processore {percent}%",
    meterPages: "{count} pagine del browser attive",
    performanceByCoworker: "Per collega",
    performanceByModel: "Per modello",
    performanceDone: "Fatte",
    performanceEmpty: "Ancora nessuna risposta completata registrata.",
    performanceFailed: "Fallite",
    performanceHide: "Nascondi prestazioni",
    performanceIntro:
      "Come sono andate le risposte dei colleghi su questo computer: tempo impiegato, passi usati e risultato. Salvato solo su questo computer; non viene inviato nulla.",
    performanceMedian: "Tempo tipico",
    performanceRecent: "Risposte recenti",
    performanceRefresh: "Aggiorna",
    performanceShow: "Mostra prestazioni",
    performanceTitle: "Prestazioni",
    performanceTools: "Passi per risposta",
    performanceTurns: "Risposte",
    teamCancel: "Annulla",
    teamCopied: "Copiato",
    teamCopyReport: "Copia resoconto",
    teamEffortHint:
      "Più impegno significa più riflessione e lavoro migliore, ma richiede più tempo e consuma più del tuo limite.",
    teamEffortLabel: "Impegno",
    teamLead: "Capo: {name}",
    teamLogTitle: "Cosa è successo",
    teamMembersTitle: "Chi ci sta lavorando",
    teamModelHint:
      "Il capo del team e i nuovi colleghi del team usano questa IA. I colleghi che hai già tengono la loro. Per obiettivi grandi scegli un'IA a pagamento: quelle gratuite si fermano quando finisce il limite giornaliero.",
    teamModelLabel: "Modello IA del team",
    teamNeedsYou: "Il team aspetta il tuo OK prima di andare avanti:",
    teamOpenToDecide: "Apri e decidi",
    teamPause: "Pausa",
    teamPlanning: "{name} sta leggendo il tuo obiettivo e pianificando i passi…",
    teamReportTitle: "Resoconto finale",
    teamResult: "Cosa hanno consegnato",
    teamResume: "Riprendi",
    teamRunsTitle: "I tuoi progetti",
    teamStartFailed: "Il progetto non è potuto partire: {reason}",
    teamStarting: "Avvio…",
    teamStatusBlocked: "Bloccato",
    teamStatusCompleted: "Fatto",
    teamStatusFailed: "Fallito",
    teamStatusIdle: "Pronto",
    teamStatusPaused: "In pausa",
    teamStatusPending: "In attesa",
    teamStatusPlanning: "Pianificazione",
    teamStatusRepairing: "Correzione",
    teamStatusRunning: "Al lavoro",
    teamStatusWaiting: "In attesa",
    teamStepsTitle: "Passi",
    teamWaiting:
      "In attesa del tuo OK su «{title}». Decidi nella schermata Approvazioni o su Telegram; dopo il progetto va avanti da solo.",
    intelAccuracy: "Previsioni confrontate con quanto è successo: {scored} finora.",
    intelAddNote: "Aggiungi una nota",
    intelAdvice: "consiglio",
    intelAnalyse: "Controlla piano",
    intelApplied: "applicato",
    intelAskButton: "Classifica colleghi",
    intelAskHint:
      "Descrivi un'attività. Sahkarmi classifica i colleghi di quest'area di lavoro in base ai risultati in quel tipo di lavoro. Solo un consiglio: non viene inviato nulla.",
    intelAskPlaceholder: "Per esempio: prepara il resoconto mensile delle vendite",
    intelAskTitle: "Chi dovrebbe farlo?",
    intelBad: "Non buono",
    intelBottlenecks: "Dove il lavoro si blocca (30 giorni)",
    intelCancel: "Annulla",
    intelColCoworker: "Collega",
    intelColFailed: "Fallite",
    intelColKind: "Tipo di lavoro",
    intelColScore: "Punteggio",
    intelColSuccess: "Successo",
    intelColTasks: "Attività",
    intelColTime: "Tempo tipico",
    intelColVerified: "Verificate",
    intelColWait: "Attesa",
    intelConfidence: "Affidabilità: {level}",
    intelControlsHint:
      "Disattivando Intelligenza in Impostazioni › Funzioni si ferma subito. Puoi anche riportare la previsione dei fallimenti a una versione precedente o dimenticare tutto ciò che è stato imparato in quest'area di lavoro.",
    intelControlsTitle: "Annulla l'apprendimento",
    intelCritical: "catena più lunga",
    intelDecisionsEmpty: "Ancora nessuna decisione. Le creano i lavori di team.",
    intelDecisionsTitle: "Decisioni",
    intelDelete: "Elimina",
    intelDurationError:
      "Le stime di tempo erano di solito sbagliate di circa il {percent}% su {count} attività.",
    intelEdit: "Correggi",
    intelExclude: "Escludi",
    intelFailureRisk: "Probabilità di fallire: {percent}%",
    intelForecastTitle: "Previsione",
    intelGood: "Buono",
    intelGradeFailed: "Fallito",
    intelGradeInconclusive: "Non verificabile",
    intelGradePartial: "Verificato in parte",
    intelGradeRunning: "In corso",
    intelGrades:
      "Verificati {verified} · in parte {partial} · falliti {failed} · non verificabili {inconclusive}",
    intelGradeVerified: "Verificato",
    intelInclude: "Conta di nuovo",
    intelIssues: "Problemi trovati",
    intelKindOfWork: "Tipo di lavoro: {category}",
    intelLastError: "Ultimo problema: {error}",
    intelLearnable:
      "{labelled} lavori finiti su {finished} insegnano qualcosa ({feedback} con il tuo 👍/👎, {excluded} esclusi).",
    intelLoading: "Caricamento…",
    intelMemory:
      "Memoria: {free} MB liberi su {total} MB ({pressure}). Un turno pesante di un collega richiede circa {heavy} MB.",
    intelModeAdaptive: "Impara e si adatta",
    intelModeHintAdaptive:
      "I lavori di team possono passare un'attività a un collega con risultati chiaramente migliori, dare attività di prova ad altri colleghi quando quello abituale va male in quel tipo di lavoro, sostituire un collega che non c'è più e fermare un'attività che fallisce due volte nello stesso modo. Ogni decisione è elencata qui sotto.",
    intelModeHintObserve:
      "Sahkarmi registra il lavoro finito, impara da esso e dà consigli. Non cambia nulla. I lavori di team adattivi si attivano in Impostazioni › Funzioni.",
    intelModeHintOff:
      "Non viene registrato nulla. Attiva «Intelligenza: impara dal lavoro finito» in Impostazioni › Funzioni.",
    intelModelNotUseful:
      "Non in uso: dopo {updates} esempi non prevede ancora meglio della semplice media. Si usano invece i risultati di ogni collega.",
    intelModelNotYet:
      "In apprendimento: {updates} esempi finora. Si usa solo dopo 30 esempi e solo se batte il semplice tasso di fallimento.",
    intelModelTitle: "Previsione dei fallimenti",
    intelModelUseful:
      "In uso: ha imparato da {updates} esempi. Prevede meglio della semplice media.",
    intelModeObserve: "Osserva",
    intelModeOff: "Disattivata",
    intelNoErrors: "Nessun errore ripetuto.",
    intelNoIssues: "Nessun problema trovato.",
    intelNoOverload: "Nessun collega è sovraccarico.",
    intelNoteFact: "Fatto",
    intelNotePlaceholder: "es. Emma segue tutta la parte IVA",
    intelNotePreference: "Preferenza",
    intelNotesEmpty: "Ancora nessuna nota.",
    intelNotesHint:
      "Brevi note dal lavoro finito. Le parole di un collega sono segnate come non affidabili e non vengono mai usate per decidere. Correggi o elimina qualsiasi nota.",
    intelNotesTitle: "Note e lezioni",
    intelPick: "Scelta: {name}",
    intelPlanSummary:
      "{steps} passi in {layers} fasi, fino a {parallel} insieme. Tempo previsto rimanente: {time}. Probabilità che tutti i passi rimanenti riescano: {chance}%.",
    intelPredictedVsActual:
      "Rischio previsto {predicted}% · ci ha messo {took} (stimato {estimated})",
    intelQueueRow: "{name}: {queued} in attesa, circa {wait} per smaltirli",
    intelRecentEmpty: "Ancora nulla di registrato. Qui compare il lavoro finito dei colleghi.",
    intelRecentTitle: "Lavoro recente e prove",
    intelRecorded: "Lavoro registrato",
    intelRecordEmpty: "Ancora nessun lavoro finito registrato in quest'area di lavoro.",
    intelRecordTitle: "Risultati per tipo di lavoro",
    intelRefresh: "Aggiorna",
    intelRepeatedErrors: "Errori ripetuti (14 giorni)",
    intelReset: "Dimentica tutto l'apprendimento",
    intelResetConfirm:
      "Eliminare ogni registrazione, nota, decisione e la previsione dei fallimenti di quest'area di lavoro? Chat e file restano intatti. Non si può annullare.",
    intelResourcesHint:
      "Misurato su questo computer, non stimato. Il tempo del processore può includere altro lavoro svolto nello stesso momento.",
    intelResourcesTitle: "Quanto costa",
    intelResourcesTotals:
      "{ops} azioni, {ms} ms in totale, {cpu} ms di processore. Sahkarmi usa {rss} MB di memoria del computer. Dati salvati: {db}.",
    intelRollback: "Torna alla versione",
    intelRollbackNone: "Ancora nessuna versione precedente.",
    intelRoutingTitle: "Chi riceve quale attività in un progetto di team",
    intelRunsEmpty: "Ancora nessun lavoro di team.",
    intelRunsHint:
      "Controlla il piano di un lavoro di team: ordine, la catena di passi più lunga, tempo previsto, rischi e problemi come cicli o due attività che scrivono lo stesso file.",
    intelRunsTitle: "Controllo del piano del team",
    intelRuntimes: "Sahkarmi e i suoi strumenti IA ora",
    intelSave: "Salva",
    intelSimilar: "Lavori simili precedenti",
    intelSourceEstimate: "stima",
    intelSourceHistory: "misurato",
    intelSourceModel: "modello",
    intelStatusTitle: "Cosa sa",
    intelStorage: "{outcomes} registrazioni, {experiences} note, {size} su disco.",
    intelSuggestions: "Modifiche consigliate",
    intelTypicalTime: "Tempo tipico: {median} (lento: {slow})",
    mcpxAdapter: "Collega la sua API web",
    mcpxAdapterAdd: "Aggiungi adattatore (spento)",
    mcpxAdapterNote:
      "Sahkarmi scrive un piccolo adattatore MCP che chiama l'API web di questo progetto solo su questo computer (127.0.0.1). Prima avvia tu il server del progetto; poi premi «Prova server».",
    mcpxAddCandidate: "Aggiungilo",
    mcpxAddedOff:
      "Un nuovo server resta spento finché la prova non riesce. Sahkarmi la esegue subito dopo averlo aggiunto.",
    mcpxAllCoworkers: "Tutti i colleghi",
    mcpxApprove: "Approva e installa",
    mcpxApproveNote:
      "Vengono eseguiti solo questi passi, in quest'ordine. Nulla viene copiato dal README e nulla cambia fuori da questa cartella e dalla cartella strumenti di Sahkarmi.",
    mcpxApproveTitle: "Approvi questa installazione?",
    mcpxCandidateTemplate: "È ancora un modello ({tokens}): compila questi campi.",
    mcpxChooseCoworkers: "Quali colleghi ricevono questo server",
    mcpxChooseWay: "Scegli come eseguirlo",
    mcpxConflict: "{names} esiste già. Sostituirlo con quello incollato?",
    mcpxCoworkers: "Colleghi",
    mcpxCwd: "Cartella di partenza (facoltativa)",
    mcpxDiag_auth:
      "Il server dice che la chiave o il token manca o è sbagliato. Modifica il server e controllalo.",
    mcpxDiag_buildTools:
      "Servono strumenti di compilazione (compilatori C++ o Rust) che Sahkarmi non installa. Scegli un pacchetto già pronto o un altro server.",
    mcpxDiag_commandNotFound:
      "Il programma non è partito: non è installato o Sahkarmi non lo trova. Installalo, poi premi «Ricontrolla».",
    mcpxDiag_exited: "Il server si è fermato subito dopo l'avvio. Qui sotto trovi cosa ha scritto.",
    mcpxDiag_firstRunTimeout:
      "Probabilmente stava ancora scaricando al primo avvio. Riprova e aspetta un po' di più.",
    mcpxDiag_longPath:
      "Un percorso di file è più lungo di quanto Windows consenta (260 caratteri). Ora Sahkarmi installa in una cartella più corta: premi «Installa di nuovo». Oppure attiva i percorsi lunghi di Windows.",
    mcpxDiag_moduleMissing:
      "Il server è partito ma mancano delle sue parti (non installate o avviato nella cartella sbagliata).",
    mcpxDiag_noReply:
      "Il programma è partito ma non ha mai risposto come un server MCP. Forse non lo è, o sta aspettando qualcosa.",
    mcpxDiag_notMcp:
      "Questo programma è un'app web o un'API, non un server MCP: ha aperto un indirizzo web invece di rispondere. Usalo invece come abilità.",
    mcpxDiag_pathNotFound:
      "Una cartella o un file nelle impostazioni non esiste. Modifica il server.",
    mcpxDiag_portInUse:
      "Il server prova ad aprire una porta di rete già occupata, spesso perché ne gira un'altra copia. Attiva «Condiviso» così ne gira una sola copia.",
    mcpxDiag_pythonVersion: "Serve un'altra versione di Python (la 3.11 è la più sicura).",
    mcpxDiag_stdoutNoise:
      "Il server scrive testo normale dove dovrebbero andare i messaggi MCP. Cerca un'opzione --quiet o stdio, o avvisa il suo autore.",
    mcpxDiag_storeStub:
      "Windows ha aperto il Microsoft Store invece di Python: non c'è un vero Python installato.",
    mcpxDiag_unknown: "Qualcosa è andato storto. Qui sotto trovi cosa ha scritto il server.",
    mcpxDownload: "Scarica",
    mcpxEvidence: "Come lo sa Sahkarmi",
    mcpxFix_edit: "Modifica server",
    mcpxFix_installNode: "Installa Node.js per me",
    mcpxFix_installPython: "Installa Python 3.11 per me",
    mcpxFix_installUv: "Installa uv per me",
    mcpxFix_recheck: "Ricontrolla",
    mcpxFix_reinstall: "Installa di nuovo",
    mcpxFix_retryLong: "Riprova (aspetta di più)",
    mcpxFix_shared: "Una copia per tutti",
    mcpxFix_skillRoute: "Usalo in un altro modo",
    mcpxFolder: "Cartella",
    mcpxGetIt: "Pagina di download",
    mcpxGetPexels: "Ottieni una chiave Pexels gratuita",
    mcpxHeavy:
      "Questo è pesante (video, voce o librerie IA). Eseguine una copia alla volta: può rallentare un computer con 8 GB di memoria.",
    mcpxHeavyServer:
      "Questo server carica librerie pesanti. Attiva «Condiviso» così non parte una volta per ogni chat.",
    mcpxInstallDone:
      "Installato. Controlla il risultato della prova nell'elenco qui sotto, poi attivalo.",
    mcpxInstallFailed: "L'installazione si è fermata: {reason}",
    mcpxInstallForMe: "Installa per me",
    mcpxInstalling: "Installazione… può richiedere qualche minuto.",
    mcpxInstallLog: "Mostra dettagli",
    mcpxKeep: "Tieni il mio",
    mcpxKindBuild: "È un server MCP, ma va prima installato dal codice sorgente.",
    mcpxKindHttp: "È un server MCP ospitato online (un indirizzo web).",
    mcpxKindNotMcp: "Questo non è un server MCP.",
    mcpxKindStdio: "È un server MCP: i colleghi possono usarne gli strumenti.",
    mcpxKindUnknown: "Sahkarmi non è riuscito a capire cos'è.",
    mcpxLastChecked: "Controllato {time}",
    mcpxNeeds: "Questo computer ha bisogno di: {tools}",
    mcpxNeedsTest: "Nuovo server: premi «Prova server». Potrai attivarlo quando la prova riesce.",
    mcpxNotMcpApi: "Avvia un suo piccolo server web (un'API) sul tuo computer.",
    mcpxNotMcpCli: "È un programma che usi scrivendo comandi (uno strumento a riga di comando).",
    mcpxNotMcpWebapp: "È un'app che si apre nel tuo browser.",
    mcpxNotMcpWhy:
      "I colleghi non possono collegarlo come strumenti MCP e aggiungerlo come server MCP fallirebbe e basta. Sahkarmi può installarlo per te e scrivere un'abilità che spiega ai colleghi come usarlo. Approvi tu ogni esecuzione.",
    mcpxOptional: "facoltativo",
    mcpxPinned: "Versione controllata: {commit}.",
    mcpxProblemMissingCommand:
      "Windows non trova «{command}» su questo computer, quindi i colleghi non avranno gli strumenti di questo server. Installalo, oppure modifica il server e usa il percorso completo, poi premi «Ricontrolla».",
    mcpxProblemMissingEnv: "Questo server ha bisogno di {name}. Modifica il server e aggiungilo.",
    mcpxProblemMissingFile:
      "Il file «{path}» non esiste. Controlla la cartella o scarica prima il server.",
    mcpxProblemMissingFolder:
      "La cartella «{path}» non esiste. Modifica il server e usa la cartella dove si trova davvero.",
    mcpxProblemPlaceholder:
      "Questo è un modello: sostituisci «{token}» con il valore reale (per esempio la cartella del server), poi attivalo.",
    mcpxProblemPlaceholderKey:
      "Questo è un modello: {key} dice ancora «{token}». Modifica il server e inserisci il valore reale.",
    mcpxProblemStoreStub:
      "«{command}» è solo il collegamento al Microsoft Store, non un vero Python. Installa Python 3.11, poi premi «Ricontrolla».",
    mcpxRecheck: "Ricontrolla",
    mcpxRecheckHint:
      "Hai appena installato qualcosa? Premi «Ricontrolla»: Sahkarmi lo cerca di nuovo, senza riavviare.",
    mcpxReplace: "Sostituisci",
    mcpxRequired: "obbligatorio",
    mcpxShared:
      "Condiviso: una sola copia per tutti i colleghi (risparmia memoria; si ferma quando è inattivo)",
    mcpxShowDetails: "Cosa ha scritto il server",
    mcpxSize: "Circa da {min} a {max}",
    mcpxSizeUnknown: "Dimensione sconosciuta",
    mcpxSkillDone: "Fatto. L'abilità «{name}» è in Impostazioni › Abilità.",
    mcpxSkillIntro:
      "Questo progetto è un programma normale, non un server MCP. Sahkarmi può installarlo in una sua cartella e scrivere una breve abilità, così i tuoi colleghi lo usano per te (approvi tu ogni esecuzione).",
    mcpxSkillKeys:
      "Prima del primo video servono una chiave Pexels gratuita (filmati di repertorio) e un'IA che scriva il testo (la tua chiave o una gratuita). La voce è gratis.",
    mcpxSkillOutput:
      "I video finiti vengono salvati nella cartella MoneyPrinterTurbo. Premi «Mostra nella cartella» per aprirla.",
    mcpxSkillTitle: "Usa «{name}» come abilità",
    mcpxSomeCoworkers: "{count} colleghi",
    mcpxSource: "Da",
    mcpxStep_build: "Compilalo",
    mcpxStep_clone: "Scarica il codice alla versione controllata",
    mcpxStep_dockerPull: "Scarica l'immagine Docker",
    mcpxStep_downloadNode: "Scarica Node.js (portatile) nella cartella strumenti di Sahkarmi",
    mcpxStep_downloadUv:
      "Scarica uv (gestore di pacchetti Python) nella cartella strumenti di Sahkarmi",
    mcpxStep_npm: "Installa il pacchetto Node.js in una sua cartella",
    mcpxStep_pip: "Installa il pacchetto (versione controllata)",
    mcpxStep_pythonInstall: "Prendi una copia privata di Python (non cambia il tuo sistema)",
    mcpxStep_save: "Salva il server (spento)",
    mcpxStep_skill: "Aggiungi un'abilità Sahkarmi che spiega ai colleghi come usarlo",
    mcpxStep_test: "Provalo: collegati ed elenca i suoi strumenti",
    mcpxStep_venv: "Crea un ambiente Python separato",
    mcpxStep_verify: "Controlla che il programma parta",
    mcpxTest: "Prova server",
    mcpxTestFailed: "Prova fallita: {reason}",
    mcpxTesting: "Prova in corso… il primo avvio può richiedere fino a un minuto mentre scarica.",
    mcpxTestOk: "Funziona: {count} strumenti ({names}).",
    mcpxTestOkNone: "Parte, ma non offre strumenti.",
    mcpxTools: "Strumenti",
    mcpxUnknownHint:
      "Non sono stati trovati impostazioni MCP, file di pacchetto o codice MCP. Se il suo README mostra un JSON MCP, incollalo nella casella qui sopra.",
    mcpxUseAsSkill: "Usa come abilità",
    checkBrowser: "Guarda il browser",
    checkBrowserHint:
      "Fai clic su Browser in alto in una chat per guardare il tuo collega. Fai clic su «Prendi il controllo» per usarlo tu.",
    checkProvider: "Collega un'IA",
    checkProviderAction: "Collega",
    checkProviderHint: "I tuoi colleghi hanno bisogno di un'IA per pensare e rispondere.",
    checkTask: "Avvia la tua prima attività",
    checkTaskAction: "Avvia un'attività",
    checkTaskHint: "Scrivi cosa ti serve nella casella della chat e premi Invia.",
    checkTools: "Aggiungi abilità o strumenti",
    checkToolsAction: "Apri Abilità",
    checkToolsHint:
      "Le abilità sono passi che un collega segue. I server MCP collegano strumenti che il tuo collega può usare, come GitHub.",
    checkWorkflow: "Riusa una routine",
    checkWorkflowAction: "Apri Routine",
    checkWorkflowHint:
      "Una routine ripete gli stessi passi. Importa una routine salvata per riusarla.",
    crewPickerLabel: "Robot 3D",
    crewPickRobot: "Usa il robot {name}",
    helpAAddNow:
      "Sì. Scrivila e premi «Aggiungi ora a questa attività». Il collega prende la nuova istruzione e continua la stessa attività, senza ricominciare. Premi invece Invia se deve aspettare che l'attività in corso finisca.",
    helpAApprovals:
      "Prima di inviare, pubblicare, pagare, eliminare o cambiare qualcosa sul tuo computer, un collega te lo chiede. «Consenti una volta» permette solo quell'azione; «Non consentire» la blocca. Puoi rispondere qui o su Telegram.",
    helpAContact:
      "Scrivici a sahkarmi.site@gmail.com dicendo cosa hai provato, con uno screenshot. Puoi anche premere «Fammi fare un giro» per una breve visita guidata.",
    helpADescribe:
      "Sì. In Routine premi «Descrivila» e di' cosa deve succedere, quando e chi deve farlo. Il tuo CEO prepara i passi; tu li controlli e premi Salva. Prima non parte nulla.",
    helpAFirstTask:
      "Scegli un collega a sinistra, scrivi cosa ti serve con parole semplici nella casella in basso e premi Invio. Risposte, passi e file compaiono nella chat. Usa la graffetta per aggiungere un file e il microfono per parlare.",
    helpAFree:
      "Sì. Inizia con il modello gratuito, senza accesso. Per risposte migliori accedi con il tuo account Claude, ChatGPT o Gemini in Impostazioni › IA e modelli; lì valgono i limiti del tuo piano.",
    helpAInterrupted:
      "L'attività si è fermata prima di finire, per esempio perché l'app si è chiusa. Premi di nuovo Invia su quel messaggio per rimandarlo.",
    helpAllDone: "Hai provato le funzioni principali. L'aiuto resta qui quando ti serve.",
    helpAModels:
      "Tieni il modello gratuito mentre provi. Quando vuoi risposte migliori, apri Impostazioni › IA e modelli e accedi. Ogni collega può usare un'IA diversa dal menu sopra la sua chat.",
    helpAPhone:
      "Sì, in due modi gratuiti, entrambi in Impostazioni › Telefono. Stessa Wi-Fi o Tailscale: approva richieste, chatta ed esegui routine da una pagina privata sul telefono; si configura una volta con l'app gratuita Tailscale e un codice QR. Telegram: tocca Approva o Rifiuta, oppure invia /pending. In entrambi i casi Sahkarmi deve essere in esecuzione sul computer (basta l'icona nell'area di notifica).",
    helpAPickModel:
      "Sotto la casella del messaggio scegli l'IA per questa chat e il suo impegno. Basso è veloce per le piccole attività. Alto o Massimo pensa più a lungo e lavora meglio sulle attività grandi, ma richiede più tempo e consuma più del tuo limite. La scelta resta per questa chat.",
    helpAPrivacy:
      "Sul tuo computer. Chat, file, memoria e conoscenze restano qui. Un messaggio va solo all'IA che hai scelto per quel collega.",
    helpAReadyMade:
      "Sì. In Routine premi «Pronti» per 10 attività aziendali comuni, come un controllo settimanale delle tasse, i promemoria di pagamento e un resoconto vendite del lunedì. Premi «Usa questo», cambia quello che vuoi e salva.",
    helpARerun:
      "No. Apri la routine, trova il passo nell'ultima esecuzione e premi «Riesegui da qui». Quel passo e i successivi ripartono; risultati e approvazioni precedenti vengono riusati.",
    helpARoutine:
      "Una routine è un lavoro che va da solo: un elenco di passi, ognuno fatto da un collega, con il risultato passato al successivo. Avviala con «Esegui ora» o a orari fissi, per esempio ogni lunedì alle 9.",
    helpASteps:
      "Il collega svolge un compito: un collega fa il lavoro. Controllo sì / no: un collega risponde a una domanda e No ferma la routine o salta avanti. Chiedimi prima: aspetta la tua approvazione. Invia il risultato: mette il risultato in un file o sul tuo Telegram.",
    helpASwitchAccount:
      "Apri Impostazioni › IA e modelli, premi Scollega accanto a ChatGPT o Claude, poi premi Collega e accedi con l'altro account. Colleghi, chat e file restano come sono. Nota: l'accesso a ChatGPT è condiviso con l'app Codex su questo computer.",
    helpATeamProject:
      "Apri «Progetto di team», scrivi l'obiettivo in una o due righe (per esempio: crea un post per un'offerta per le feste, un listino prezzi e un messaggio WhatsApp per i clienti) e premi «Avvia il progetto». Un capo team pianifica i passi, aggiunge un collega per ogni tipo di lavoro e lavorano fianco a fianco. Vedi ogni passo, puoi mettere in pausa o fermare, e alla fine ricevi un unico resoconto.",
    helpAVoice:
      "Sì. Premi il microfono e scegli la lingua sotto «Parlerò in». La prima volta Sahkarmi chiede di scaricare quella lingua (poi funziona senza internet). Parla, controlla le parole, poi invia.",
    helpClose: "Chiudi l'aiuto",
    helpDone: "Fatto",
    helpGettingStarted: "Per iniziare",
    helpGroupConnect: "Telefono, browser e strumenti",
    helpGroupFix: "Quando qualcosa va storto",
    helpGroupRoutines: "Routine (lavoro automatico)",
    helpGroupSafety: "Approvazioni e privacy",
    helpGroupStart: "Primi passi",
    helpGroupTeam: "Il tuo team",
    helpHideChecklist: "Nascondi",
    helpNoResults:
      "Nessuna risposta per «{query}». Prova una parola più semplice o scrivici a sahkarmi.site@gmail.com.",
    helpOptional: "Facoltativo",
    helpQAddNow: "Posso aggiungere un'istruzione mentre un collega lavora?",
    helpQApprovals: "Perché un collega mi chiede prima di agire?",
    helpQAssign: "Come scelgo chi può usare un'app o uno strumento?",
    helpQBrowser: "Come usano i siti web i colleghi?",
    helpQCeo: "Come distribuisce il lavoro il CEO?",
    helpQContact: "Ho ancora bisogno di aiuto.",
    helpQCrew: "Come do a un collega una faccia 3D?",
    helpQDeleteWorkspace: "Come elimino un'area di lavoro?",
    helpQDescribe: "Sahkarmi può creare una routine per me?",
    helpQErrors: "Qualcosa non è andato. Cosa faccio?",
    helpQFirstTask: "Come do un'attività a un collega?",
    helpQFree: "Sahkarmi è davvero gratis?",
    helpQInterrupted: "Il mio messaggio dice Interrotto. E adesso?",
    helpQMcp: "Come aggiungo un server di strumenti (MCP)?",
    helpQModels: "Quale IA dovrei scegliere?",
    helpQPickModel: "Come scelgo l'IA e quanto deve pensare?",
    helpQPrivacy: "Dove vengono conservati chat e file?",
    helpQPublishing: "Come si pubblica sui social in sicurezza?",
    helpQReadyMade: "Ci sono routine già pronte?",
    helpQRerun: "Un passo è fallito. Devo ricominciare?",
    helpQRoutine: "Che cos'è una routine?",
    helpQSlow: "Il mio computer è lento. Posso limitare Sahkarmi?",
    helpQSteps: "Cosa fanno i tipi di passo?",
    helpQSwitchAccount: "Come uso un altro account ChatGPT o Claude?",
    helpQTeamProject: "Come faccio fare un lavoro grande a tutto il team?",
    helpQTelegram: "Posso usare Sahkarmi dal telefono?",
    helpQVoice: "Posso parlare in bengalese o hindi?",
    helpReset: "Ripristina la guida",
    helpResetCancel: "Annulla",
    helpResetConfirm: "Mostrare di nuovo la scheda di benvenuto e l'elenco di controllo?",
    helpResetDone: "Fatto. La scheda di benvenuto comparirà in una chat vuota.",
    helpResetYes: "Sì, ripristina",
    helpSearch: "Cerca nell'aiuto",
    helpShowAll: "Mostra tutto ({count})",
    helpShowChecklist: "Mostra",
    helpShowFewer: "Mostra meno",
    helpShowMeAround: "Fammi fare un giro",
    helpTeamTitle: "Il tuo team",
    helpThisScreen: "Su questa schermata",
    helpTipAssign:
      "Chi può usare cosa: Impostazioni › Assegnazioni elenca ogni API, app, abilità e server MCP, chi li ha e se sono pronti all'uso o cosa manca. Premi Assegna per darli a tutti, a un'area di lavoro o a colleghi scelti.",
    helpTipBrowser:
      "Browser: ogni collega ha il suo browser e i suoi accessi, quindi accedi una volta dentro ogni collega che ha bisogno di un sito. Le pagine non usate da un po' vanno in pausa per tenere l'app leggera; si risvegliano quando le apri, ancora con l'accesso fatto.",
    helpTipCeo:
      "CEO: apri il menu dell'area di lavoro in alto a sinistra, scegli «Team e CEO» e scegli un collega. Dagli un'attività: distribuisce il lavoro, raccoglie i risultati e ti fa rapporto. Decide le approvazioni solo per i tipi che spunti, per 24 ore.",
    helpTipCrew:
      "Robot 3D: apri le Impostazioni di un collega, premi la sua immagine e scegli un robot. Si muove mentre il collega lavora. In una chat vuota premi un robot per darlo a quel collega.",
    helpTipDeleteWorkspace:
      "Eliminare un'area di lavoro: in «Team e CEO» scegli se spostare i suoi colleghi o eliminarli, poi conferma. I file che hanno salvato restano sul tuo computer.",
    helpTipErrors:
      "Quando qualcosa fallisce, il messaggio spiega con parole semplici cosa è successo e cosa fare, per esempio ricollegare un'app o riprovare più tardi.",
    helpTipMcp:
      "Server di strumenti: aggiungine uno in Impostazioni › Server MCP e premi «Prova server»; si attiva solo se la prova riesce. Se un server si guasta durante un'attività, Sahkarmi lo esclude per un po', ti dice quale e rimanda il tuo messaggio.",
    helpTipMemory:
      "Limite di memoria: Impostazioni › Funzioni › Limite di memoria. Scegli quanta RAM può usare Sahkarmi. Avvisa in anticipo, mostra quando si raggiungerà il limite al ritmo attuale e fa aspettare il nuovo lavoro in background così il computer resta veloce. Il lavoro già in corso non viene mai fermato.",
    helpTipPublishing:
      "Pubblicazione: la prima volta che un collega pubblica su Facebook, Instagram o LinkedIn, approvi l'account con cui ha fatto l'accesso. Dopo si ferma se l'account è diverso o non si può confermare. Puoi rimuovere un account collegato in «Team e CEO».",
    helpTipsHint:
      "Un breve suggerimento la prima volta che arrivi a una funzione. Ognuno compare una sola volta.",
    helpTipsLabel: "Suggerimenti vicino alle funzioni",
    helpTipTelegram:
      "Telegram: dopo il collegamento in Impostazioni › Telefono, tocca Approva o Rifiuta su una richiesta, oppure invia /pending per vedere cosa aspetta. Sahkarmi deve essere aperto sul computer. Scrivendo /ceo al bot mandi la chat al CEO.",
    helpTopicsTitle: "Domande e risposte",
    screenActivity:
      "Azioni che le tue regole sui permessi hanno bloccato, chiesto o consentito. I dati segreti vengono rimossi.",
    screenApprovals:
      "Qui i colleghi chiedono prima di pagare, inviare, pubblicare o confermare. Decidi tu, qui o su Telegram, e ogni decisione mostra chi l'ha presa.",
    screenBusiness: "Obiettivi che fissi, come 40 ordini questo mese, e quanto ci sei vicino.",
    screenCoworker:
      "Scrivi un'attività nella casella qui sotto. Risposte, passi e file compaiono in questa chat.",
    screenFiles:
      "Una cartella che ogni collega può leggere e scrivere. Metti qui i file per condividerli.",
    screenKnowledge:
      "I tuoi PDF, file Word, Excel, PowerPoint e di testo, letti su questo computer. I colleghi li consultano e citano la pagina. Facoltativo: scarica un piccolo modello per cercare per significato.",
    screenMarketplace:
      "Colleghi e abilità già pronti. Aggiungine uno e il suo ruolo è già impostato.",
    screenMemory:
      "Fatti che i tuoi colleghi devono sempre ricordare, come i prezzi o come ti piace che si lavori.",
    screenOrchestrator:
      "Dai un unico grande obiettivo a un team di colleghi. Si dividono il lavoro.",
    screenRoutines:
      "Una routine esegue in ordine passi tra più colleghi. Importa una routine salvata per riusarla.",
    screenSchedules:
      "Attività da eseguire più tardi o da ripetere, come un resoconto giornaliero. Attivale o disattivale.",
    screenSettings:
      "Collega un'IA, aggiungi abilità e strumenti, assegnali ai colleghi in Assegnazioni, imposta il limite di memoria in Funzioni e cambia lingua e permessi.",
    screenTasks:
      "Il lavoro recente di tutti i colleghi. Puoi anche chiedere qualcosa di nuovo a qualsiasi collega.",
    screenUsage: "Quanto del limite di ogni IA hanno usato i tuoi colleghi.",
    tipApproval:
      "Il tuo collega chiede prima di agire. «Consenti una volta» gli fa fare solo questa cosa; «Non consentire» lo ferma. Non succede nulla finché non scegli.",
    tipChatFollowUp:
      "Non è proprio giusto? Rispondi con parole tue, come «fallo più corto» o «scrivilo in un'altra lingua». Il tuo collega continua sulla stessa attività.",
    tipGotIt: "Ho capito",
    tipKnowledge:
      "Aggiungi qui il listino prezzi, le regole o i tuoi appunti. I colleghi rispondono partendo da questi e mostrano da quale file viene la risposta.",
    tipMarketplace:
      "Scegli un collega adatto al tuo lavoro e premi Aggiungi. Entra nel team pronto all'uso e puoi cambiarlo quando vuoi.",
    tipModels:
      "Non sai cosa scegliere? Il modello gratuito funziona senza accesso. Più avanti accedi con il tuo Claude, ChatGPT o Gemini per risposte migliori.",
    tipRoutineEditor:
      "Ogni passo va a un collega e passa il risultato al successivo. Metti «Chiedimi prima» prima di tutto ciò che invia, pubblica o paga. Non parte nulla finché non premi Salva.",
    tipRoutineRun:
      "Qui è elencata ogni esecuzione. Se un passo è andato storto, premi «Riesegui da qui» su quel passo; i passi precedenti non vengono rifatti.",
    tipRoutinesStart:
      "Nuovo alle routine? Premi «Pronti» per partire da una già fatta, oppure «Descrivila» e di' cosa vuoi con parole tue.",
    tipSchedules:
      "Fai ripetere un'attività da sola: scegli un collega, scrivi l'attività e scegli quando. Sahkarmi deve essere aperto a quell'ora.",
    tipTurnOff: "Disattiva i suggerimenti",
    tourApprovalsBody: "Prima di pagare, inviare o pubblicare, un collega ti chiede l'OK qui.",
    tourApprovalsTitle: "Controlla cosa aspetta te",
    tourBack: "Indietro",
    tourBrowserBody:
      "Apri il browser di questo collega per vedere i siti che usa, accedere al posto suo o prendere il controllo.",
    tourBrowserTitle: "Guarda il tuo collega al lavoro",
    tourComposerBody: "Scrivi cosa ti serve e premi Invia. Il tuo collega inizia a lavorarci.",
    tourComposerTitle: "Avvia qui un'attività",
    tourFinish: "Fine",
    tourNext: "Avanti",
    tourSkip: "Salta",
    tourStep: "Passo {current} di {total}",
    usageAskNo: "No, grazie",
    usageAskTitle: "Ci aiuti a contare gli utenti di Sahkarmi?",
    usageAskYes: "Sì, contami",
    usageCountHelp:
      "Una volta al giorno Sahkarmi invia un numero casuale creato per questa copia, la versione dell'app, come è stata installata e il tuo fuso orario. Mai il tuo nome, chat, file o account. Puoi disattivarlo quando vuoi.",
    usageCountLabel: "Contami come utente giornaliero",
    usageCountSaveFailed: "Impossibile salvare questa scelta. Riprova tra un momento.",
    welcomeBody:
      "I tuoi colleghi IA possono aiutarti a lavorare con le informazioni, usare strumenti e automatizzare attività.",
    welcomeConnect: "Collega un'IA",
    welcomeExplore: "Scopri le funzioni",
    welcomeNeedsProvider: "Collega un'IA per iniziare a usare il tuo collega IA.",
    welcomeNotNow: "Non ora",
    welcomeStart: "Avvia un'attività",
    welcomeTitle: "Benvenuto in Sahkarmi",
  },
  ja: {
    engineAutoTurnsHint:
      "同僚が作業を始めるたびに Sahkarmi が決めます。このパソコンの空きメモリに収まる数だけ動かし、システムとほかのアプリ用に 1.5 GB を残します。少なくとも 1 人は必ず動きます。",
    engineAutoTurnsLabel: "自動：空きメモリに合わせる",
    engineCheckHint:
      "各タスクの後に共有フォルダーで実行します。権限ルールで許可された場合だけです。不要なら空欄のままにしてください。",
    engineCheckLabel: "確認コマンド（ソフトウェア開発向け、任意）",
    engineCheckPlaceholder: "例：npm test",
    engineDismiss: "閉じる",
    engineInterruptedBody:
      "{name} が作業中に Sahkarmi が閉じた（または AI が止まった）ため中断しました。",
    engineInterruptedTitle: "このタスクは終わる前に中断されました",
    engineMaxTurnsHint:
      "ほかの同僚は順番を待ち、1 人終わるとすぐに始めます。遅いパソコンやメモリ 8 GB のパソコンでは少なめにしてください。",
    engineMaxTurnsLabel: "同時に作業する同僚の数",
    enginePlannedByCeo: "{name} が計画",
    enginePlannedByTemplate: "標準の計画",
    engineReplanned: "計画を CEO に {count} 回差し戻して修正しました",
    engineReviewTitle: "セカンドオピニオン",
    engineRunAgain: "もう一度実行",
    engineSaved: "保存しました",
    engineSettingsTitle: "同僚がこのパソコンをどこまで使えるか",
    engineUnverifiedHint:
      "返答に確認すべきファイル名がないため、Sahkarmi はこの結果を自分で確認できませんでした。",
    engineVerdictFailed: "確認に失敗",
    engineVerdictPassed: "確認済み",
    engineVerdictUnverified: "未確認",
    engineWatchdogHint:
      "この時間、何も書かず何もしない同僚は止めます。あなたの承認を待っている場合は除きます。",
    engineWatchdogLabel: "進みがない同僚を止めるまでの時間（分）",
    maxStepsHint:
      "同じことを延々と繰り返さないよう、Claude はこの手順数で一時停止します。続けるよう頼んでください。長いタスクでは増やしてください。",
    maxStepsLabel: "Claude が一時停止するまでの最大手順数",
    memoryAutomatic: "自動",
    memoryAutomaticHint: "アプリの上限なし：Sahkarmi はこのパソコンの空きメモリだけを見ます。",
    memoryCustomLabel: "上限を指定（GB）",
    memoryForecast:
      "今のペース（1 分あたり +{rate} MB）だと、あと約 {minutes} 分で上限に達します。",
    memoryIntro:
      "Sahkarmi と、Sahkarmi が起動する同僚のプログラムが合わせて使える RAM の量です。実行中の作業がメモリのせいで止まることはありません。新しいバックグラウンド作業は待機し、使っていないプログラムは閉じて空きを作ります。",
    memoryLevelOk: "上限内",
    memoryLevelOver: "上限に到達：バックグラウンド作業は待機中",
    memoryLevelWarn: "上限に近い：メモリを節約中",
    memoryLimitTitle: "メモリの上限",
    memoryMeasuring: "計測中…",
    memoryPcLow: "このパソコンの空きメモリが少なくなっています",
    memoryProcesses: "{count} 個のプログラム",
    memoryRecommended: "このパソコンへのおすすめ：{limit}",
    memoryUseSuggestion: "おすすめを使う",
    memoryUsing: "Sahkarmi の使用量：{used} / {limit}",
    memoryUsingNoLimit: "Sahkarmi の使用量：{used} · このパソコンの空き：{free} / {total}",
    memoryWarnHint:
      "ここから、使っていない同僚のプログラムを閉じ、バックグラウンド作業を待たせます。",
    memoryWarnLabel: "警告してメモリを節約し始める値（上限の %）",
    memoryWhere: "メモリの使い道",
    meterCpu: "プロセッサー {percent}%",
    meterPages: "起動中のブラウザーページ {count} 件",
    performanceByCoworker: "同僚別",
    performanceByModel: "モデル別",
    performanceDone: "完了",
    performanceEmpty: "完了した返答の記録はまだありません。",
    performanceFailed: "失敗",
    performanceHide: "パフォーマンスを隠す",
    performanceIntro:
      "このパソコンでの同僚の返答の様子：かかった時間、使った手順、結果。このパソコンにだけ保存され、どこにも送られません。",
    performanceMedian: "標準的な時間",
    performanceRecent: "最近の返答",
    performanceRefresh: "更新",
    performanceShow: "パフォーマンスを表示",
    performanceTitle: "パフォーマンス",
    performanceTools: "返答あたりの手順数",
    performanceTurns: "返答",
    teamCancel: "キャンセル",
    teamCopied: "コピーしました",
    teamCopyReport: "レポートをコピー",
    teamEffortHint:
      "思考レベルを上げると長く考えて良い仕事をしますが、時間がかかり、利用枠も多く使います。",
    teamEffortLabel: "思考レベル",
    teamLead: "リーダー：{name}",
    teamLogTitle: "経過",
    teamMembersTitle: "担当している同僚",
    teamModelHint:
      "チームリーダーとチームの新しい同僚はこの AI を使います。既存の同僚は自分の AI のままです。大きな目標には有料の AI を選んでください。無料の AI は 1 日の上限に達すると止まります。",
    teamModelLabel: "チームの AI モデル",
    teamNeedsYou: "チームが先に進むには、あなたの OK が必要です：",
    teamOpenToDecide: "開いて決める",
    teamPause: "一時停止",
    teamPlanning: "{name} が目標を読んで手順を計画しています…",
    teamReportTitle: "最終レポート",
    teamResult: "提出された成果",
    teamResume: "再開",
    teamRunsTitle: "あなたのプロジェクト",
    teamStartFailed: "プロジェクトを開始できませんでした：{reason}",
    teamStarting: "開始中…",
    teamStatusBlocked: "停止中",
    teamStatusCompleted: "完了",
    teamStatusFailed: "失敗",
    teamStatusIdle: "準備完了",
    teamStatusPaused: "一時停止中",
    teamStatusPending: "待機中",
    teamStatusPlanning: "計画中",
    teamStatusRepairing: "修正中",
    teamStatusRunning: "作業中",
    teamStatusWaiting: "待機中",
    teamStepsTitle: "手順",
    teamWaiting:
      "「{title}」についてあなたの OK を待っています。承認画面か Telegram で決めてください。その後、プロジェクトは自動で続きます。",
    intelAccuracy: "実際の結果と照らし合わせた予測：これまでに {scored} 件。",
    intelAddNote: "メモを追加",
    intelAdvice: "アドバイス",
    intelAnalyse: "計画を確認",
    intelApplied: "適用済み",
    intelAskButton: "同僚をランク付け",
    intelAskHint:
      "タスクを説明してください。Sahkarmi がこのワークスペースの同僚を、その種類の仕事の実績順に並べます。アドバイスのみで、何も送信されません。",
    intelAskPlaceholder: "例：月次の売上レポートを作る",
    intelAskTitle: "誰に任せる？",
    intelBad: "良くない",
    intelBottlenecks: "作業が詰まる場所（30 日間）",
    intelCancel: "キャンセル",
    intelColCoworker: "同僚",
    intelColFailed: "失敗",
    intelColKind: "仕事の種類",
    intelColScore: "スコア",
    intelColSuccess: "成功",
    intelColTasks: "タスク",
    intelColTime: "標準的な時間",
    intelColVerified: "確認済み",
    intelColWait: "待ち時間",
    intelConfidence: "信頼度：{level}",
    intelControlsHint:
      "設定 › 機能でインテリジェンスをオフにすると、すぐに止まります。失敗予測を以前のバージョンに戻すことも、このワークスペースで学んだことをすべて忘れさせることもできます。",
    intelControlsTitle: "学習を元に戻す",
    intelCritical: "最長の流れ",
    intelDecisionsEmpty: "判断はまだありません。チーム実行で作られます。",
    intelDecisionsTitle: "判断",
    intelDelete: "削除",
    intelDurationError:
      "{count} 件のタスクで、時間の見積もりは平均して約 {percent}% ずれていました。",
    intelEdit: "修正",
    intelExclude: "除外",
    intelFailureRisk: "失敗する確率：{percent}%",
    intelForecastTitle: "予測",
    intelGood: "良い",
    intelGradeFailed: "失敗",
    intelGradeInconclusive: "確認できない",
    intelGradePartial: "一部確認済み",
    intelGradeRunning: "実行中",
    intelGrades:
      "確認済み {verified} · 一部 {partial} · 失敗 {failed} · 確認できない {inconclusive}",
    intelGradeVerified: "確認済み",
    intelInclude: "再び含める",
    intelIssues: "見つかった問題",
    intelKindOfWork: "仕事の種類：{category}",
    intelLastError: "最後の問題：{error}",
    intelLearnable:
      "完了した作業 {finished} 件のうち {labelled} 件から学べます（👍/👎 付き {feedback} 件、除外 {excluded} 件）。",
    intelLoading: "読み込み中…",
    intelMemory:
      "メモリ：{total} MB 中 {free} MB 空き（{pressure}）。重い同僚の作業 1 回に約 {heavy} MB 必要です。",
    intelModeAdaptive: "学んで調整",
    intelModeHintAdaptive:
      "チーム実行では、明らかに実績の良い同僚にタスクを回したり、いつもの同僚がその種類の仕事を苦手とするときにほかの同僚に試しのタスクを任せたり、いなくなった同僚を置き換えたり、同じ失敗を 2 回したタスクを止めたりします。判断はすべて下に表示されます。",
    intelModeHintObserve:
      "Sahkarmi は完了した作業を記録して学び、アドバイスします。何も変更しません。適応型のチーム実行は設定 › 機能でオンにできます。",
    intelModeHintOff:
      "何も記録しません。設定 > 機能で「インテリジェンス：完了した作業から学ぶ」をオンにしてください。",
    intelModelNotUseful:
      "未使用：{updates} 件の例で学んでも、まだ単純な平均より良い予測ができません。代わりに各同僚の実績を使います。",
    intelModelNotYet:
      "学習中：これまで {updates} 件の例。30 件を超え、単純な失敗率より良い予測ができた場合だけ使われます。",
    intelModelTitle: "失敗予測",
    intelModelUseful: "使用中：{updates} 件の例から学習済み。単純な平均より良い予測ができます。",
    intelModeObserve: "見守り",
    intelModeOff: "オフ",
    intelNoErrors: "繰り返し起きているエラーはありません。",
    intelNoIssues: "問題は見つかりませんでした。",
    intelNoOverload: "仕事を抱えすぎている同僚はいません。",
    intelNoteFact: "事実",
    intelNotePlaceholder: "例：消費税の作業はすべて Emma が担当",
    intelNotePreference: "好み",
    intelNotesEmpty: "メモはまだありません。",
    intelNotesHint:
      "完了した作業から得た短いメモです。同僚自身の言葉は「信頼できない」と印が付き、判断には使われません。どのメモも修正・削除できます。",
    intelNotesTitle: "メモと教訓",
    intelPick: "選択：{name}",
    intelPlanSummary:
      "{steps} 手順、{layers} 段階、同時に最大 {parallel} 件。残り時間の予測：{time}。残りの手順がすべて成功する確率：{chance}%。",
    intelPredictedVsActual: "予測リスク {predicted}% · 実際 {took}（見積もり {estimated}）",
    intelQueueRow: "{name}：{queued} 件待ち、片付くまで約 {wait}",
    intelRecentEmpty: "まだ何も記録されていません。完了した同僚の作業がここに表示されます。",
    intelRecentTitle: "最近の作業とその根拠",
    intelRecorded: "記録された作業",
    intelRecordEmpty: "このワークスペースでは、完了した作業の記録はまだありません。",
    intelRecordTitle: "仕事の種類別の実績",
    intelRefresh: "更新",
    intelRepeatedErrors: "繰り返し起きたエラー（14 日間）",
    intelReset: "学習をすべて忘れる",
    intelResetConfirm:
      "このワークスペースの記録、メモ、判断、失敗予測をすべて削除しますか？チャットとファイルはそのままです。元に戻せません。",
    intelResourcesHint:
      "見積もりではなく、このパソコンで計測した値です。プロセッサー時間には同時に行われたほかの作業が含まれることがあります。",
    intelResourcesTitle: "かかるコスト",
    intelResourcesTotals:
      "{ops} 回の操作、合計 {ms} ms、プロセッサー時間 {cpu} ms。Sahkarmi はパソコンのメモリを {rss} MB 使っています。保存データ：{db}。",
    intelRollback: "このバージョンに戻す",
    intelRollbackNone: "以前のバージョンはまだありません。",
    intelRoutingTitle: "チームプロジェクトで誰がどのタスクを担当するか",
    intelRunsEmpty: "チーム実行はまだありません。",
    intelRunsHint:
      "チーム実行の計画を確認します：順番、最も長い手順の流れ、予測時間、リスク、そしてループや 2 つのタスクが同じファイルに書き込むといった問題です。",
    intelRunsTitle: "チーム実行の計画チェック",
    intelRuntimes: "Sahkarmi と AI ツールの現在の状態",
    intelSave: "保存",
    intelSimilar: "以前の似た作業",
    intelSourceEstimate: "見積もり",
    intelSourceHistory: "計測値",
    intelSourceModel: "モデル",
    intelStatusTitle: "わかっていること",
    intelStorage: "記録 {outcomes} 件、メモ {experiences} 件、ディスク使用量 {size}。",
    intelSuggestions: "おすすめの変更",
    intelTypicalTime: "標準的な時間：{median}（遅い場合：{slow}）",
    mcpxAdapter: "Web API を接続",
    mcpxAdapterAdd: "アダプターを追加（オフ）",
    mcpxAdapterNote:
      "Sahkarmi は、このプロジェクトの Web API をこのパソコン上だけ（127.0.0.1）で呼び出す小さな MCP アダプターを作ります。まずプロジェクト自身のサーバーをあなたが起動し、その後「サーバーをテスト」を押してください。",
    mcpxAddCandidate: "追加する",
    mcpxAddedOff:
      "新しいサーバーは「サーバーをテスト」に合格するまでオフのままです。Sahkarmi は追加後すぐにテストします。",
    mcpxAllCoworkers: "すべての同僚",
    mcpxApprove: "承認してインストール",
    mcpxApproveNote:
      "実行されるのはこの手順だけで、この順番です。README からは何もコピーせず、このフォルダーと Sahkarmi のツールフォルダー以外は何も変わりません。",
    mcpxApproveTitle: "このインストールを承認しますか？",
    mcpxCandidateTemplate: "まだテンプレートです（{tokens}）：これらを入力してください。",
    mcpxChooseCoworkers: "このサーバーを使える同僚",
    mcpxChooseWay: "実行方法を選ぶ",
    mcpxConflict: "{names} はすでにあります。貼り付けたもので置き換えますか？",
    mcpxCoworkers: "同僚",
    mcpxCwd: "開始フォルダー（任意）",
    mcpxDiag_auth:
      "キーかトークンがない、または間違っているとサーバーが言っています。サーバーを編集して確認してください。",
    mcpxDiag_buildTools:
      "Sahkarmi がインストールしないビルドツール（C++ や Rust のコンパイラー）が必要です。用意されたパッケージか、別のサーバーを選んでください。",
    mcpxDiag_commandNotFound:
      "プログラムを起動できませんでした。インストールされていないか、Sahkarmi が見つけられません。インストールしてから「再確認」を押してください。",
    mcpxDiag_exited: "サーバーは起動直後に止まりました。出力内容は下にあります。",
    mcpxDiag_firstRunTimeout:
      "初回の実行で、まだダウンロード中だった可能性があります。もう一度試して、少し長めに待ってください。",
    mcpxDiag_longPath:
      "ファイルのパスが Windows の上限（260 文字）を超えました。Sahkarmi は短いフォルダーにインストールするようになったので、「もう一度インストール」を押してください。または Windows の長いパスをオンにしてください。",
    mcpxDiag_moduleMissing:
      "サーバーは起動しましたが、必要な部品がありません（未インストールか、違うフォルダーで起動しています）。",
    mcpxDiag_noReply:
      "プログラムは起動しましたが、MCP サーバーとして応答しませんでした。MCP サーバーではないか、何かを待っている可能性があります。",
    mcpxDiag_notMcp:
      "このプログラムは MCP サーバーではなく Web アプリか API です。応答する代わりに Web アドレスを開きました。代わりにスキルとして使ってください。",
    mcpxDiag_pathNotFound:
      "設定にあるフォルダーかファイルが存在しません。サーバーを編集してください。",
    mcpxDiag_portInUse:
      "サーバーが使おうとしたネットワークポートはすでに使われています。たいていは別のコピーが動いているためです。「共有」をオンにして 1 つだけ動かしてください。",
    mcpxDiag_pythonVersion: "別の Python バージョンが必要です（3.11 が一番安全です）。",
    mcpxDiag_stdoutNoise:
      "MCP メッセージが入るべき場所に、サーバーが普通の文字を出力しています。--quiet や stdio のオプションを探すか、作者に知らせてください。",
    mcpxDiag_storeStub:
      "Python ではなく Microsoft Store が開きました。本物の Python がインストールされていません。",
    mcpxDiag_unknown: "問題が発生しました。サーバーの出力内容は下にあります。",
    mcpxDownload: "ダウンロード",
    mcpxEvidence: "Sahkarmi が判断した根拠",
    mcpxFix_edit: "サーバーを編集",
    mcpxFix_installNode: "Node.js をインストールする",
    mcpxFix_installPython: "Python 3.11 をインストールする",
    mcpxFix_installUv: "uv をインストールする",
    mcpxFix_recheck: "再確認",
    mcpxFix_reinstall: "もう一度インストール",
    mcpxFix_retryLong: "もう一度試す（長めに待つ）",
    mcpxFix_shared: "全員で 1 つのコピーを使う",
    mcpxFix_skillRoute: "別の方法で使う",
    mcpxFolder: "フォルダー",
    mcpxGetIt: "ダウンロードページ",
    mcpxGetPexels: "無料の Pexels キーを取得",
    mcpxHeavy:
      "これは大きなもの（動画、音声、AI ライブラリ）です。一度に 1 つだけ動かしてください。メモリ 8 GB のパソコンでは遅くなることがあります。",
    mcpxHeavyServer:
      "このサーバーは大きなライブラリを読み込みます。チャットごとに起動しないよう「共有」をオンにしてください。",
    mcpxInstallDone:
      "インストールしました。下の一覧でテスト結果を確認してから、オンにしてください。",
    mcpxInstallFailed: "インストールが止まりました：{reason}",
    mcpxInstallForMe: "インストールする",
    mcpxInstalling: "インストール中…数分かかることがあります。",
    mcpxInstallLog: "詳細を表示",
    mcpxKeep: "自分のものを残す",
    mcpxKindBuild: "MCP サーバーですが、先にソースからインストールする必要があります。",
    mcpxKindHttp: "ホスト型の MCP サーバー（Web アドレス）です。",
    mcpxKindNotMcp: "これは MCP サーバーではありません。",
    mcpxKindStdio: "MCP サーバーです。同僚がそのツールを使えます。",
    mcpxKindUnknown: "Sahkarmi はこれが何か判断できませんでした。",
    mcpxLastChecked: "{time} に確認",
    mcpxNeeds: "このパソコンに必要なもの：{tools}",
    mcpxNeedsTest:
      "新しいサーバー：「サーバーをテスト」を押してください。テストに合格したらオンにできます。",
    mcpxNotMcpApi: "あなたのパソコン上で独自の小さな Web サーバー（API）を動かします。",
    mcpxNotMcpCli: "コマンドを入力して使うプログラム（コマンドラインツール）です。",
    mcpxNotMcpWebapp: "Web ブラウザーで開くアプリです。",
    mcpxNotMcpWhy:
      "同僚はこれを MCP ツールとしてつなげません。MCP サーバーとして追加しても失敗するだけです。Sahkarmi がインストールして、同僚に使い方を教えるスキルを作れます。実行のたびにあなたが承認します。",
    mcpxOptional: "任意",
    mcpxPinned: "確認済みのバージョン：{commit}。",
    mcpxProblemMissingCommand:
      "このパソコンで Windows が「{command}」を見つけられないため、同僚はこのサーバーのツールを使えません。インストールするか、サーバーを編集してフルパスを指定し、「再確認」を押してください。",
    mcpxProblemMissingEnv:
      "このサーバーには {name} が必要です。サーバーを編集して追加してください。",
    mcpxProblemMissingFile:
      "ファイル「{path}」が存在しません。フォルダーを確認するか、先にサーバーをダウンロードしてください。",
    mcpxProblemMissingFolder:
      "フォルダー「{path}」が存在しません。サーバーを編集して、サーバーが実際にあるフォルダーを指定してください。",
    mcpxProblemPlaceholder:
      "これはテンプレートです。「{token}」を実際の値（例：サーバーのあるフォルダー）に置き換えてから、オンにしてください。",
    mcpxProblemPlaceholderKey:
      "これはテンプレートです。{key} がまだ「{token}」のままです。サーバーを編集して実際の値を入れてください。",
    mcpxProblemStoreStub:
      "「{command}」は Microsoft Store のショートカットで、本物の Python ではありません。Python 3.11 をインストールしてから「再確認」を押してください。",
    mcpxRecheck: "再確認",
    mcpxRecheckHint:
      "今何かをインストールしましたか？「再確認」を押すと Sahkarmi がもう一度探します。再起動は不要です。",
    mcpxReplace: "置き換える",
    mcpxRequired: "必須",
    mcpxShared: "共有：全同僚で 1 回だけ起動（メモリを節約、使わないときは停止）",
    mcpxShowDetails: "サーバーの出力内容",
    mcpxSize: "約 {min}～{max}",
    mcpxSizeUnknown: "サイズ不明",
    mcpxSkillDone: "完了しました。スキル「{name}」は 設定 › スキル にあります。",
    mcpxSkillIntro:
      "このプロジェクトは MCP サーバーではなく普通のプログラムです。Sahkarmi が専用フォルダーにインストールして短いスキルを作るので、同僚があなたの代わりに実行できます（実行ごとにあなたが承認します）。",
    mcpxSkillKeys:
      "最初の動画の前に、無料の Pexels キー（素材映像用）と、台本を書く AI（自分のキーか無料のもの）が必要です。音声は無料です。",
    mcpxSkillOutput:
      "完成した動画は MoneyPrinterTurbo フォルダーに保存されます。「フォルダーで表示」を押すと開きます。",
    mcpxSkillTitle: "「{name}」をスキルとして使う",
    mcpxSomeCoworkers: "同僚 {count} 人",
    mcpxSource: "提供元",
    mcpxStep_build: "ビルドする",
    mcpxStep_clone: "確認済みバージョンのコードをダウンロード",
    mcpxStep_dockerPull: "Docker イメージをダウンロード",
    mcpxStep_downloadNode: "Node.js（ポータブル版）を Sahkarmi のツールフォルダーにダウンロード",
    mcpxStep_downloadUv:
      "uv（Python パッケージマネージャー）を Sahkarmi のツールフォルダーにダウンロード",
    mcpxStep_npm: "Node.js パッケージを専用フォルダーにインストール",
    mcpxStep_pip: "パッケージ（確認済みバージョン）をインストール",
    mcpxStep_pythonInstall: "専用の Python を用意（システムは変更しません）",
    mcpxStep_save: "サーバーを保存（オフの状態）",
    mcpxStep_skill: "同僚に使い方を教える Sahkarmi スキルを追加",
    mcpxStep_test: "テスト：接続してツールの一覧を取得",
    mcpxStep_venv: "専用の Python 環境を作る",
    mcpxStep_verify: "プログラムが起動するか確認",
    mcpxTest: "サーバーをテスト",
    mcpxTestFailed: "テストに失敗しました：{reason}",
    mcpxTesting: "テスト中…初回はダウンロードのため最大 1 分かかることがあります。",
    mcpxTestOk: "動作しています：ツール {count} 個（{names}）。",
    mcpxTestOkNone: "起動はしますが、ツールがありません。",
    mcpxTools: "ツール",
    mcpxUnknownHint:
      "MCP の設定、パッケージファイル、MCP のコードが見つかりませんでした。README に MCP の JSON があれば、上の欄に貼り付けてください。",
    mcpxUseAsSkill: "スキルとして使う",
    checkBrowser: "ブラウザーを見る",
    checkBrowserHint:
      "チャット上部の「ブラウザー」をクリックすると同僚の作業を見られます。「操作を代わる」をクリックすると自分で使えます。",
    checkProvider: "AI を接続",
    checkProviderAction: "接続",
    checkProviderHint: "同僚が考えて返答するには AI が必要です。",
    checkTask: "最初のタスクを始める",
    checkTaskAction: "タスクを始める",
    checkTaskHint: "チャット欄にやってほしいことを入力して「送信」を押してください。",
    checkTools: "スキルやツールを追加",
    checkToolsAction: "スキルを開く",
    checkToolsHint:
      "スキルは同僚が従う手順です。MCP サーバーは、GitHub のように同僚が使えるツールをつなぎます。",
    checkWorkflow: "ルーティンを再利用",
    checkWorkflowAction: "ルーティンを開く",
    checkWorkflowHint:
      "ルーティンは同じ手順をもう一度実行します。保存したルーティンを読み込んで再利用できます。",
    crewPickerLabel: "3D ロボット",
    crewPickRobot: "{name} ロボットを使う",
    helpAAddNow:
      "はい。入力して「今このタスクに追加」を押してください。同僚は新しい指示を受け取り、同じタスクをそのまま続けます。最初からやり直すことはありません。今のタスクが終わるまで待たせたい場合は「送信」を押してください。",
    helpAApprovals:
      "何かを送信、投稿、支払い、削除したり、パソコンを変更したりする前に、同僚はあなたに確認します。「今回だけ許可」はその 1 回の操作だけを許可し、「許可しない」は止めます。ここでも Telegram でも答えられます。",
    helpAContact:
      "試したことと画面のスクリーンショットを添えて sahkarmi.site@gmail.com までメールしてください。「案内して」を押すと短いツアーも見られます。",
    helpADescribe:
      "はい。ルーティンで「説明して作る」を押し、何を、いつ、誰がするかを伝えてください。CEO が手順の案を作り、あなたが確認して「保存」を押します。それまでは何も実行されません。",
    helpAFirstTask:
      "左で同僚を選び、下の欄にやってほしいことを普通の言葉で入力して Enter を押してください。返答、手順、ファイルがチャットに表示されます。クリップでファイルを添付し、マイクで話せます。",
    helpAFree:
      "はい。ログイン不要の無料モデルから始められます。より良い回答がほしいときは、設定 › AI とモデル で自分の Claude、ChatGPT、Gemini のアカウントでサインインしてください。その場合はあなたのプランの上限が適用されます。",
    helpAInterrupted:
      "アプリが閉じたなどの理由で、タスクが終わる前に止まりました。そのメッセージでもう一度「送信」を押すと再送できます。",
    helpAllDone: "主な機能をひと通り試しました。ヘルプはいつでもここにあります。",
    helpAModels:
      "試している間は無料モデルのままで大丈夫です。より良い回答がほしくなったら、設定 › AI とモデル を開いてサインインしてください。同僚ごとに、チャット上のメニューから別の AI を使えます。",
    helpAPhone:
      "はい、無料の方法が 2 つあり、どちらも 設定 › スマホ にあります。同じ Wi-Fi または Tailscale：スマホの専用ページから依頼の許可、チャット、ルーティンの実行ができます。無料の Tailscale アプリと QR コードで一度設定するだけです。Telegram：「承認」か「却下」をタップするか、/pending を送ります。どちらの場合も、パソコンで Sahkarmi が動いている必要があります（トレイにあれば十分です）。",
    helpAPickModel:
      "メッセージ欄の下で、このチャットの AI と思考レベルを選びます。「低」は小さなタスク向けで速いです。「高」や「最大」は長く考えて大きなタスクで良い仕事をしますが、時間がかかり、利用枠も多く使います。選んだ内容はこのチャットで保持されます。",
    helpAPrivacy:
      "あなたのパソコンの中です。チャット、ファイル、メモリ、ナレッジはここに残ります。メッセージは、その同僚に選んだ AI にだけ送られます。",
    helpAReadyMade:
      "はい。ルーティンで「用意されたもの」を押すと、週ごとの税金チェック、支払いの催促、月曜の売上レポートなど、よくある業務 10 種類があります。「これを使う」を押し、必要に応じて変更して保存してください。",
    helpARerun:
      "いいえ。ルーティンを開き、前回の実行でその手順を見つけて「ここから再実行」を押してください。その手順と後の手順がもう一度実行され、それより前の結果や承認はそのまま使われます。",
    helpARoutine:
      "ルーティンは自動で進む作業です。手順のリストで、各手順を 1 人の同僚が行い、結果を次に渡します。「今すぐ実行」か、毎週月曜の午前 9 時のようなスケジュールで実行します。",
    helpASteps:
      "同僚がタスクを行う：同僚が作業をします。はい / いいえの確認：同僚が質問に答え、「いいえ」ならルーティンを止めるか先に進みます。先に確認：あなたの承認を待ちます。結果を送る：結果をファイルか Telegram に届けます。",
    helpASwitchAccount:
      "設定 › AI とモデル を開き、ChatGPT か Claude の横の「接続を解除」を押してから、「接続」を押して別のアカウントでサインインしてください。同僚、チャット、ファイルはそのままです。注意：ChatGPT のサインインは、このパソコンの Codex アプリと共有されます。",
    helpATeamProject:
      "「チームプロジェクト」を開き、目標を 1～2 行で書いて（例：ディワリのセール投稿、価格表、お客様向けの WhatsApp メッセージを作る）「プロジェクトを開始」を押します。チームリーダーが手順を計画し、仕事の種類ごとに同僚を加え、みんなで並行して作業します。各手順を確認でき、一時停止や停止もでき、最後に 1 つのレポートを受け取れます。",
    helpAVoice:
      "はい。マイクを押し、「話す言語」で言語を選んでください。初回は、その言語を一度ダウンロードするか Sahkarmi が確認します（その後はインターネットなしで動きます）。話して、文字を確認してから送信してください。",
    helpClose: "ヘルプを閉じる",
    helpDone: "完了",
    helpGettingStarted: "はじめに",
    helpGroupConnect: "スマホ、ブラウザー、ツール",
    helpGroupFix: "うまくいかないとき",
    helpGroupRoutines: "ルーティン（自動の作業）",
    helpGroupSafety: "承認とプライバシー",
    helpGroupStart: "使い始める",
    helpGroupTeam: "あなたのチーム",
    helpHideChecklist: "隠す",
    helpNoResults:
      "「{query}」に合う答えはありません。もっと簡単な言葉で試すか、sahkarmi.site@gmail.com までメールしてください。",
    helpOptional: "任意",
    helpQAddNow: "同僚が作業中に指示を追加できますか？",
    helpQApprovals: "同僚が動く前に確認してくるのはなぜ？",
    helpQAssign: "アプリやツールを使える人をどう選びますか？",
    helpQBrowser: "同僚はどうやって Web サイトを使いますか？",
    helpQCeo: "CEO はどうやって仕事を割り振りますか？",
    helpQContact: "まだ困っています。",
    helpQCrew: "同僚に 3D の顔を付けるには？",
    helpQDeleteWorkspace: "ワークスペースを削除するには？",
    helpQDescribe: "Sahkarmi にルーティンを作ってもらえますか？",
    helpQErrors: "何かが失敗しました。どうすればいい？",
    helpQFirstTask: "同僚にタスクを頼むには？",
    helpQFree: "Sahkarmi は本当に無料ですか？",
    helpQInterrupted: "メッセージに「中断」と出ています。どうすればいい？",
    helpQMcp: "ツールサーバー（MCP）を追加するには？",
    helpQModels: "どの AI を選べばいい？",
    helpQPickModel: "AI とその思考レベルはどう選びますか？",
    helpQPrivacy: "チャットやファイルはどこに保存されますか？",
    helpQPublishing: "SNS への投稿はどう安全に保たれますか？",
    helpQReadyMade: "用意されたルーティンはありますか？",
    helpQRerun: "1 つの手順が失敗しました。最初からやり直し？",
    helpQRoutine: "ルーティンとは？",
    helpQSlow: "パソコンが重いです。Sahkarmi を制限できますか？",
    helpQSteps: "手順の種類はそれぞれ何をしますか？",
    helpQSwitchAccount: "別の ChatGPT や Claude のアカウントを使うには？",
    helpQTeamProject: "大きなタスクをチーム全体でやってもらうには？",
    helpQTelegram: "スマホから Sahkarmi を使えますか？",
    helpQVoice: "ベンガル語やヒンディー語で話せますか？",
    helpReset: "ガイドをリセット",
    helpResetCancel: "キャンセル",
    helpResetConfirm: "ようこそカードとチェックリストをもう一度表示しますか？",
    helpResetDone: "完了しました。空のチャットでようこそカードが表示されます。",
    helpResetYes: "はい、リセットする",
    helpSearch: "ヘルプを検索",
    helpShowAll: "すべて表示（{count}）",
    helpShowChecklist: "表示",
    helpShowFewer: "表示を減らす",
    helpShowMeAround: "案内して",
    helpTeamTitle: "あなたのチーム",
    helpThisScreen: "この画面について",
    helpTipAssign:
      "誰が何を使えるか：設定 › 割り当て に、すべての API、アプリ、スキル、MCP サーバーと、それを持つ同僚、使える状態か、何が足りないかが表示されます。「割り当て」を押すと、全員、ワークスペース、選んだ同僚に渡せます。",
    helpTipBrowser:
      "ブラウザー：同僚はそれぞれ自分のブラウザーとサインイン情報を持っています。サイトが必要な同僚ごとに一度サインインしてください。しばらく使っていないページはアプリを軽く保つためにスリープし、開くとサインインしたまま復帰します。",
    helpTipCeo:
      "CEO：左上のワークスペースメニューを開き、「チームと CEO」を選んで同僚を選びます。タスクを渡すと、仕事を割り振り、結果を集めてあなたに報告します。承認を代わりに決めるのは、チェックを入れた種類だけで、24 時間有効です。",
    helpTipCrew:
      "3D ロボット：同僚の設定を開き、画像を押してロボットを選びます。同僚が作業中に動きます。空のチャットでロボットを押すと、その同僚に付けられます。",
    helpTipDeleteWorkspace:
      "ワークスペースの削除：「チームと CEO」で、同僚を移動するか一緒に削除するかを選び、確定します。同僚が保存したファイルはパソコンに残ります。",
    helpTipErrors:
      "何かが失敗すると、何が起きて次に何をすればいいか（アプリの再接続や、時間をおいて再試行など）をわかりやすい言葉で表示します。",
    helpTipMcp:
      "ツールサーバー：設定 › MCP サーバー で追加して「サーバーをテスト」を押します。テストに合格して初めてオンになります。タスク中にサーバーが壊れると、Sahkarmi はしばらくそれを外し、どれかを知らせてから、メッセージを送り直します。",
    helpTipMemory:
      "メモリの上限：設定 › 機能 › メモリの上限。Sahkarmi が使える RAM の量を選びます。早めに警告し、今のペースでいつ上限に達するかを表示し、新しいバックグラウンド作業を待たせてパソコンを快適に保ちます。実行中の作業が止まることはありません。",
    helpTipPublishing:
      "投稿：同僚が初めて Facebook、Instagram、LinkedIn に投稿するとき、サインインしているアカウントをあなたが承認します。その後は、別のアカウントでサインインしている場合やアカウントを確認できない場合に止まります。紐付けたアカウントは「チームと CEO」で外せます。",
    helpTipsHint: "機能に初めて来たときに短いヒントを表示します。各ヒントは 1 回だけです。",
    helpTipsLabel: "機能の横のヒント",
    helpTipTelegram:
      "Telegram：設定 › スマホ でペアリングしたら、依頼の「承認」か「却下」をタップするか、/pending を送って待っているものを確認します。パソコンで Sahkarmi を開いておく必要があります。ボットに /ceo と送ると、チャットが CEO に届きます。",
    helpTopicsTitle: "よくある質問",
    screenActivity:
      "権限ルールでブロック、確認、許可された操作です。秘密情報は取り除かれています。",
    screenApprovals:
      "同僚は支払い、送信、投稿、提出の前にここで確認します。ここか Telegram であなたが決め、各判断には誰が決めたかが表示されます。",
    screenBusiness: "「今月 40 件の注文」のような目標と、その達成度です。",
    screenCoworker:
      "下の欄にタスクを入力してください。返答、手順、ファイルがこのチャットに表示されます。",
    screenFiles:
      "すべての同僚が読み書きできる 1 つのフォルダーです。ファイルを置くと共有できます。",
    screenKnowledge:
      "PDF、Word、Excel、PowerPoint、テキストファイルをこのパソコン上で読み込みます。同僚がそれを検索し、ページを示して引用します。任意：意味で検索するための小さなモデルを 1 つダウンロードできます。",
    screenMarketplace: "用意された同僚とスキルです。追加すると役割はすでに設定されています。",
    screenMemory: "価格や仕事の進め方の好みなど、同僚にいつも覚えておいてほしいことです。",
    screenOrchestrator: "1 つの大きな目標を同僚のチームに任せます。みんなで仕事を分担します。",
    screenRoutines:
      "ルーティンは複数の同僚にまたがる手順を順番に実行します。保存したルーティンを読み込んで再利用できます。",
    screenSchedules:
      "日報のように、後で実行したり繰り返したりするタスクです。オン・オフを切り替えられます。",
    screenSettings:
      "AI の接続、スキルやツールの追加、割り当てで同僚に渡す、機能でメモリの上限を設定、言語や権限の変更ができます。",
    screenTasks: "すべての同僚の最近の作業です。どの同僚にも新しいことを頼めます。",
    screenUsage: "同僚が各 AI の利用枠をどれだけ使ったかです。",
    tipApproval:
      "同僚が動く前に確認しています。「今回だけ許可」はこの 1 回だけを許可し、「許可しない」は止めます。選ぶまで何も起きません。",
    tipChatFollowUp:
      "ちょっと違う？「もっと短く」「別の言語で書いて」のように、自分の言葉で返信するだけです。同僚は同じタスクを続けます。",
    tipGotIt: "わかりました",
    tipKnowledge:
      "価格表、規定、メモをここに追加してください。同僚はそれをもとに答え、どのファイルから答えたかを示します。",
    tipMarketplace:
      "仕事に合う同僚を選んで「追加」を押してください。すぐ使える状態でチームに加わり、いつでも変更できます。",
    tipModels:
      "何を選べばいいか迷ったら？無料モデルはログイン不要で使えます。より良い回答がほしくなったら、自分の Claude、ChatGPT、Gemini で後からサインインしてください。",
    tipRoutineEditor:
      "各手順は 1 人の同僚が担当し、結果を次に渡します。送信、投稿、支払いの前には「先に確認」を入れてください。「保存」するまで何も実行されません。",
    tipRoutineRun:
      "すべての実行がここに表示されます。ある手順がうまくいかなかったら、その手順で「ここから再実行」を押してください。それより前の手順はやり直しません。",
    tipRoutinesStart:
      "ルーティンは初めてですか？「用意されたもの」を押して完成品から始めるか、「説明して作る」を押してやりたいことを自分の言葉で伝えてください。",
    tipSchedules:
      "タスクを自動で繰り返します。同僚を選び、タスクを書いて、いつ実行するかを選んでください。その時間に Sahkarmi が開いている必要があります。",
    tipTurnOff: "ヒントをオフにする",
    tourApprovalsBody: "支払い、送信、投稿の前に、同僚はここであなたの OK を求めます。",
    tourApprovalsTitle: "あなたの対応が必要なものを確認",
    tourBack: "戻る",
    tourBrowserBody:
      "この同僚専用のブラウザーを開くと、使っている Web サイトを見たり、代わりにサインインしたり、操作を代わったりできます。",
    tourBrowserTitle: "同僚の作業を見る",
    tourComposerBody: "やってほしいことを入力して「送信」を押すと、同僚が作業を始めます。",
    tourComposerTitle: "ここでタスクを始める",
    tourFinish: "終了",
    tourNext: "次へ",
    tourSkip: "スキップ",
    tourStep: "ステップ {current} / {total}",
    usageAskNo: "いいえ、結構です",
    usageAskTitle: "Sahkarmi の利用者数の集計に協力しますか？",
    usageAskYes: "はい、協力します",
    usageCountHelp:
      "Sahkarmi は 1 日 1 回、このコピー用に作ったランダムな番号、アプリのバージョン、インストール方法、タイムゾーンを送ります。名前、チャット、ファイル、アカウントは送りません。いつでもオフにできます。",
    usageCountLabel: "毎日の利用者として数える",
    usageCountSaveFailed: "この選択を保存できませんでした。少ししてからもう一度試してください。",
    welcomeBody: "AI の同僚が、情報の整理、ツールの利用、タスクの自動化を手伝います。",
    welcomeConnect: "AI を接続",
    welcomeExplore: "機能を見てみる",
    welcomeNeedsProvider: "AI の同僚を使い始めるには AI を接続してください。",
    welcomeNotNow: "今はしない",
    welcomeStart: "タスクを始める",
    welcomeTitle: "Sahkarmi へようこそ",
  },
  ko: {
    engineAutoTurnsHint:
      "동료가 일을 시작할 때마다 Sahkarmi가 정합니다. 시스템과 다른 앱을 위해 1.5 GB를 남기고, 이 컴퓨터의 여유 메모리가 허락하는 만큼 동시에 돌립니다. 최소 한 명은 항상 일합니다.",
    engineAutoTurnsLabel: "자동: 여유 메모리에 맞춤",
    engineCheckHint:
      "작업이 끝날 때마다 공유 폴더에서 실행합니다. 권한 규칙이 허용하는 범위에서만 실행됩니다. 건너뛰려면 비워 두세요.",
    engineCheckLabel: "확인 명령 (소프트웨어 프로젝트, 선택)",
    engineCheckPlaceholder: "예: npm test",
    engineDismiss: "닫기",
    engineInterruptedBody: "{name}이(가) 이 작업을 하는 동안 Sahkarmi가 닫혔거나 AI가 멈췄습니다.",
    engineInterruptedTitle: "이 작업은 끝나기 전에 중단되었습니다",
    engineMaxTurnsHint:
      "나머지는 차례를 기다렸다가 하나가 끝나면 바로 시작합니다. 느린 컴퓨터나 메모리가 8 GB인 컴퓨터에서는 낮추세요.",
    engineMaxTurnsLabel: "동시에 일하는 동료 수",
    enginePlannedByCeo: "{name}이(가) 계획함",
    enginePlannedByTemplate: "기본 계획",
    engineReplanned: "계획을 고치도록 CEO에게 {count}번 돌려보냈습니다",
    engineReviewTitle: "다른 의견",
    engineRunAgain: "다시 실행",
    engineSaved: "저장됨",
    engineSettingsTitle: "동료가 이 컴퓨터를 얼마나 쓸 수 있는지",
    engineUnverifiedHint:
      "Sahkarmi가 이 결과를 직접 확인하지 못했습니다. 답변에 살펴볼 파일 이름이 없습니다.",
    engineVerdictFailed: "확인 실패",
    engineVerdictPassed: "확인됨",
    engineVerdictUnverified: "확인 안 됨",
    engineWatchdogHint:
      "이 시간 동안 아무것도 쓰지 않고 아무 일도 하지 않는 동료는 멈춥니다. 내 승인을 기다리는 경우는 예외입니다.",
    engineWatchdogLabel: "진행이 없는 동료를 멈출 시간 (분)",
    maxStepsHint:
      "Claude는 이 단계 수만큼 진행한 뒤 잠시 멈춰서, 같은 일을 끝없이 반복하지 않습니다. 계속하라고 말해 주세요. 긴 작업이라면 늘리세요.",
    maxStepsLabel: "Claude가 멈추기 전 최대 단계 수",
    memoryAutomatic: "자동",
    memoryAutomaticHint: "앱 제한 없음: Sahkarmi는 이 컴퓨터의 여유 메모리만 살핍니다.",
    memoryCustomLabel: "직접 정한 제한 (GB)",
    memoryForecast: "지금 속도(분당 +{rate} MB)라면 약 {minutes}분 뒤에 제한에 닿습니다.",
    memoryIntro:
      "Sahkarmi와 Sahkarmi가 실행하는 동료 프로그램이 함께 쓸 수 있는 RAM 양입니다. 이미 실행 중인 일은 메모리 때문에 멈추지 않습니다. 새 백그라운드 작업은 기다리고, 쉬고 있는 프로그램은 닫혀서 자리를 만듭니다.",
    memoryLevelOk: "제한 안쪽",
    memoryLevelOver: "제한 도달: 백그라운드 작업 대기",
    memoryLevelWarn: "제한 가까움: 메모리 절약 중",
    memoryLimitTitle: "메모리 제한",
    memoryMeasuring: "측정 중…",
    memoryPcLow: "이 컴퓨터의 여유 메모리가 부족합니다",
    memoryProcesses: "프로그램 {count}개",
    memoryRecommended: "이 컴퓨터 추천값: {limit}",
    memoryUseSuggestion: "추천값 사용",
    memoryUsing: "Sahkarmi 사용량 {used} / {limit}",
    memoryUsingNoLimit: "Sahkarmi 사용량 {used} · 이 컴퓨터 여유 {free} / 전체 {total}",
    memoryWarnHint: "여기부터 쉬고 있는 동료 프로그램이 닫히고 백그라운드 작업은 기다립니다.",
    memoryWarnLabel: "경고하고 메모리 절약 시작 (제한의 %)",
    memoryWhere: "메모리를 어디에 쓰는지",
    meterCpu: "프로세서 {percent}%",
    meterPages: "깨어 있는 브라우저 페이지 {count}개",
    performanceByCoworker: "동료별",
    performanceByModel: "모델별",
    performanceDone: "완료",
    performanceEmpty: "아직 기록된 완료 답변이 없습니다.",
    performanceFailed: "실패",
    performanceHide: "성능 숨기기",
    performanceIntro:
      "이 컴퓨터에서 동료 답변이 어땠는지 보여 줍니다: 걸린 시간, 사용한 단계, 결과. 이 컴퓨터에만 저장되며 어디에도 보내지 않습니다.",
    performanceMedian: "보통 걸리는 시간",
    performanceRecent: "최근 답변",
    performanceRefresh: "새로 고침",
    performanceShow: "성능 보기",
    performanceTitle: "성능",
    performanceTools: "답변당 단계",
    performanceTurns: "답변",
    teamCancel: "취소",
    teamCopied: "복사됨",
    teamCopyReport: "보고서 복사",
    teamEffortHint:
      "노력 수준이 높을수록 더 오래 생각해서 더 좋은 결과를 내지만, 시간이 더 걸리고 사용 한도를 더 씁니다.",
    teamEffortLabel: "노력 수준",
    teamLead: "팀장: {name}",
    teamLogTitle: "진행 기록",
    teamMembersTitle: "누가 일하고 있나요",
    teamModelHint:
      "팀장과 팀의 새 동료가 이 AI를 씁니다. 이미 있는 동료는 자기 AI를 그대로 씁니다. 큰 목표라면 유료 AI를 고르세요. 무료 AI는 하루 한도가 끝나면 멈춥니다.",
    teamModelLabel: "팀의 AI 모델",
    teamNeedsYou: "팀이 계속하려면 내 확인이 필요합니다:",
    teamOpenToDecide: "열어서 결정하기",
    teamPause: "일시 중지",
    teamPlanning: "{name}이(가) 목표를 읽고 단계를 계획하고 있습니다…",
    teamReportTitle: "최종 보고서",
    teamResult: "돌려받은 결과",
    teamResume: "다시 시작",
    teamRunsTitle: "내 프로젝트",
    teamStartFailed: "프로젝트를 시작하지 못했습니다: {reason}",
    teamStarting: "시작하는 중…",
    teamStatusBlocked: "막힘",
    teamStatusCompleted: "완료",
    teamStatusFailed: "실패",
    teamStatusIdle: "준비됨",
    teamStatusPaused: "일시 중지됨",
    teamStatusPending: "대기 중",
    teamStatusPlanning: "계획 중",
    teamStatusRepairing: "고치는 중",
    teamStatusRunning: "일하는 중",
    teamStatusWaiting: "대기 중",
    teamStepsTitle: "단계",
    teamWaiting:
      "“{title}”에 대한 내 확인을 기다리고 있습니다. 승인 화면이나 Telegram에서 결정하세요. 그다음엔 프로젝트가 알아서 이어집니다.",
    intelAccuracy: "실제 결과와 비교해 확인한 예측: 지금까지 {scored}개.",
    intelAddNote: "메모 추가",
    intelAdvice: "조언",
    intelAnalyse: "계획 점검",
    intelApplied: "적용됨",
    intelAskButton: "동료 순위 매기기",
    intelAskHint:
      "작업을 설명하세요. Sahkarmi가 이런 종류의 일에서 거둔 기록으로 이 작업 공간의 동료 순위를 매깁니다. 조언일 뿐이며 아무것도 보내지 않습니다.",
    intelAskPlaceholder: "예: 월간 매출 보고서 준비하기",
    intelAskTitle: "누가 하면 좋을까요?",
    intelBad: "별로",
    intelBottlenecks: "일이 막히는 곳 (30일)",
    intelCancel: "취소",
    intelColCoworker: "동료",
    intelColFailed: "실패",
    intelColKind: "일의 종류",
    intelColScore: "점수",
    intelColSuccess: "성공",
    intelColTasks: "작업",
    intelColTime: "보통 걸리는 시간",
    intelColVerified: "확인됨",
    intelColWait: "대기",
    intelConfidence: "신뢰도: {level}",
    intelControlsHint:
      "설정 › 기능에서 인텔리전스를 끄면 바로 멈춥니다. 실패 예측을 이전 버전으로 되돌리거나, 이 작업 공간에서 배운 것을 모두 잊게 할 수도 있습니다.",
    intelControlsTitle: "학습 되돌리기",
    intelCritical: "가장 긴 흐름",
    intelDecisionsEmpty: "아직 결정이 없습니다. 팀 실행에서 만들어집니다.",
    intelDecisionsTitle: "결정",
    intelDelete: "삭제",
    intelDurationError: "작업 {count}개에서 예상 시간이 보통 약 {percent}% 빗나갔습니다.",
    intelEdit: "고치기",
    intelExclude: "빼기",
    intelFailureRisk: "실패 가능성: {percent}%",
    intelForecastTitle: "예측",
    intelGood: "좋음",
    intelGradeFailed: "실패",
    intelGradeInconclusive: "확인 불가",
    intelGradePartial: "일부 확인됨",
    intelGradeRunning: "실행 중",
    intelGrades: "확인됨 {verified} · 일부 {partial} · 실패 {failed} · 확인 불가 {inconclusive}",
    intelGradeVerified: "확인됨",
    intelInclude: "다시 포함",
    intelIssues: "발견된 문제",
    intelKindOfWork: "일의 종류: {category}",
    intelLastError: "마지막 문제: {error}",
    intelLearnable:
      "끝난 일 {finished}개 중 {labelled}개에서 배울 점이 있습니다 (👍/👎 평가 {feedback}개, 제외 {excluded}개).",
    intelLoading: "불러오는 중…",
    intelMemory:
      "메모리: 전체 {total} MB 중 {free} MB 여유 ({pressure}). 무거운 동료 작업 한 번에 약 {heavy} MB가 필요합니다.",
    intelModeAdaptive: "배우고 조정함",
    intelModeHintAdaptive:
      "팀 실행에서 기록이 확실히 더 좋은 동료에게 작업을 넘기고, 평소 담당자가 그런 일을 잘 못하면 다른 동료에게 시험 작업을 주고, 없어진 동료를 대신할 동료를 정하고, 같은 방식으로 두 번 실패한 작업을 멈출 수 있습니다. 모든 결정은 아래에 나옵니다.",
    intelModeHintObserve:
      "Sahkarmi가 끝난 일을 기록하고 배워서 조언합니다. 아무것도 바꾸지 않습니다. 스스로 조정하는 팀 실행은 설정 › 기능에서 켤 수 있습니다.",
    intelModeHintOff:
      "아무것도 기록하지 않습니다. 설정 > 기능에서 “인텔리전스: 끝난 일에서 배우기”를 켜세요.",
    intelModelNotUseful:
      "사용 안 함: 예시 {updates}개를 배웠지만 아직 단순 평균보다 잘 예측하지 못합니다. 대신 각 동료의 기록을 씁니다.",
    intelModelNotYet:
      "배우는 중: 지금까지 예시 {updates}개. 예시가 30개 이상이고 단순 실패율보다 나을 때만 사용합니다.",
    intelModelTitle: "실패 예측",
    intelModelUseful: "사용 중: 예시 {updates}개에서 배웠습니다. 단순 평균보다 잘 예측합니다.",
    intelModeObserve: "지켜보는 중",
    intelModeOff: "꺼짐",
    intelNoErrors: "반복된 오류가 없습니다.",
    intelNoIssues: "발견된 문제가 없습니다.",
    intelNoOverload: "일이 몰린 동료가 없습니다.",
    intelNoteFact: "사실",
    intelNotePlaceholder: "예: GST 업무는 모두 Emma가 맡습니다",
    intelNotePreference: "선호",
    intelNotesEmpty: "아직 메모가 없습니다.",
    intelNotesHint:
      "끝난 일에서 나온 짧은 메모입니다. 동료가 직접 쓴 말은 ‘신뢰 안 됨’으로 표시되고 결정에는 절대 쓰지 않습니다. 어떤 메모든 고치거나 지울 수 있습니다.",
    intelNotesTitle: "메모와 교훈",
    intelPick: "추천: {name}",
    intelPlanSummary:
      "{layers}개 단계 묶음에 {steps}개 단계, 한 번에 최대 {parallel}개. 남은 예상 시간: {time}. 남은 단계가 모두 성공할 가능성: {chance}%.",
    intelPredictedVsActual: "예측 위험 {predicted}% · 걸린 시간 {took} (예상 {estimated})",
    intelQueueRow: "{name}: {queued}개 대기 중, 처리까지 약 {wait}",
    intelRecentEmpty: "아직 기록이 없습니다. 끝난 동료 작업이 여기에 표시됩니다.",
    intelRecentTitle: "최근 작업과 근거",
    intelRecorded: "기록된 작업",
    intelRecordEmpty: "이 작업 공간에는 아직 기록된 끝난 일이 없습니다.",
    intelRecordTitle: "일의 종류별 기록",
    intelRefresh: "새로 고침",
    intelRepeatedErrors: "반복된 오류 (14일)",
    intelReset: "배운 것 모두 잊기",
    intelResetConfirm:
      "이 작업 공간의 모든 기록, 메모, 결정과 실패 예측을 삭제할까요? 채팅과 파일은 그대로입니다. 되돌릴 수 없습니다.",
    intelResourcesHint:
      "추정이 아니라 이 컴퓨터에서 잰 값입니다. 프로세서 시간에는 같은 때 한 다른 일이 포함될 수 있습니다.",
    intelResourcesTitle: "드는 비용",
    intelResourcesTotals:
      "동작 {ops}개, 총 {ms} ms, 프로세서 시간 {cpu} ms. Sahkarmi는 컴퓨터 메모리 {rss} MB를 씁니다. 저장된 데이터: {db}.",
    intelRollback: "이 버전으로 되돌리기",
    intelRollbackNone: "아직 이전 버전이 없습니다.",
    intelRoutingTitle: "팀 프로젝트에서 누가 어떤 작업을 맡는지",
    intelRunsEmpty: "아직 팀 실행이 없습니다.",
    intelRunsHint:
      "팀 실행 계획을 점검합니다: 순서, 가장 긴 단계 흐름, 예상 시간, 위험, 그리고 반복 고리나 두 작업이 한 파일에 쓰는 문제 등.",
    intelRunsTitle: "팀 실행 계획 점검",
    intelRuntimes: "지금의 Sahkarmi와 AI 도구",
    intelSave: "저장",
    intelSimilar: "비슷한 이전 작업",
    intelSourceEstimate: "추정",
    intelSourceHistory: "측정",
    intelSourceModel: "모델",
    intelStatusTitle: "알고 있는 것",
    intelStorage: "기록 {outcomes}개, 메모 {experiences}개, 디스크 {size}.",
    intelSuggestions: "제안된 변경",
    intelTypicalTime: "보통 걸리는 시간: {median} (느릴 때: {slow})",
    mcpxAdapter: "웹 API 연결",
    mcpxAdapterAdd: "어댑터 추가 (꺼짐)",
    mcpxAdapterNote:
      "Sahkarmi가 이 프로젝트의 웹 API를 이 컴퓨터 안에서만(127.0.0.1) 호출하는 작은 MCP 어댑터를 만듭니다. 먼저 프로젝트의 서버를 직접 켠 다음 “서버 테스트”를 누르세요.",
    mcpxAddCandidate: "추가하기",
    mcpxAddedOff:
      "새 서버는 서버 테스트를 통과할 때까지 꺼져 있습니다. Sahkarmi가 추가한 직후 바로 테스트합니다.",
    mcpxAllCoworkers: "모든 동료",
    mcpxApprove: "승인하고 설치",
    mcpxApproveNote:
      "이 단계만 이 순서대로 실행됩니다. README에서 아무것도 복사하지 않고, 이 폴더와 Sahkarmi 도구 폴더 밖은 아무것도 바뀌지 않습니다.",
    mcpxApproveTitle: "이 설치를 승인할까요?",
    mcpxCandidateTemplate: "아직 템플릿입니다({tokens}). 이 값을 채워 주세요.",
    mcpxChooseCoworkers: "이 서버를 쓸 동료",
    mcpxChooseWay: "실행 방법 고르기",
    mcpxConflict: "{names}이(가) 이미 있습니다. 붙여 넣은 것으로 바꿀까요?",
    mcpxCoworkers: "동료",
    mcpxCwd: "시작 폴더 (선택)",
    mcpxDiag_auth: "서버가 키나 토큰이 없거나 틀렸다고 합니다. 서버를 편집해서 확인하세요.",
    mcpxDiag_buildTools:
      "Sahkarmi가 설치하지 않는 빌드 도구(C++ 또는 Rust 컴파일러)가 필요합니다. 미리 만들어진 패키지나 다른 서버를 고르세요.",
    mcpxDiag_commandNotFound:
      "프로그램을 시작하지 못했습니다. 설치되지 않았거나 Sahkarmi가 찾지 못합니다. 설치한 다음 “다시 확인”을 누르세요.",
    mcpxDiag_exited: "서버가 시작하자마자 멈췄습니다. 서버가 출력한 내용은 아래에 있습니다.",
    mcpxDiag_firstRunTimeout:
      "처음 실행이라 아직 다운로드 중이었을 수 있습니다. 조금 더 기다리며 다시 시도하세요.",
    mcpxDiag_longPath:
      "파일 경로가 Windows 허용 길이(260자)를 넘었습니다. 이제 Sahkarmi가 더 짧은 폴더에 설치하니 “다시 설치”를 누르세요. 또는 Windows 긴 경로를 켜세요.",
    mcpxDiag_moduleMissing:
      "서버는 시작했지만 필요한 부분이 없습니다(설치되지 않았거나 잘못된 폴더에서 시작됨).",
    mcpxDiag_noReply:
      "프로그램은 시작했지만 MCP 서버처럼 응답하지 않았습니다. MCP 서버가 아니거나 무언가를 기다리고 있을 수 있습니다.",
    mcpxDiag_notMcp:
      "이 프로그램은 MCP 서버가 아니라 웹 앱이나 API입니다. 응답하는 대신 웹 주소를 열었습니다. 대신 스킬로 사용하세요.",
    mcpxDiag_pathNotFound: "설정에 있는 폴더나 파일이 없습니다. 서버를 편집하세요.",
    mcpxDiag_portInUse:
      "서버가 이미 사용 중인 네트워크 포트를 열려고 합니다. 보통 다른 복사본이 실행 중이라서입니다. 공유를 켜서 하나만 실행되게 하세요.",
    mcpxDiag_pythonVersion: "다른 Python 버전이 필요합니다(3.11이 가장 안전합니다).",
    mcpxDiag_stdoutNoise:
      "서버가 MCP 메시지가 와야 할 곳에 일반 텍스트를 출력합니다. --quiet 또는 stdio 옵션을 찾아보거나 제작자에게 알려 주세요.",
    mcpxDiag_storeStub:
      "Windows가 Python 대신 Microsoft Store를 열었습니다. 실제 Python이 설치되어 있지 않습니다.",
    mcpxDiag_unknown: "문제가 생겼습니다. 서버가 출력한 내용은 아래에 있습니다.",
    mcpxDownload: "다운로드",
    mcpxEvidence: "Sahkarmi가 판단한 근거",
    mcpxFix_edit: "서버 편집",
    mcpxFix_installNode: "Node.js 설치해 줘",
    mcpxFix_installPython: "Python 3.11 설치해 줘",
    mcpxFix_installUv: "uv 설치해 줘",
    mcpxFix_recheck: "다시 확인",
    mcpxFix_reinstall: "다시 설치",
    mcpxFix_retryLong: "다시 시도 (더 오래 기다림)",
    mcpxFix_shared: "모두를 위해 하나만 실행",
    mcpxFix_skillRoute: "다른 방법으로 사용",
    mcpxFolder: "폴더",
    mcpxGetIt: "다운로드 페이지",
    mcpxGetPexels: "무료 Pexels 키 받기",
    mcpxHeavy:
      "용량이 큰 서버입니다(영상, 음성 또는 AI 라이브러리). 한 번에 하나만 실행하세요. 메모리가 8 GB인 컴퓨터는 느려질 수 있습니다.",
    mcpxHeavyServer:
      "이 서버는 큰 라이브러리를 불러옵니다. 채팅마다 따로 시작하지 않도록 공유를 켜세요.",
    mcpxInstallDone: "설치했습니다. 아래 목록에서 테스트 결과를 확인한 다음 켜세요.",
    mcpxInstallFailed: "설치가 멈췄습니다: {reason}",
    mcpxInstallForMe: "설치해 줘",
    mcpxInstalling: "설치하는 중… 몇 분 걸릴 수 있습니다.",
    mcpxInstallLog: "자세히 보기",
    mcpxKeep: "내 것 유지",
    mcpxKindBuild: "MCP 서버이지만 먼저 소스에서 설치해야 합니다.",
    mcpxKindHttp: "호스팅된 MCP 서버(웹 주소)입니다.",
    mcpxKindNotMcp: "MCP 서버가 아닙니다.",
    mcpxKindStdio: "MCP 서버입니다. 동료가 이 도구를 쓸 수 있습니다.",
    mcpxKindUnknown: "Sahkarmi가 무엇인지 알아내지 못했습니다.",
    mcpxLastChecked: "확인: {time}",
    mcpxNeeds: "이 컴퓨터에 필요한 것: {tools}",
    mcpxNeedsTest: "새 서버: “서버 테스트”를 누르세요. 테스트를 통과하면 켤 수 있습니다.",
    mcpxNotMcpApi: "내 컴퓨터에서 자체 작은 웹 서버(API)를 실행합니다.",
    mcpxNotMcpCli: "명령을 입력해서 실행하는 프로그램(명령줄 도구)입니다.",
    mcpxNotMcpWebapp: "웹 브라우저에서 열리는 앱입니다.",
    mcpxNotMcpWhy:
      "동료가 이것을 MCP 도구로 연결할 수 없고, MCP 서버로 추가해도 실패할 뿐입니다. Sahkarmi가 대신 설치하고, 동료에게 실행 방법을 알려 주는 스킬을 써 줄 수 있습니다. 실행할 때마다 내가 승인합니다.",
    mcpxOptional: "선택",
    mcpxPinned: "확인된 버전: {commit}.",
    mcpxProblemMissingCommand:
      "Windows가 이 컴퓨터에서 “{command}”을(를) 찾지 못해 동료가 이 서버의 도구를 쓸 수 없습니다. 설치하거나, 서버를 편집해 전체 경로를 쓴 다음 “다시 확인”을 누르세요.",
    mcpxProblemMissingEnv: "이 서버에는 {name}이(가) 필요합니다. 서버를 편집해서 추가하세요.",
    mcpxProblemMissingFile:
      "“{path}” 파일이 없습니다. 폴더를 확인하거나 먼저 서버를 다운로드하세요.",
    mcpxProblemMissingFolder:
      "“{path}” 폴더가 없습니다. 서버를 편집해서 서버가 실제로 있는 폴더를 쓰세요.",
    mcpxProblemPlaceholder:
      "템플릿입니다. “{token}”을(를) 실제 값(예: 서버가 있는 폴더)으로 바꾼 다음 켜세요.",
    mcpxProblemPlaceholderKey:
      "템플릿입니다. {key}이(가) 아직 “{token}”입니다. 서버를 편집해서 실제 값을 넣으세요.",
    mcpxProblemStoreStub:
      "“{command}”은(는) Microsoft Store 바로 가기일 뿐 실제 Python이 아닙니다. Python 3.11을 설치한 다음 “다시 확인”을 누르세요.",
    mcpxRecheck: "다시 확인",
    mcpxRecheckHint:
      "방금 무언가를 설치했나요? “다시 확인”을 누르면 Sahkarmi가 다시 찾습니다. 다시 시작할 필요 없습니다.",
    mcpxReplace: "바꾸기",
    mcpxRequired: "필수",
    mcpxShared: "공유: 모든 동료를 위해 한 번만 시작 (메모리 절약, 쉬면 멈춤)",
    mcpxShowDetails: "서버가 출력한 내용",
    mcpxSize: "약 {min}~{max}",
    mcpxSizeUnknown: "크기 알 수 없음",
    mcpxSkillDone: "완료. “{name}” 스킬은 설정 › 스킬에 있습니다.",
    mcpxSkillIntro:
      "이 프로젝트는 MCP 서버가 아니라 일반 프로그램입니다. Sahkarmi가 전용 폴더에 설치하고 짧은 스킬을 써 두면, 동료가 대신 실행해 줍니다(실행할 때마다 내가 승인).",
    mcpxSkillKeys:
      "첫 영상 전에 무료 Pexels 키(스톡 영상)와 대본을 쓸 AI(내 키 또는 무료 AI)가 필요합니다. 음성은 무료입니다.",
    mcpxSkillOutput:
      "완성된 영상은 MoneyPrinterTurbo 폴더에 저장됩니다. “폴더에서 보기”를 눌러 여세요.",
    mcpxSkillTitle: "“{name}”을(를) 스킬로 사용",
    mcpxSomeCoworkers: "동료 {count}명",
    mcpxSource: "출처",
    mcpxStep_build: "빌드하기",
    mcpxStep_clone: "확인된 버전의 코드 다운로드",
    mcpxStep_dockerPull: "Docker 이미지 다운로드",
    mcpxStep_downloadNode: "Sahkarmi 도구 폴더에 Node.js(포터블) 다운로드",
    mcpxStep_downloadUv: "Sahkarmi 도구 폴더에 uv(Python 패키지 관리자) 다운로드",
    mcpxStep_npm: "Node.js 패키지를 전용 폴더에 설치",
    mcpxStep_pip: "패키지 설치 (확인된 버전)",
    mcpxStep_pythonInstall: "전용 Python 복사본 받기 (시스템은 바뀌지 않음)",
    mcpxStep_save: "서버 저장 (꺼진 상태)",
    mcpxStep_skill: "동료에게 사용법을 알려 주는 Sahkarmi 스킬 추가",
    mcpxStep_test: "테스트: 연결하고 도구 목록 보기",
    mcpxStep_venv: "전용 Python 환경 만들기",
    mcpxStep_verify: "프로그램이 시작되는지 확인",
    mcpxTest: "서버 테스트",
    mcpxTestFailed: "테스트 실패: {reason}",
    mcpxTesting: "테스트 중… 처음에는 다운로드 때문에 최대 1분 걸릴 수 있습니다.",
    mcpxTestOk: "작동함: 도구 {count}개 ({names}).",
    mcpxTestOkNone: "시작은 되지만 제공하는 도구가 없습니다.",
    mcpxTools: "도구",
    mcpxUnknownHint:
      "MCP 설정, 패키지 파일, MCP 코드를 찾지 못했습니다. README에 MCP JSON이 있다면 위 상자에 붙여 넣으세요.",
    mcpxUseAsSkill: "스킬로 사용",
    checkBrowser: "브라우저 지켜보기",
    checkBrowserHint:
      "채팅 위쪽의 “브라우저”를 눌러 동료를 지켜보세요. “직접 하기”를 누르면 직접 쓸 수 있습니다.",
    checkProvider: "AI 연결하기",
    checkProviderAction: "연결",
    checkProviderHint: "동료가 생각하고 답하려면 AI가 필요합니다.",
    checkTask: "첫 작업 시작하기",
    checkTaskAction: "작업 시작",
    checkTaskHint: "채팅 상자에 필요한 일을 입력하고 “보내기”를 누르세요.",
    checkTools: "스킬이나 도구 추가하기",
    checkToolsAction: "스킬 열기",
    checkToolsHint:
      "스킬은 동료가 따르는 단계입니다. MCP 서버는 GitHub처럼 동료가 쓸 수 있는 도구를 연결합니다.",
    checkWorkflow: "루틴 다시 쓰기",
    checkWorkflowAction: "루틴 열기",
    checkWorkflowHint: "루틴은 같은 단계를 다시 실행합니다. 저장해 둔 루틴을 가져와서 다시 쓰세요.",
    crewPickerLabel: "3D 로봇",
    crewPickRobot: "{name} 로봇 사용",
    helpAAddNow:
      "네. 입력하고 “지금 이 작업에 추가”를 누르세요. 동료가 새 지시를 받아 같은 작업을 이어 갑니다. 처음부터 다시 하지 않습니다. 지금 작업이 끝난 뒤에 하게 하려면 “보내기”를 누르세요.",
    helpAApprovals:
      "무언가를 보내거나, 게시하거나, 결제하거나, 삭제하거나, 컴퓨터를 바꾸기 전에 동료가 먼저 물어봅니다. “이번만 허용”은 그 한 가지 동작만 허락하고, “허용 안 함”은 멈춥니다. 여기서나 Telegram에서 답할 수 있습니다.",
    helpAContact:
      "시도한 내용과 스크린샷을 sahkarmi.site@gmail.com으로 보내 주세요. “둘러보기”를 눌러 짧은 안내를 볼 수도 있습니다.",
    helpADescribe:
      "네. 루틴에서 “설명하기”를 누르고 무엇을, 언제, 누가 할지 말해 주세요. CEO가 단계를 짜면 내가 확인하고 “저장”을 누릅니다. 그 전에는 아무것도 실행되지 않습니다.",
    helpAFirstTask:
      "왼쪽에서 동료를 고르고, 아래 상자에 필요한 일을 쉬운 말로 입력한 뒤 Enter를 누르세요. 답변, 단계, 파일이 채팅에 나옵니다. 클립으로 파일을 추가하고, 마이크로 말할 수 있습니다.",
    helpAFree:
      "네. 로그인 없이 무료 모델로 시작하세요. 더 좋은 답을 원하면 설정 › AI 및 모델에서 내 Claude, ChatGPT 또는 Gemini 계정으로 로그인하세요. 그때는 내 요금제의 한도가 적용됩니다.",
    helpAInterrupted:
      "앱이 닫히는 등의 이유로 작업이 끝나기 전에 멈췄습니다. 그 메시지에서 “보내기”를 다시 눌러 한 번 더 보내세요.",
    helpAllDone: "주요 기능을 모두 써 봤습니다. 필요할 때 도움말은 여기 있습니다.",
    helpAModels:
      "이것저것 써 보는 동안은 무료 모델로 충분합니다. 더 좋은 답을 원하면 설정 › AI 및 모델을 열고 로그인하세요. 동료마다 채팅 위 메뉴에서 다른 AI를 쓸 수 있습니다.",
    helpAPhone:
      "네, 두 가지 무료 방법이 있고 둘 다 설정 › 휴대폰에 있습니다. 같은 Wi-Fi 또는 Tailscale: 휴대폰의 비공개 페이지에서 요청을 허용하고, 채팅하고, 루틴을 실행합니다. 무료 Tailscale 앱과 QR 코드로 한 번만 설정하면 됩니다. Telegram: “승인” 또는 “거절”을 누르거나 /pending을 보내세요. 어느 방법이든 컴퓨터에서 Sahkarmi가 실행 중이어야 합니다(트레이에 있어도 됩니다).",
    helpAPickModel:
      "메시지 상자 아래에서 이 채팅의 AI와 노력 수준을 고르세요. 낮음은 작은 작업에 빠릅니다. 높음이나 최대는 더 오래 생각해서 큰 작업을 더 잘하지만, 시간이 더 걸리고 한도를 더 씁니다. 선택은 이 채팅에 유지됩니다.",
    helpAPrivacy:
      "내 컴퓨터에 있습니다. 채팅, 파일, 메모리, 지식은 여기에 남습니다. 메시지는 그 동료에게 고른 AI에게만 갑니다.",
    helpAReadyMade:
      "네. 루틴에서 “준비된 것”을 누르면 주간 세금 점검, 결제 알림, 월요일 매출 보고서 같은 흔한 업무 10가지가 있습니다. “사용하기”를 누르고, 원하는 대로 바꾼 뒤 저장하세요.",
    helpARerun:
      "아니요. 루틴을 열고 지난 실행에서 그 단계를 찾아 “여기서부터 다시 실행”을 누르세요. 그 단계와 이후 단계만 다시 실행되고, 앞의 결과와 승인은 그대로 씁니다.",
    helpARoutine:
      "루틴은 스스로 돌아가는 일입니다. 단계 목록이 있고, 각 단계는 동료 한 명이 맡아 결과를 다음으로 넘깁니다. “지금 실행”으로 돌리거나 매주 월요일 오전 9시처럼 일정을 정하세요.",
    helpASteps:
      "동료가 작업 수행: 동료가 일을 합니다. 예 / 아니요 확인: 동료가 질문에 답하고, ‘아니요’면 루틴을 멈추거나 건너뜁니다. 먼저 물어보기: 내 승인을 기다립니다. 결과 보내기: 결과를 파일이나 내 Telegram으로 보냅니다.",
    helpASwitchAccount:
      "설정 › AI 및 모델을 열고 ChatGPT나 Claude 옆의 “연결 해제”를 누른 다음, “연결”을 눌러 다른 계정으로 로그인하세요. 동료, 채팅, 파일은 그대로입니다. 참고: ChatGPT 로그인은 이 컴퓨터의 Codex 앱과 공유됩니다.",
    helpATeamProject:
      "“팀 프로젝트”를 열고 목표를 한두 줄로 쓴 다음(예: 디왈리 할인 게시물, 가격표, 고객용 WhatsApp 메시지 만들기) “프로젝트 시작”을 누르세요. 팀장이 단계를 계획하고 일의 종류마다 동료를 붙이면, 동료들이 함께 일합니다. 단계마다 볼 수 있고, 일시 중지하거나 멈출 수 있으며, 끝나면 보고서 하나를 받습니다.",
    helpAVoice:
      "네. 마이크를 누르고 “말할 언어”에서 언어를 고르세요. 처음에는 Sahkarmi가 그 언어를 한 번 다운로드할지 묻습니다(그 뒤에는 인터넷 없이 작동). 말하고, 글자를 확인한 다음 보내세요.",
    helpClose: "도움말 닫기",
    helpDone: "완료",
    helpGettingStarted: "시작하기",
    helpGroupConnect: "휴대폰, 브라우저, 도구",
    helpGroupFix: "문제가 생겼을 때",
    helpGroupRoutines: "루틴 (자동 작업)",
    helpGroupSafety: "승인과 개인정보",
    helpGroupStart: "처음 시작",
    helpGroupTeam: "내 팀",
    helpHideChecklist: "숨기기",
    helpNoResults:
      "“{query}”에 맞는 답이 없습니다. 더 쉬운 단어로 찾아보거나 sahkarmi.site@gmail.com으로 메일을 보내 주세요.",
    helpOptional: "선택",
    helpQAddNow: "동료가 일하는 중에 지시를 추가할 수 있나요?",
    helpQApprovals: "동료가 왜 행동하기 전에 물어보나요?",
    helpQAssign: "앱이나 도구를 누가 쓸지 어떻게 정하나요?",
    helpQBrowser: "동료는 웹사이트를 어떻게 쓰나요?",
    helpQCeo: "CEO는 일을 어떻게 나누나요?",
    helpQContact: "아직 도움이 필요해요.",
    helpQCrew: "동료에게 3D 얼굴을 어떻게 주나요?",
    helpQDeleteWorkspace: "작업 공간은 어떻게 삭제하나요?",
    helpQDescribe: "Sahkarmi가 루틴을 대신 만들어 줄 수 있나요?",
    helpQErrors: "무언가 실패했어요. 어떻게 하나요?",
    helpQFirstTask: "동료에게 작업을 어떻게 맡기나요?",
    helpQFree: "Sahkarmi는 정말 무료인가요?",
    helpQInterrupted: "메시지에 ‘중단됨’이라고 나와요. 어떻게 하나요?",
    helpQMcp: "도구 서버(MCP)는 어떻게 추가하나요?",
    helpQModels: "어떤 AI를 골라야 하나요?",
    helpQPickModel: "AI와 생각하는 정도는 어떻게 고르나요?",
    helpQPrivacy: "채팅과 파일은 어디에 보관되나요?",
    helpQPublishing: "소셜 미디어 게시는 어떻게 안전하게 지켜지나요?",
    helpQReadyMade: "준비된 루틴이 있나요?",
    helpQRerun: "한 단계가 실패했어요. 처음부터 다시 해야 하나요?",
    helpQRoutine: "루틴이 뭔가요?",
    helpQSlow: "컴퓨터가 느려요. Sahkarmi를 제한할 수 있나요?",
    helpQSteps: "단계 종류는 각각 무엇을 하나요?",
    helpQSwitchAccount: "다른 ChatGPT나 Claude 계정은 어떻게 쓰나요?",
    helpQTeamProject: "큰 일을 팀 전체에게 맡기려면 어떻게 하나요?",
    helpQTelegram: "휴대폰에서 Sahkarmi를 쓸 수 있나요?",
    helpQVoice: "벵골어나 힌디어로 말해도 되나요?",
    helpReset: "안내 초기화",
    helpResetCancel: "취소",
    helpResetConfirm: "환영 카드와 체크리스트를 다시 보여 줄까요?",
    helpResetDone: "완료. 빈 채팅에 환영 카드가 나옵니다.",
    helpResetYes: "네, 초기화",
    helpSearch: "도움말 검색",
    helpShowAll: "모두 보기 ({count})",
    helpShowChecklist: "보기",
    helpShowFewer: "적게 보기",
    helpShowMeAround: "둘러보기",
    helpTeamTitle: "내 팀",
    helpThisScreen: "이 화면 안내",
    helpTipAssign:
      "누가 무엇을 쓰는지: 설정 › 배정에는 모든 API, 앱, 스킬, MCP 서버와 누가 가졌는지, 바로 쓸 수 있는지 또는 무엇이 빠졌는지가 나옵니다. “배정”을 눌러 모두에게, 작업 공간에, 또는 고른 동료에게 주세요.",
    helpTipBrowser:
      "브라우저: 동료마다 자기 브라우저와 로그인이 있으니, 사이트가 필요한 동료 안에서 한 번씩 로그인하세요. 한동안 안 쓴 페이지는 앱을 가볍게 하려고 잠들고, 열면 로그인된 채로 깨어납니다.",
    helpTipCeo:
      "CEO: 왼쪽 위 작업 공간 메뉴를 열고 “팀 및 CEO”를 골라 동료를 지정하세요. 작업을 주면 일을 나눠 주고, 결과를 모아 내게 보고합니다. 승인은 내가 체크한 종류만 24시간 동안 대신 결정합니다.",
    helpTipCrew:
      "3D 로봇: 동료의 설정을 열고 사진을 눌러 로봇을 고르세요. 동료가 일하는 동안 로봇이 움직입니다. 빈 채팅에서 로봇을 누르면 그 동료에게 줍니다.",
    helpTipDeleteWorkspace:
      "작업 공간 삭제: “팀 및 CEO”에서 동료를 옮길지 함께 삭제할지 고른 뒤 확인하세요. 동료가 저장한 파일은 컴퓨터에 남습니다.",
    helpTipErrors:
      "무언가 실패하면, 무슨 일이 있었고 다음에 무엇을 할지 메시지가 쉬운 말로 알려 줍니다. 예: 앱 다시 연결하기, 나중에 다시 시도하기.",
    helpTipMcp:
      "도구 서버: 설정 › MCP 서버에서 추가하고 “서버 테스트”를 누르세요. 테스트를 통과해야 켜집니다. 작업 중 서버가 고장 나면 Sahkarmi가 잠시 빼 두고, 어떤 서버인지 알려 준 뒤 메시지를 다시 보냅니다.",
    helpTipMemory:
      "메모리 제한: 설정 › 기능 › 메모리 제한. Sahkarmi가 쓸 RAM 양을 정하세요. 미리 경고하고, 지금 속도로 언제 제한에 닿을지 보여 주며, 새 백그라운드 작업을 기다리게 해서 컴퓨터를 빠르게 유지합니다. 이미 실행 중인 일은 멈추지 않습니다.",
    helpTipPublishing:
      "게시: 동료가 Facebook, Instagram, LinkedIn에 처음 게시할 때 로그인된 계정을 내가 승인합니다. 그 뒤로는 다른 계정이 로그인되어 있거나 계정을 확인할 수 없으면 멈춥니다. 연결된 계정은 “팀 및 CEO”에서 지울 수 있습니다.",
    helpTipsHint: "기능을 처음 만날 때 짧은 팁이 나옵니다. 팁마다 한 번만 나옵니다.",
    helpTipsLabel: "기능 옆 팁",
    helpTipTelegram:
      "Telegram: 설정 › 휴대폰에서 연결한 뒤, 요청에서 “승인” 또는 “거절”을 누르거나 /pending을 보내 대기 중인 것을 보세요. 컴퓨터에서 Sahkarmi가 열려 있어야 합니다. 봇에게 /ceo라고 보내면 채팅이 CEO에게 갑니다.",
    helpTopicsTitle: "자주 묻는 질문",
    screenActivity: "권한 규칙이 막았거나, 물어봤거나, 허용한 동작입니다. 비밀 정보는 지워집니다.",
    screenApprovals:
      "동료가 결제, 전송, 게시, 제출하기 전에 여기서 묻습니다. 여기나 Telegram에서 결정하면, 결정마다 누가 했는지 표시됩니다.",
    screenBusiness: "이번 달 주문 40건처럼 내가 정한 목표와 얼마나 가까워졌는지.",
    screenCoworker: "아래 상자에 작업을 입력하세요. 답변, 단계, 파일이 이 채팅에 나옵니다.",
    screenFiles: "모든 동료가 읽고 쓸 수 있는 폴더 하나입니다. 공유할 파일을 여기에 두세요.",
    screenKnowledge:
      "PDF, Word, Excel, PowerPoint, 텍스트 파일을 이 컴퓨터에서 읽습니다. 동료가 검색하고 페이지를 인용합니다. 선택: 의미로 찾기용 작은 모델 하나를 다운로드하세요.",
    screenMarketplace: "준비된 동료와 스킬입니다. 추가하면 역할이 이미 정해져 있습니다.",
    screenMemory: "가격이나 일하는 방식처럼 동료가 항상 기억해야 할 사실입니다.",
    screenOrchestrator: "큰 목표 하나를 동료 팀에게 맡기세요. 함께 일을 나눕니다.",
    screenRoutines:
      "루틴은 여러 동료에 걸친 단계를 순서대로 실행합니다. 저장해 둔 루틴을 가져와 다시 쓰세요.",
    screenSchedules:
      "매일 보고서처럼 나중에 실행하거나 반복하도록 정한 작업입니다. 켜고 끌 수 있습니다.",
    screenSettings:
      "AI를 연결하고, 스킬과 도구를 추가하고, 배정에서 동료에게 주고, 기능에서 메모리 제한을 정하고, 언어와 권한을 바꿉니다.",
    screenTasks: "모든 동료의 최근 작업입니다. 어떤 동료에게든 새 일을 부탁할 수도 있습니다.",
    screenUsage: "동료가 각 AI의 한도를 얼마나 썼는지.",
    tipApproval:
      "동료가 행동하기 전에 묻고 있습니다. “이번만 허용”은 이 한 가지만 하게 하고, “허용 안 함”은 멈춥니다. 내가 고를 때까지 아무 일도 일어나지 않습니다.",
    tipChatFollowUp:
      "마음에 안 드나요? “더 짧게” 또는 “다른 언어로 써 줘”처럼 편하게 답하세요. 동료가 같은 작업을 이어 갑니다.",
    tipGotIt: "확인",
    tipKnowledge:
      "가격표, 정책, 메모를 여기에 추가하세요. 동료가 이를 바탕으로 답하고 어느 파일에서 나왔는지 보여 줍니다.",
    tipMarketplace:
      "내 일에 맞는 동료를 고르고 “추가”를 누르세요. 바로 쓸 수 있게 팀에 합류하고, 언제든 바꿀 수 있습니다.",
    tipModels:
      "무엇을 고를지 모르겠나요? 무료 모델은 로그인 없이 됩니다. 더 좋은 답을 원하면 나중에 내 Claude, ChatGPT 또는 Gemini로 로그인하세요.",
    tipRoutineEditor:
      "각 단계는 동료 한 명에게 가고 결과를 다음 단계로 넘깁니다. 보내기, 게시, 결제 전에는 “먼저 물어보기”를 넣으세요. “저장”하기 전에는 아무것도 실행되지 않습니다.",
    tipRoutineRun:
      "모든 실행이 여기에 나옵니다. 한 단계가 잘못됐다면 그 단계에서 “여기서부터 다시 실행”을 누르세요. 앞 단계는 다시 하지 않습니다.",
    tipRoutinesStart:
      "루틴이 처음인가요? “준비된 것”을 눌러 완성된 루틴에서 시작하거나, “설명하기”를 눌러 원하는 것을 편하게 말해 보세요.",
    tipSchedules:
      "작업이 저절로 반복되게 하세요. 동료를 고르고, 작업을 쓰고, 시간을 정하세요. 그때 Sahkarmi가 열려 있어야 합니다.",
    tipTurnOff: "팁 끄기",
    tourApprovalsBody: "결제, 전송, 게시 전에 동료가 여기서 내 확인을 받습니다.",
    tourApprovalsTitle: "내 확인이 필요한 것 보기",
    tourBack: "뒤로",
    tourBrowserBody:
      "이 동료의 브라우저를 열어 쓰는 웹사이트를 보고, 대신 로그인하거나 직접 할 수 있습니다.",
    tourBrowserTitle: "동료가 일하는 모습 보기",
    tourComposerBody: "필요한 일을 입력하고 “보내기”를 누르세요. 동료가 일을 시작합니다.",
    tourComposerTitle: "여기서 작업 시작",
    tourFinish: "마치기",
    tourNext: "다음",
    tourSkip: "건너뛰기",
    tourStep: "{total}단계 중 {current}단계",
    usageAskNo: "괜찮아요",
    usageAskTitle: "Sahkarmi 사용자 수 세기를 도와주실래요?",
    usageAskYes: "네, 세어 주세요",
    usageCountHelp:
      "하루 한 번 Sahkarmi가 이 설치본용으로 만든 무작위 숫자, 앱 버전, 설치 방법, 시간대를 보냅니다. 이름, 채팅, 파일, 계정은 절대 보내지 않습니다. 언제든 끌 수 있습니다.",
    usageCountLabel: "일일 사용자로 세기",
    usageCountSaveFailed: "이 선택을 저장하지 못했습니다. 잠시 후 다시 시도하세요.",
    welcomeBody: "AI 동료가 정보를 다루고, 도구를 쓰고, 작업을 자동화하도록 도와줍니다.",
    welcomeConnect: "AI 연결하기",
    welcomeExplore: "기능 둘러보기",
    welcomeNeedsProvider: "AI 동료를 쓰려면 AI를 연결하세요.",
    welcomeNotNow: "나중에",
    welcomeStart: "작업 시작",
    welcomeTitle: "Sahkarmi에 오신 것을 환영합니다",
  },
  nl: {
    engineAutoTurnsHint:
      "Sahkarmi beslist telkens als een collega begint: zoveel als het vrije geheugen van deze computer toelaat, met 1,5 GB vrij voor het systeem en je apps. Er werkt er altijd minstens één.",
    engineAutoTurnsLabel: "Automatisch: volg vrij geheugen",
    engineCheckHint:
      "Draait na elke taak in de gedeelde map, alleen zoals je machtigingsregels toestaan. Laat leeg om over te slaan.",
    engineCheckLabel: "Controlecommando (softwareprojecten, optioneel)",
    engineCheckPlaceholder: "Bijvoorbeeld: npm test",
    engineDismiss: "Sluiten",
    engineInterruptedBody:
      "Sahkarmi werd gesloten (of de AI stopte) terwijl {name} hieraan werkte.",
    engineInterruptedTitle: "Deze taak werd onderbroken voordat ze klaar was",
    engineMaxTurnsHint:
      "De anderen wachten op hun beurt en beginnen zodra er een klaar is. Zet het lager op een trage computer of een met 8 GB geheugen.",
    engineMaxTurnsLabel: "Collega's die tegelijk werken",
    enginePlannedByCeo: "Gepland door {name}",
    enginePlannedByTemplate: "Standaardplan",
    engineReplanned: "Plan {count} keer teruggestuurd naar de CEO om te verbeteren",
    engineReviewTitle: "Tweede mening",
    engineRunAgain: "Opnieuw uitvoeren",
    engineSaved: "Opgeslagen",
    engineSettingsTitle: "Hoeveel van deze computer collega's mogen gebruiken",
    engineUnverifiedHint:
      "Sahkarmi kon dit resultaat niet zelf controleren: het antwoord noemt geen bestanden om te bekijken.",
    engineVerdictFailed: "Controle mislukt",
    engineVerdictPassed: "Gecontroleerd",
    engineVerdictUnverified: "Niet gecontroleerd",
    engineWatchdogHint:
      "Een collega die zo lang niets schrijft en niets doet, wordt gestopt, tenzij hij op je goedkeuring wacht.",
    engineWatchdogLabel: "Stop een collega die geen voortgang maakt na (minuten)",
    maxStepsHint:
      "Claude pauzeert na zoveel stappen, zodat hij zich niet eindeloos herhaalt; vraag hem dan door te gaan. Zet het hoger voor lange taken.",
    maxStepsLabel: "Maximaal aantal stappen voordat Claude pauzeert",
    memoryAutomatic: "Automatisch",
    memoryAutomaticHint:
      "Geen app-limiet: Sahkarmi let alleen op het vrije geheugen van deze computer.",
    memoryCustomLabel: "Eigen limiet (GB)",
    memoryForecast:
      "Bij de huidige groei (+{rate} MB per minuut) is de limiet over ongeveer {minutes} minuten bereikt.",
    memoryIntro:
      "Hoeveel RAM Sahkarmi en de collegaprogramma's die het start samen mogen gebruiken. Werk dat al loopt wordt nooit gestopt vanwege geheugen; nieuw achtergrondwerk wacht en ongebruikte programma's sluiten om ruimte te maken.",
    memoryLevelOk: "Binnen de limiet",
    memoryLevelOver: "Op de limiet: achtergrondwerk wacht",
    memoryLevelWarn: "Bijna op de limiet: geheugen besparen",
    memoryLimitTitle: "Geheugenlimiet",
    memoryMeasuring: "Meten…",
    memoryPcLow: "Deze computer heeft weinig vrij geheugen",
    memoryProcesses: "{count} programma's",
    memoryRecommended: "Aanbevolen voor deze computer: {limit}",
    memoryUseSuggestion: "Aanbeveling gebruiken",
    memoryUsing: "Sahkarmi gebruikt {used} van {limit}",
    memoryUsingNoLimit: "Sahkarmi gebruikt {used} · deze computer heeft {free} vrij van {total}",
    memoryWarnHint: "Vanaf hier sluiten ongebruikte collegaprogramma's en wacht achtergrondwerk.",
    memoryWarnLabel: "Waarschuwen en geheugen besparen vanaf (% van de limiet)",
    memoryWhere: "Waar het geheugen naartoe gaat",
    meterCpu: "Processor {percent}%",
    meterPages: "{count} browserpagina's actief",
    performanceByCoworker: "Per collega",
    performanceByModel: "Per model",
    performanceDone: "Klaar",
    performanceEmpty: "Nog geen afgeronde antwoorden vastgelegd.",
    performanceFailed: "Mislukt",
    performanceHide: "Prestaties verbergen",
    performanceIntro:
      "Hoe antwoorden van collega's op deze computer verliepen: tijd, gebruikte stappen en uitkomst. Alleen op deze computer bewaard; er wordt niets verstuurd.",
    performanceMedian: "Gebruikelijke tijd",
    performanceRecent: "Recente antwoorden",
    performanceRefresh: "Vernieuwen",
    performanceShow: "Prestaties tonen",
    performanceTitle: "Prestaties",
    performanceTools: "Stappen per antwoord",
    performanceTurns: "Antwoorden",
    teamCancel: "Annuleren",
    teamCopied: "Gekopieerd",
    teamCopyReport: "Rapport kopiëren",
    teamEffortHint:
      "Meer inzet betekent langer nadenken en beter werk, maar het kost meer tijd en meer van je limiet.",
    teamEffortLabel: "Inzet",
    teamLead: "Teamleider: {name}",
    teamLogTitle: "Wat er gebeurde",
    teamMembersTitle: "Wie eraan werkt",
    teamModelHint:
      "De teamleider en nieuwe collega's in het team gebruiken deze AI. Collega's die je al hebt houden hun eigen AI. Kies voor grote doelen een betaalde AI: gratis AI's stoppen als hun daglimiet op is.",
    teamModelLabel: "AI-model van het team",
    teamNeedsYou: "Het team wacht op jouw OK voordat het verder kan:",
    teamOpenToDecide: "Openen en beslissen",
    teamPause: "Pauzeren",
    teamPlanning: "{name} leest je doel en plant de stappen…",
    teamReportTitle: "Eindrapport",
    teamResult: "Wat ze opleverden",
    teamResume: "Hervatten",
    teamRunsTitle: "Je projecten",
    teamStartFailed: "Het project kon niet starten: {reason}",
    teamStarting: "Starten…",
    teamStatusBlocked: "Geblokkeerd",
    teamStatusCompleted: "Klaar",
    teamStatusFailed: "Mislukt",
    teamStatusIdle: "Gereed",
    teamStatusPaused: "Gepauzeerd",
    teamStatusPending: "Wacht",
    teamStatusPlanning: "Plannen",
    teamStatusRepairing: "Herstellen",
    teamStatusRunning: "Aan het werk",
    teamStatusWaiting: "Wacht",
    teamStepsTitle: "Stappen",
    teamWaiting:
      "Wacht op jouw OK voor “{title}”. Beslis in het scherm Goedkeuringen of in Telegram; daarna gaat het project vanzelf verder.",
    intelAccuracy: "Voorspellingen vergeleken met wat er gebeurde: tot nu toe {scored}.",
    intelAddNote: "Notitie toevoegen",
    intelAdvice: "advies",
    intelAnalyse: "Plan controleren",
    intelApplied: "toegepast",
    intelAskButton: "Collega's rangschikken",
    intelAskHint:
      "Beschrijf een taak. Sahkarmi rangschikt de collega's in deze werkruimte op hun resultaten bij dat soort werk. Alleen advies: er wordt niets verstuurd.",
    intelAskPlaceholder: "Bijvoorbeeld: Maak het maandelijkse verkooprapport",
    intelAskTitle: "Wie moet dit doen?",
    intelBad: "Niet goed",
    intelBottlenecks: "Waar werk vastloopt (30 dagen)",
    intelCancel: "Annuleren",
    intelColCoworker: "Collega",
    intelColFailed: "Mislukt",
    intelColKind: "Soort werk",
    intelColScore: "Score",
    intelColSuccess: "Gelukt",
    intelColTasks: "Taken",
    intelColTime: "Gebruikelijke tijd",
    intelColVerified: "Gecontroleerd",
    intelColWait: "Wachttijd",
    intelConfidence: "Zekerheid: {level}",
    intelControlsHint:
      "Zet je Inzichten uit in Instellingen › Functies, dan stopt het direct. Je kunt ook de faalvoorspelling terugzetten naar een eerdere versie, of alles vergeten wat in deze werkruimte is geleerd.",
    intelControlsTitle: "Leren ongedaan maken",
    intelCritical: "langste keten",
    intelDecisionsEmpty: "Nog geen beslissingen. Teamprojecten maken ze aan.",
    intelDecisionsTitle: "Beslissingen",
    intelDelete: "Verwijderen",
    intelDurationError: "Tijdsschattingen zaten bij {count} taken meestal zo'n {percent}% ernaast.",
    intelEdit: "Corrigeren",
    intelExclude: "Weglaten",
    intelFailureRisk: "Kans op mislukken: {percent}%",
    intelForecastTitle: "Voorspelling",
    intelGood: "Goed",
    intelGradeFailed: "Mislukt",
    intelGradeInconclusive: "Niet te controleren",
    intelGradePartial: "Deels gecontroleerd",
    intelGradeRunning: "Bezig",
    intelGrades:
      "Gecontroleerd {verified} · deels {partial} · mislukt {failed} · niet te controleren {inconclusive}",
    intelGradeVerified: "Gecontroleerd",
    intelInclude: "Weer meetellen",
    intelIssues: "Gevonden problemen",
    intelKindOfWork: "Soort werk: {category}",
    intelLastError: "Laatste probleem: {error}",
    intelLearnable:
      "{labelled} van {finished} afgeronde werkstukken leren iets ({feedback} met jouw 👍/👎, {excluded} weggelaten).",
    intelLoading: "Laden…",
    intelMemory:
      "Geheugen: {free} MB vrij van {total} MB ({pressure}). Een zware beurt van een collega heeft ongeveer {heavy} MB nodig.",
    intelModeAdaptive: "Leert en past aan",
    intelModeHintAdaptive:
      "Teamprojecten kunnen een taak geven aan een collega met duidelijk betere resultaten, andere collega's proeftaken geven als de vaste collega dat soort werk slecht doet, een verdwenen collega vervangen, en een taak stoppen die twee keer op dezelfde manier mislukt. Elke beslissing staat hieronder.",
    intelModeHintObserve:
      "Sahkarmi legt afgerond werk vast, leert ervan en geeft advies. Het verandert niets. Aanpassende teamprojecten zet je aan in Instellingen › Functies.",
    intelModeHintOff:
      "Er wordt niets vastgelegd. Zet “Inzichten: leren van afgerond werk” aan in Instellingen › Functies.",
    intelModelNotUseful:
      "Niet in gebruik: na {updates} voorbeelden voorspelt het nog niet beter dan het gewone gemiddelde. De eigen resultaten van elke collega worden gebruikt.",
    intelModelNotYet:
      "Aan het leren: tot nu toe {updates} voorbeelden. Het wordt pas gebruikt na 30 voorbeelden en alleen als het beter is dan het gewone faalpercentage.",
    intelModelTitle: "Faalvoorspelling",
    intelModelUseful:
      "In gebruik: geleerd van {updates} voorbeelden. Het voorspelt beter dan het gewone gemiddelde.",
    intelModeObserve: "Kijkt mee",
    intelModeOff: "Uit",
    intelNoErrors: "Geen herhaalde fouten.",
    intelNoIssues: "Geen problemen gevonden.",
    intelNoOverload: "Geen enkele collega is overbelast.",
    intelNoteFact: "Feit",
    intelNotePlaceholder: "bijv. Emma doet al het btw-werk",
    intelNotePreference: "Voorkeur",
    intelNotesEmpty: "Nog geen notities.",
    intelNotesHint:
      "Korte notities uit afgerond werk. De eigen woorden van een collega zijn gemarkeerd als onbetrouwbaar en worden nooit voor beslissingen gebruikt. Corrigeer of verwijder elke notitie.",
    intelNotesTitle: "Notities en lessen",
    intelPick: "Keuze: {name}",
    intelPlanSummary:
      "{steps} stappen in {layers} fasen, tot {parallel} tegelijk. Verwachte resterende tijd: {time}. Kans dat elke resterende stap lukt: {chance}%.",
    intelPredictedVsActual: "Voorspeld {predicted}% risico · duurde {took} (geschat {estimated})",
    intelQueueRow: "{name}: {queued} wachtend, ongeveer {wait} om weg te werken",
    intelRecentEmpty: "Nog niets vastgelegd. Afgerond werk van collega's verschijnt hier.",
    intelRecentTitle: "Recent werk en het bewijs",
    intelRecorded: "Werk vastgelegd",
    intelRecordEmpty: "Nog geen afgerond werk vastgelegd in deze werkruimte.",
    intelRecordTitle: "Resultaten per soort werk",
    intelRefresh: "Vernieuwen",
    intelRepeatedErrors: "Herhaalde fouten (14 dagen)",
    intelReset: "Alles vergeten wat geleerd is",
    intelResetConfirm:
      "Alle gegevens, notities, beslissingen en de faalvoorspelling van deze werkruimte verwijderen? Chats en bestanden blijven staan. Dit kan niet ongedaan worden gemaakt.",
    intelResourcesHint:
      "Gemeten op deze computer, niet geschat. Processortijd kan ander werk van hetzelfde moment bevatten.",
    intelResourcesTitle: "Wat het kost",
    intelResourcesTotals:
      "{ops} acties, {ms} ms in totaal, {cpu} ms processortijd. Sahkarmi gebruikt {rss} MB computergeheugen. Opgeslagen gegevens: {db}.",
    intelRollback: "Terug naar versie",
    intelRollbackNone: "Nog geen eerdere versies.",
    intelRoutingTitle: "Wie welke taak krijgt in een teamproject",
    intelRunsEmpty: "Nog geen teamprojecten.",
    intelRunsHint:
      "Controleert het plan van een teamproject: volgorde, de langste keten van stappen, verwachte tijd, risico's en problemen zoals lussen of twee taken die naar één bestand schrijven.",
    intelRunsTitle: "Plancontrole teamproject",
    intelRuntimes: "Sahkarmi en zijn AI-tools nu",
    intelSave: "Opslaan",
    intelSimilar: "Vergelijkbaar eerder werk",
    intelSourceEstimate: "schatting",
    intelSourceHistory: "gemeten",
    intelSourceModel: "model",
    intelStatusTitle: "Wat het weet",
    intelStorage: "{outcomes} gegevens, {experiences} notities, {size} op schijf.",
    intelSuggestions: "Voorgestelde wijzigingen",
    intelTypicalTime: "Gebruikelijke tijd: {median} (traag: {slow})",
    mcpxAdapter: "Koppel de web-API",
    mcpxAdapterAdd: "Adapter toevoegen (uit)",
    mcpxAdapterNote:
      "Sahkarmi schrijft een kleine MCP-adapter die de web-API van dit project alleen op deze computer aanroept (127.0.0.1). Start eerst zelf de eigen server van het project; druk daarna op Server testen.",
    mcpxAddCandidate: "Toevoegen",
    mcpxAddedOff:
      "Een nieuwe server blijft uit tot Server testen slaagt. Sahkarmi voert de test direct na het toevoegen uit.",
    mcpxAllCoworkers: "Alle collega's",
    mcpxApprove: "Goedkeuren en installeren",
    mcpxApproveNote:
      "Alleen deze stappen worden uitgevoerd, in deze volgorde. Er wordt niets uit de README gekopieerd en niets buiten deze map en de toolsmap van Sahkarmi verandert.",
    mcpxApproveTitle: "Deze installatie goedkeuren?",
    mcpxCandidateTemplate: "Nog een sjabloon ({tokens}): vul deze in.",
    mcpxChooseCoworkers: "Welke collega's deze server krijgen",
    mcpxChooseWay: "Kies hoe je het uitvoert",
    mcpxConflict: "{names} bestaat al. Vervangen door de geplakte versie?",
    mcpxCoworkers: "Collega's",
    mcpxCwd: "Startmap (optioneel)",
    mcpxDiag_auth:
      "De server zegt dat de sleutel of token ontbreekt of fout is. Bewerk de server en controleer het.",
    mcpxDiag_buildTools:
      "Er zijn bouwtools nodig (C++- of Rust-compilers) die Sahkarmi niet installeert. Kies een kant-en-klaar pakket of een andere server.",
    mcpxDiag_commandNotFound:
      "Het programma kon niet starten: het is niet geïnstalleerd of Sahkarmi kan het niet vinden. Installeer het en druk dan op Opnieuw controleren.",
    mcpxDiag_exited: "De server stopte direct na het starten. Wat hij liet zien staat hieronder.",
    mcpxDiag_firstRunTimeout:
      "Hij was waarschijnlijk nog aan het downloaden bij de eerste keer. Probeer opnieuw en wacht wat langer.",
    mcpxDiag_longPath:
      "Een bestandspad werd langer dan Windows toestaat (260 tekens). Sahkarmi installeert nu in een kortere map: druk op Opnieuw installeren. Of zet lange paden in Windows aan.",
    mcpxDiag_moduleMissing:
      "De server startte, maar onderdelen ontbreken (niet geïnstalleerd, of gestart in de verkeerde map).",
    mcpxDiag_noReply:
      "Het programma startte maar antwoordde nooit als een MCP-server. Misschien is het er geen, of wacht het op iets.",
    mcpxDiag_notMcp:
      "Dit programma is een webapp of API, geen MCP-server: het opende een webadres in plaats van te antwoorden. Gebruik het liever als vaardigheid.",
    mcpxDiag_pathNotFound: "Een map of bestand in de instellingen bestaat niet. Bewerk de server.",
    mcpxDiag_portInUse:
      "De server probeert een netwerkpoort te openen die al bezet is, vaak omdat er al een kopie draait. Zet Gedeeld aan zodat er maar één kopie draait.",
    mcpxDiag_pythonVersion: "Er is een andere Python-versie nodig (3.11 is het veiligst).",
    mcpxDiag_stdoutNoise:
      "De server toont gewone tekst waar MCP-berichten horen. Zoek naar een --quiet- of stdio-optie, of meld het aan de maker.",
    mcpxDiag_storeStub:
      "Windows opende de Microsoft Store in plaats van Python: er is geen echte Python geïnstalleerd.",
    mcpxDiag_unknown: "Er ging iets mis. Wat de server liet zien staat hieronder.",
    mcpxDownload: "Downloaden",
    mcpxEvidence: "Hoe Sahkarmi dit weet",
    mcpxFix_edit: "Server bewerken",
    mcpxFix_installNode: "Installeer Node.js voor mij",
    mcpxFix_installPython: "Installeer Python 3.11 voor mij",
    mcpxFix_installUv: "Installeer uv voor mij",
    mcpxFix_recheck: "Opnieuw controleren",
    mcpxFix_reinstall: "Opnieuw installeren",
    mcpxFix_retryLong: "Opnieuw proberen (langer wachten)",
    mcpxFix_shared: "Eén kopie voor iedereen",
    mcpxFix_skillRoute: "Op een andere manier gebruiken",
    mcpxFolder: "Map",
    mcpxGetIt: "Downloadpagina",
    mcpxGetPexels: "Gratis Pexels-sleutel aanvragen",
    mcpxHeavy:
      "Deze is groot (video-, spraak- of AI-bibliotheken). Draai één kopie tegelijk: het kan een computer met 8 GB geheugen vertragen.",
    mcpxHeavyServer:
      "Deze server laadt grote bibliotheken. Zet Gedeeld aan zodat hij niet per chat opnieuw start.",
    mcpxInstallDone:
      "Geïnstalleerd. Bekijk de testuitslag in de lijst hieronder en zet hem dan aan.",
    mcpxInstallFailed: "De installatie stopte: {reason}",
    mcpxInstallForMe: "Installeer voor mij",
    mcpxInstalling: "Installeren… dit kan een paar minuten duren.",
    mcpxInstallLog: "Details tonen",
    mcpxKeep: "De mijne houden",
    mcpxKindBuild:
      "Het is een MCP-server, maar hij moet eerst vanuit de broncode worden geïnstalleerd.",
    mcpxKindHttp: "Het is een gehoste MCP-server (een webadres).",
    mcpxKindNotMcp: "Dit is geen MCP-server.",
    mcpxKindStdio: "Het is een MCP-server: collega's kunnen de tools ervan gebruiken.",
    mcpxKindUnknown: "Sahkarmi kon niet zien wat dit is.",
    mcpxLastChecked: "Gecontroleerd {time}",
    mcpxNeeds: "Deze computer heeft nodig: {tools}",
    mcpxNeedsTest:
      "Nieuwe server: druk op Server testen. Je kunt hem aanzetten zodra de test slaagt.",
    mcpxNotMcpApi: "Het draait een eigen kleine webserver (een API) op je computer.",
    mcpxNotMcpCli:
      "Het is een programma dat je met getypte commando's bedient (een opdrachtregeltool).",
    mcpxNotMcpWebapp: "Het is een app die in je webbrowser opent.",
    mcpxNotMcpWhy:
      "Collega's kunnen het niet als MCP-tools inpluggen, en het toevoegen als MCP-server zou alleen mislukken. Sahkarmi kan het voor je installeren en een vaardigheid schrijven die collega's vertelt hoe ze het gebruiken. Jij keurt elke uitvoering goed.",
    mcpxOptional: "optioneel",
    mcpxPinned: "Gecontroleerde versie: {commit}.",
    mcpxProblemMissingCommand:
      "Windows kan “{command}” niet vinden op deze computer, dus collega's krijgen de tools van deze server niet. Installeer het, of bewerk de server en gebruik het volledige pad, en druk dan op Opnieuw controleren.",
    mcpxProblemMissingEnv: "Deze server heeft {name} nodig. Bewerk de server en voeg het toe.",
    mcpxProblemMissingFile:
      "Het bestand “{path}” bestaat niet. Controleer de map, of download eerst de server.",
    mcpxProblemMissingFolder:
      "De map “{path}” bestaat niet. Bewerk de server en gebruik de map waar de server echt staat.",
    mcpxProblemPlaceholder:
      "Dit is een sjabloon: vervang “{token}” door de echte waarde (bijvoorbeeld de map waarin de server staat) en zet hem dan aan.",
    mcpxProblemPlaceholderKey:
      "Dit is een sjabloon: bij {key} staat nog “{token}”. Bewerk de server en vul de echte waarde in.",
    mcpxProblemStoreStub:
      "“{command}” is alleen de snelkoppeling naar de Microsoft Store, geen echte Python. Installeer Python 3.11 en druk dan op Opnieuw controleren.",
    mcpxRecheck: "Opnieuw controleren",
    mcpxRecheckHint:
      "Net iets geïnstalleerd? Druk op Opnieuw controleren: Sahkarmi zoekt het opnieuw, zonder herstart.",
    mcpxReplace: "Vervangen",
    mcpxRequired: "vereist",
    mcpxShared:
      "Gedeeld: één keer starten voor alle collega's (bespaart geheugen; stopt als hij niet gebruikt wordt)",
    mcpxShowDetails: "Wat de server liet zien",
    mcpxSize: "Ongeveer {min} tot {max}",
    mcpxSizeUnknown: "Grootte onbekend",
    mcpxSkillDone: "Klaar. De vaardigheid “{name}” staat in Instellingen › Vaardigheden.",
    mcpxSkillIntro:
      "Dit project is een gewoon programma, geen MCP-server. Sahkarmi kan het in een eigen map installeren en een korte vaardigheid schrijven, zodat je collega's het voor je uitvoeren (jij keurt elke uitvoering goed).",
    mcpxSkillKeys:
      "Voor de eerste video is een gratis Pexels-sleutel nodig (stockbeelden) en een AI om het script te schrijven (je eigen sleutel of een gratis AI). De stem is gratis.",
    mcpxSkillOutput:
      "Afgeronde video's worden opgeslagen in de map MoneyPrinterTurbo. Druk op Toon in map om die te openen.",
    mcpxSkillTitle: "“{name}” als vaardigheid gebruiken",
    mcpxSomeCoworkers: "{count} collega's",
    mcpxSource: "Bron",
    mcpxStep_build: "Bouwen",
    mcpxStep_clone: "De code downloaden in de gecontroleerde versie",
    mcpxStep_dockerPull: "De Docker-image downloaden",
    mcpxStep_downloadNode: "Node.js (draagbaar) downloaden naar de toolsmap van Sahkarmi",
    mcpxStep_downloadUv: "uv (Python-pakketbeheer) downloaden naar de toolsmap van Sahkarmi",
    mcpxStep_npm: "Het Node.js-pakket in een eigen map installeren",
    mcpxStep_pip: "Het pakket installeren (gecontroleerde versie)",
    mcpxStep_pythonInstall: "Een eigen kopie van Python ophalen (verandert je systeem niet)",
    mcpxStep_save: "De server opslaan (uitgeschakeld)",
    mcpxStep_skill: "Een Sahkarmi-vaardigheid toevoegen die collega's vertelt hoe ze het gebruiken",
    mcpxStep_test: "Testen: verbinden en de tools opsommen",
    mcpxStep_venv: "Een aparte Python-omgeving ervoor maken",
    mcpxStep_verify: "Controleren of het programma start",
    mcpxTest: "Server testen",
    mcpxTestFailed: "Test mislukt: {reason}",
    mcpxTesting: "Testen… de eerste keer kan tot een minuut duren omdat er gedownload wordt.",
    mcpxTestOk: "Werkt: {count} tools ({names}).",
    mcpxTestOkNone: "Hij start, maar biedt geen tools.",
    mcpxTools: "Tools",
    mcpxUnknownHint:
      "Geen MCP-instellingen, pakketbestand of MCP-code gevonden. Staat er MCP-JSON in de README, plak die dan in het vak hierboven.",
    mcpxUseAsSkill: "Als vaardigheid gebruiken",
    checkBrowser: "Bekijk de browser",
    checkBrowserHint:
      "Klik bovenaan een chat op Browser om je collega te volgen. Klik op Overnemen om hem zelf te gebruiken.",
    checkProvider: "Koppel een AI",
    checkProviderAction: "Verbinden",
    checkProviderHint: "Je collega's hebben een AI nodig om te denken en te antwoorden.",
    checkTask: "Begin je eerste taak",
    checkTaskAction: "Taak starten",
    checkTaskHint: "Typ in het chatvak wat je nodig hebt en druk op Versturen.",
    checkTools: "Vaardigheden of tools toevoegen",
    checkToolsAction: "Vaardigheden openen",
    checkToolsHint:
      "Vaardigheden zijn stappen die een collega volgt. MCP-servers koppelen tools die je collega kan gebruiken, zoals GitHub.",
    checkWorkflow: "Een routine hergebruiken",
    checkWorkflowAction: "Routines openen",
    checkWorkflowHint:
      "Een routine voert dezelfde stappen opnieuw uit. Importeer een opgeslagen routine om die te hergebruiken.",
    crewPickerLabel: "3D-robot",
    crewPickRobot: "De robot {name} gebruiken",
    helpAAddNow:
      "Ja. Typ het en druk op Nu aan deze taak toevoegen. De collega neemt je nieuwe instructie mee en gaat door met dezelfde taak; hij begint niet opnieuw. Druk in plaats daarvan op Versturen als het moet wachten tot de huidige taak klaar is.",
    helpAApprovals:
      "Voor alles wat iets verstuurt, plaatst, betaalt, verwijdert of je computer verandert, vraagt een collega het eerst aan jou. “Eén keer toestaan” staat alleen die ene actie toe; “Niet toestaan” stopt hem. Je kunt hier antwoorden of via Telegram.",
    helpAContact:
      "Mail ons op sahkarmi.site@gmail.com met wat je hebt geprobeerd en een schermafbeelding. Je kunt ook op Rondleiding drukken voor een korte tour.",
    helpADescribe:
      "Ja. Druk in Routines op Beschrijf het en vertel wat er moet gebeuren, wanneer en door wie. Je CEO maakt een opzet van de stappen; jij controleert ze en drukt op Opslaan. Daarvoor wordt niets uitgevoerd.",
    helpAFirstTask:
      "Kies links een collega, typ in gewone woorden wat je nodig hebt in het vak onderaan en druk op Enter. Antwoorden, stappen en bestanden verschijnen in de chat. Gebruik de paperclip om een bestand toe te voegen en de microfoon om te spreken.",
    helpAFree:
      "Ja. Begin met het gratis model, zonder inloggen. Voor sterkere antwoorden log je in met je eigen Claude-, ChatGPT- of Gemini-account in Instellingen › AI en modellen; daar gelden de limieten van je abonnement.",
    helpAInterrupted:
      "De taak stopte voordat ze klaar was, bijvoorbeeld omdat de app werd gesloten. Druk bij dat bericht opnieuw op Versturen om het nog eens te sturen.",
    helpAllDone:
      "Je hebt de belangrijkste functies geprobeerd. De hulp blijft hier als je die nodig hebt.",
    helpAModels:
      "Houd het gratis model terwijl je dingen uitprobeert. Wil je betere antwoorden, open dan Instellingen › AI en modellen en log in. Elke collega kan een andere AI gebruiken via het menu boven zijn chat.",
    helpAPhone:
      "Ja, op twee gratis manieren, allebei in Instellingen › Telefoon. Hetzelfde wifi of Tailscale: keur verzoeken goed, chat en voer routines uit vanaf een privépagina op je telefoon; stel het één keer in met de gratis Tailscale-app en een QR-code. Telegram: tik op Goedkeuren of Afwijzen, of stuur /pending. Hoe dan ook moet Sahkarmi op je computer draaien (in het systeemvak is genoeg).",
    helpAPickModel:
      "Kies onder het berichtvak de AI voor deze chat en de inzet. Laag is snel voor kleine taken. Hoog of Max denkt langer na en levert beter werk bij grote taken, maar kost meer tijd en meer van je limiet. Je keuze blijft bewaard voor deze chat.",
    helpAPrivacy:
      "Op je computer. Je chats, bestanden, geheugen en kennis blijven hier. Een bericht gaat alleen naar de AI die je voor die collega hebt gekozen.",
    helpAReadyMade:
      "Ja. Druk in Routines op Kant-en-klaar voor 10 veelvoorkomende zakelijke taken, zoals een wekelijkse belastingcontrole, betalingsherinneringen en een verkooprapport op maandag. Druk op Deze gebruiken, pas aan wat je wilt en sla op.",
    helpARerun:
      "Nee. Open de routine, zoek de stap in de laatste uitvoering en druk op Vanaf hier opnieuw. Die stap en de stappen erna worden opnieuw uitgevoerd; eerdere resultaten en goedkeuringen worden hergebruikt.",
    helpARoutine:
      "Een routine is werk dat vanzelf loopt: een lijst stappen, elk gedaan door één collega, waarbij het resultaat naar de volgende gaat. Start hem met Nu uitvoeren of volgens een planning, bijvoorbeeld elke maandag om 9 uur.",
    helpASteps:
      "Collega doet een taak: een collega doet het werk. Ja / nee-check: een collega beantwoordt een vraag, en Nee stopt de routine of springt vooruit. Eerst vragen: wacht op jouw goedkeuring. Resultaat versturen: zet het resultaat in een bestand of op je Telegram.",
    helpASwitchAccount:
      "Open Instellingen › AI en modellen, druk op Loskoppelen naast ChatGPT of Claude, druk dan op Verbinden en log in met het andere account. Je collega's, chats en bestanden blijven zoals ze zijn. Let op: de ChatGPT-login wordt gedeeld met de Codex-app op deze computer.",
    helpATeamProject:
      "Open Teamproject, schrijf het doel in een of twee regels (bijvoorbeeld: maak een post met een Diwali-aanbieding, een prijslijst en een WhatsApp-bericht voor klanten) en druk op Project starten. Een teamleider plant de stappen, voegt een collega toe voor elk soort werk, en ze werken naast elkaar. Je ziet elke stap, kunt pauzeren of stoppen, en krijgt aan het eind één rapport.",
    helpAVoice:
      "Ja. Druk op de microfoon en kies de taal bij Ik spreek in. De eerste keer vraagt Sahkarmi om die taal één keer te downloaden (daarna werkt het zonder internet). Spreek, controleer de woorden en verstuur.",
    helpClose: "Hulp sluiten",
    helpDone: "Klaar",
    helpGettingStarted: "Aan de slag",
    helpGroupConnect: "Telefoon, browser en tools",
    helpGroupFix: "Als er iets misgaat",
    helpGroupRoutines: "Routines (automatisch werk)",
    helpGroupSafety: "Goedkeuringen en privacy",
    helpGroupStart: "Beginnen",
    helpGroupTeam: "Je team",
    helpHideChecklist: "Verbergen",
    helpNoResults:
      "Geen antwoord gevonden voor “{query}”. Probeer een eenvoudiger woord, of mail ons op sahkarmi.site@gmail.com.",
    helpOptional: "Optioneel",
    helpQAddNow: "Kan ik een instructie toevoegen terwijl een collega werkt?",
    helpQApprovals: "Waarom vraagt een collega het mij voordat hij iets doet?",
    helpQAssign: "Hoe kies ik wie een app of tool mag gebruiken?",
    helpQBrowser: "Hoe gebruiken collega's websites?",
    helpQCeo: "Hoe verdeelt de CEO het werk?",
    helpQContact: "Ik heb nog steeds hulp nodig.",
    helpQCrew: "Hoe geef ik een collega een 3D-gezicht?",
    helpQDeleteWorkspace: "Hoe verwijder ik een werkruimte?",
    helpQDescribe: "Kan Sahkarmi een routine voor mij maken?",
    helpQErrors: "Er is iets mislukt. Wat moet ik doen?",
    helpQFirstTask: "Hoe geef ik een collega een taak?",
    helpQFree: "Is Sahkarmi echt gratis?",
    helpQInterrupted: "Mijn bericht zegt Onderbroken. Wat nu?",
    helpQMcp: "Hoe voeg ik een toolserver (MCP) toe?",
    helpQModels: "Welke AI moet ik kiezen?",
    helpQPickModel: "Hoe kies ik de AI en hoe hard die nadenkt?",
    helpQPrivacy: "Waar worden mijn chats en bestanden bewaard?",
    helpQPublishing: "Hoe blijft posten op sociale media veilig?",
    helpQReadyMade: "Zijn er kant-en-klare routines?",
    helpQRerun: "Eén stap is mislukt. Moet ik opnieuw beginnen?",
    helpQRoutine: "Wat is een routine?",
    helpQSlow: "Mijn computer voelt traag. Kan ik Sahkarmi beperken?",
    helpQSteps: "Wat doen de soorten stappen?",
    helpQSwitchAccount: "Hoe gebruik ik een ander ChatGPT- of Claude-account?",
    helpQTeamProject: "Hoe laat ik een heel team een grote taak doen?",
    helpQTelegram: "Kan ik Sahkarmi vanaf mijn telefoon gebruiken?",
    helpQVoice: "Kan ik in het Bengaals of Hindi spreken?",
    helpReset: "Uitleg opnieuw tonen",
    helpResetCancel: "Annuleren",
    helpResetConfirm: "De welkomstkaart en checklist opnieuw tonen?",
    helpResetDone: "Klaar. De welkomstkaart verschijnt in een lege chat.",
    helpResetYes: "Ja, opnieuw tonen",
    helpSearch: "Zoeken in hulp",
    helpShowAll: "Alles tonen ({count})",
    helpShowChecklist: "Tonen",
    helpShowFewer: "Minder tonen",
    helpShowMeAround: "Rondleiding",
    helpTeamTitle: "Je team",
    helpThisScreen: "Over dit scherm",
    helpTipAssign:
      "Wie wat mag gebruiken: Instellingen › Toewijzingen toont elke API, app, vaardigheid en MCP-server, wie die heeft, en of die klaar is voor gebruik of wat er ontbreekt. Druk op Toewijzen om het aan iedereen, een werkruimte of gekozen collega's te geven.",
    helpTipBrowser:
      "Browser: elke collega heeft een eigen browser en eigen logins, dus log één keer in bij elke collega die een site nodig heeft. Pagina's die een tijdje niet gebruikt zijn, slapen om de app licht te houden; ze worden wakker als je ze opent, nog steeds ingelogd.",
    helpTipCeo:
      "CEO: open linksboven het werkruimtemenu, kies Team en CEO en kies een collega. Geef die een taak; hij verdeelt het werk, verzamelt de resultaten en rapporteert aan jou. Hij beslist alleen over goedkeuringen van de soorten die je aanvinkt, en dat 24 uur lang.",
    helpTipCrew:
      "3D-robots: open de instellingen van een collega, druk op de afbeelding en kies een robot. Die beweegt terwijl de collega werkt. Druk in een lege chat op een robot om hem aan die collega te geven.",
    helpTipDeleteWorkspace:
      "Werkruimte verwijderen: kies in Team en CEO of je de collega's verplaatst of ook verwijdert, en bevestig. Bestanden die ze hebben opgeslagen blijven op je computer.",
    helpTipErrors:
      "Als iets mislukt, zegt het bericht in gewone woorden wat er gebeurde en wat je nu kunt doen, bijvoorbeeld een app opnieuw koppelen of het later nog eens proberen.",
    helpTipMcp:
      "Toolservers: voeg er een toe in Instellingen › MCP-servers en druk op Server testen; hij gaat pas aan als de test slaagt. Gaat een server mis tijdens een taak, dan laat Sahkarmi hem even weg, vertelt je welke het is en stuurt je bericht opnieuw.",
    helpTipMemory:
      "Geheugenlimiet: Instellingen › Functies › Geheugenlimiet. Kies hoeveel RAM Sahkarmi mag gebruiken. Het waarschuwt vroeg, laat zien wanneer de limiet in het huidige tempo bereikt wordt, en laat nieuw achtergrondwerk wachten zodat je computer snel blijft. Werk dat al loopt wordt nooit gestopt.",
    helpTipPublishing:
      "Posten: de eerste keer dat een collega iets op Facebook, Instagram of LinkedIn plaatst, keur je het account goed waarop hij is ingelogd. Daarna stopt hij als er een ander account is ingelogd of het account niet bevestigd kan worden. Een gekoppeld account verwijder je in Team en CEO.",
    helpTipsHint:
      "Een korte tip de eerste keer dat je bij een functie komt. Elke tip verschijnt één keer.",
    helpTipsLabel: "Tips bij functies",
    helpTipTelegram:
      "Telegram: tik na het koppelen in Instellingen › Telefoon op Goedkeuren of Afwijzen bij een verzoek, of stuur /pending om te zien wat er wacht. Sahkarmi moet open zijn op je computer. Stuur je de bot /ceo, dan gaat je chat naar de CEO.",
    helpTopicsTitle: "Vragen en antwoorden",
    screenActivity:
      "Acties die je machtigingsregels hebben geblokkeerd, nagevraagd of toegestaan. Geheimen zijn verwijderd.",
    screenApprovals:
      "Collega's vragen het hier voordat ze betalen, versturen, posten of indienen. Jij beslist, hier of via Telegram, en bij elke beslissing staat wie die nam.",
    screenBusiness:
      "Doelen die je stelt, zoals 40 bestellingen deze maand, en hoe dichtbij je bent.",
    screenCoworker:
      "Typ een taak in het vak hieronder. Antwoorden, stappen en bestanden verschijnen in deze chat.",
    screenFiles:
      "Eén map die elke collega kan lezen en schrijven. Zet hier bestanden neer om ze te delen.",
    screenKnowledge:
      "Je pdf-, Word-, Excel-, PowerPoint- en tekstbestanden, gelezen op deze computer. Collega's doorzoeken ze en noemen de pagina. Optioneel: download één klein model om op betekenis te zoeken.",
    screenMarketplace:
      "Kant-en-klare collega's en vaardigheden. Voeg er een toe en de rol is al ingesteld.",
    screenMemory:
      "Feiten die je collega's altijd moeten onthouden, zoals prijzen of hoe je werk graag gedaan ziet.",
    screenOrchestrator: "Geef één groot doel aan een team van collega's. Zij verdelen het werk.",
    screenRoutines:
      "Een routine voert stappen over collega's heen in volgorde uit. Importeer een opgeslagen routine om die te hergebruiken.",
    screenSchedules:
      "Taken die later of steeds opnieuw moeten lopen, zoals een dagrapport. Zet ze aan of uit.",
    screenSettings:
      "Koppel een AI, voeg vaardigheden en tools toe, geef ze aan collega's in Toewijzingen, stel de geheugenlimiet in bij Functies, en wijzig taal en machtigingen.",
    screenTasks: "Recent werk van elke collega. Je kunt ook elke collega om iets nieuws vragen.",
    screenUsage: "Hoeveel van de limiet van elke AI je collega's hebben gebruikt.",
    tipApproval:
      "Je collega vraagt het eerst voordat hij iets doet. “Eén keer toestaan” laat hem alleen dit ene ding doen; “Niet toestaan” stopt het. Er gebeurt niets tot jij kiest.",
    tipChatFollowUp:
      "Niet helemaal goed? Antwoord gewoon in je eigen woorden, zoals “maak het korter” of “schrijf het in een andere taal”. Je collega werkt verder aan dezelfde taak.",
    tipGotIt: "Begrepen",
    tipKnowledge:
      "Zet hier je prijslijst, regels of notities neer. Collega's antwoorden daaruit en laten zien uit welk bestand het antwoord komt.",
    tipMarketplace:
      "Kies een collega die bij je werk past en druk op Toevoegen. Hij komt klaar voor gebruik in je team, en je kunt hem altijd aanpassen.",
    tipModels:
      "Weet je niet wat je moet kiezen? Het gratis model werkt zonder inloggen. Log later in met je eigen Claude, ChatGPT of Gemini voor sterkere antwoorden.",
    tipRoutineEditor:
      "Elke stap gaat naar één collega en geeft het resultaat door aan de volgende. Zet “Eerst vragen” vóór alles wat iets verstuurt, post of betaalt. Er wordt niets uitgevoerd tot je op Opslaan drukt.",
    tipRoutineRun:
      "Elke uitvoering staat hier. Ging één stap mis, druk dan bij die stap op Vanaf hier opnieuw; de stappen ervoor worden niet opnieuw gedaan.",
    tipRoutinesStart:
      "Nieuw met routines? Druk op Kant-en-klaar om met een afgewerkte te beginnen, of op Beschrijf het en zeg in je eigen woorden wat je wilt.",
    tipSchedules:
      "Laat een taak vanzelf herhalen: kies een collega, schrijf de taak en kies wanneer. Sahkarmi moet op dat moment open zijn.",
    tipTurnOff: "Tips uitzetten",
    tourApprovalsBody: "Voordat een collega betaalt, verstuurt of post, vraagt hij hier jouw OK.",
    tourApprovalsTitle: "Bekijk wat jou nodig heeft",
    tourBack: "Terug",
    tourBrowserBody:
      "Open de eigen browser van deze collega om de websites te zien die hij gebruikt, voor hem in te loggen of het over te nemen.",
    tourBrowserTitle: "Kijk hoe je collega werkt",
    tourComposerBody:
      "Typ wat je nodig hebt en druk op Versturen. Je collega gaat ermee aan de slag.",
    tourComposerTitle: "Begin hier een taak",
    tourFinish: "Afronden",
    tourNext: "Volgende",
    tourSkip: "Overslaan",
    tourStep: "Stap {current} van {total}",
    usageAskNo: "Nee, bedankt",
    usageAskTitle: "Help je ons Sahkarmi-gebruikers te tellen?",
    usageAskYes: "Ja, tel mij mee",
    usageCountHelp:
      "Eén keer per dag stuurt Sahkarmi een willekeurig nummer dat voor deze kopie is gemaakt, de appversie, hoe de app is geïnstalleerd en je tijdzone. Nooit je naam, chats, bestanden of accounts. Je kunt het altijd uitzetten.",
    usageCountLabel: "Tel mij mee als dagelijkse gebruiker",
    usageCountSaveFailed: "Deze keuze kon niet worden opgeslagen. Probeer het zo opnieuw.",
    welcomeBody:
      "Je AI-collega's helpen je met informatie werken, tools gebruiken en taken automatiseren.",
    welcomeConnect: "Koppel een AI",
    welcomeExplore: "Functies verkennen",
    welcomeNeedsProvider: "Koppel een AI om je AI-collega te gaan gebruiken.",
    welcomeNotNow: "Niet nu",
    welcomeStart: "Taak starten",
    welcomeTitle: "Welkom bij Sahkarmi",
  },
  pl: {
    engineAutoTurnsHint:
      "Sahkarmi decyduje przy każdym starcie współpracownika: tylu, ilu zmieści wolna pamięć tego komputera, zostawiając 1,5 GB dla systemu i Twoich aplikacji. Co najmniej jeden zawsze pracuje.",
    engineAutoTurnsLabel: "Auto: według wolnej pamięci",
    engineCheckHint:
      "Uruchamia się w folderze wspólnym po każdym zadaniu, tylko na ile pozwalają Twoje reguły uprawnień. Zostaw puste, aby pominąć.",
    engineCheckLabel: "Polecenie sprawdzające (projekty programistyczne, opcjonalne)",
    engineCheckPlaceholder: "Na przykład: npm test",
    engineDismiss: "Odrzuć",
    engineInterruptedBody:
      "Sahkarmi zostało zamknięte (albo AI się zatrzymała), gdy {name} nad tym pracował.",
    engineInterruptedTitle: "To zadanie przerwano przed końcem",
    engineMaxTurnsHint:
      "Pozostali czekają na swoją kolej i ruszają, gdy ktoś skończy. Zmniejsz na wolnym komputerze lub z 8 GB pamięci.",
    engineMaxTurnsLabel: "Współpracownicy pracujący jednocześnie",
    enginePlannedByCeo: "Zaplanował(a): {name}",
    enginePlannedByTemplate: "Plan standardowy",
    engineReplanned: "Plan odesłany do CEO do poprawy {count} razy",
    engineReviewTitle: "Druga opinia",
    engineRunAgain: "Uruchom ponownie",
    engineSaved: "Zapisano",
    engineSettingsTitle: "Ile tego komputera mogą używać współpracownicy",
    engineUnverifiedHint:
      "Sahkarmi nie mogło samo sprawdzić tego wyniku: odpowiedź nie wskazuje plików do obejrzenia.",
    engineVerdictFailed: "Sprawdzenie nieudane",
    engineVerdictPassed: "Sprawdzone",
    engineVerdictUnverified: "Niesprawdzone",
    engineWatchdogHint:
      "Współpracownik, który przez tyle czasu nic nie pisze i nic nie robi, zostaje zatrzymany, chyba że czeka na Twoje zatwierdzenie.",
    engineWatchdogLabel: "Zatrzymaj współpracownika bez postępu po (minuty)",
    maxStepsHint:
      "Claude robi pauzę po tylu krokach, żeby nie powtarzał się bez końca; poproś go, by kontynuował. Zwiększ przy długich zadaniach.",
    maxStepsLabel: "Maksymalna liczba kroków przed pauzą Claude",
    memoryAutomatic: "Automatycznie",
    memoryAutomaticHint:
      "Bez limitu aplikacji: Sahkarmi tylko pilnuje wolnej pamięci tego komputera.",
    memoryCustomLabel: "Własny limit (GB)",
    memoryForecast:
      "Przy obecnym wzroście (+{rate} MB na minutę) limit zostanie osiągnięty za około {minutes} min.",
    memoryIntro:
      "Ile RAM-u mogą łącznie używać Sahkarmi i uruchomione przez nie programy współpracowników. Trwająca praca nigdy nie jest zatrzymywana z powodu pamięci; nowa praca w tle czeka, a bezczynne programy się zamykają, by zrobić miejsce.",
    memoryLevelOk: "W limicie",
    memoryLevelOver: "Na limicie: praca w tle czeka",
    memoryLevelWarn: "Blisko limitu: oszczędzanie pamięci",
    memoryLimitTitle: "Limit pamięci",
    memoryMeasuring: "Mierzenie…",
    memoryPcLow: "Temu komputerowi brakuje wolnej pamięci",
    memoryProcesses: "Programy: {count}",
    memoryRecommended: "Sugerowane dla tego komputera: {limit}",
    memoryUseSuggestion: "Użyj sugestii",
    memoryUsing: "Sahkarmi używa {used} z {limit}",
    memoryUsingNoLimit: "Sahkarmi używa {used} · ten komputer ma wolne {free} z {total}",
    memoryWarnHint:
      "Od tego poziomu bezczynne programy współpracowników się zamykają, a praca w tle czeka.",
    memoryWarnLabel: "Ostrzegaj i oszczędzaj pamięć od (% limitu)",
    memoryWhere: "Na co idzie pamięć",
    meterCpu: "Procesor {percent}%",
    meterPages: "Aktywne strony przeglądarki: {count}",
    performanceByCoworker: "Według współpracownika",
    performanceByModel: "Według modelu",
    performanceDone: "Gotowe",
    performanceEmpty: "Brak zapisanych zakończonych odpowiedzi.",
    performanceFailed: "Nieudane",
    performanceHide: "Ukryj wydajność",
    performanceIntro:
      "Jak szły odpowiedzi współpracowników na tym komputerze: czas, użyte kroki i wynik. Zapisane tylko na tym komputerze; nic nie jest wysyłane.",
    performanceMedian: "Typowy czas",
    performanceRecent: "Ostatnie odpowiedzi",
    performanceRefresh: "Odśwież",
    performanceShow: "Pokaż wydajność",
    performanceTitle: "Wydajność",
    performanceTools: "Kroki na odpowiedź",
    performanceTurns: "Odpowiedzi",
    teamCancel: "Anuluj",
    teamCopied: "Skopiowano",
    teamCopyReport: "Kopiuj raport",
    teamEffortHint:
      "Większy wysiłek to dłuższe myślenie i lepsza praca, ale trwa dłużej i zużywa więcej Twojego limitu.",
    teamEffortLabel: "Wysiłek",
    teamLead: "Lider: {name}",
    teamLogTitle: "Co się wydarzyło",
    teamMembersTitle: "Kto nad tym pracuje",
    teamModelHint:
      "Lider zespołu i nowi współpracownicy w zespole używają tej AI. Twoi obecni współpracownicy zachowują swoją. Przy dużych celach wybierz płatną AI: darmowe zatrzymują się po wyczerpaniu dziennego limitu.",
    teamModelLabel: "Model AI zespołu",
    teamNeedsYou: "Zespół czeka na Twoje OK, zanim pójdzie dalej:",
    teamOpenToDecide: "Otwórz i zdecyduj",
    teamPause: "Wstrzymaj",
    teamPlanning: "{name} czyta Twój cel i planuje kroki…",
    teamReportTitle: "Raport końcowy",
    teamResult: "Co oddali",
    teamResume: "Wznów",
    teamRunsTitle: "Twoje projekty",
    teamStartFailed: "Nie udało się uruchomić projektu: {reason}",
    teamStarting: "Uruchamianie…",
    teamStatusBlocked: "Zablokowane",
    teamStatusCompleted: "Gotowe",
    teamStatusFailed: "Nieudane",
    teamStatusIdle: "Gotowy",
    teamStatusPaused: "Wstrzymane",
    teamStatusPending: "Czeka",
    teamStatusPlanning: "Planowanie",
    teamStatusRepairing: "Naprawianie",
    teamStatusRunning: "Pracuje",
    teamStatusWaiting: "Czeka",
    teamStepsTitle: "Kroki",
    teamWaiting:
      "Czeka na Twoje OK dla „{title}”. Zdecyduj w Zatwierdzeniach albo w Telegramie; potem projekt sam pójdzie dalej.",
    intelAccuracy: "Prognozy porównane z tym, co się stało: dotąd {scored}.",
    intelAddNote: "Dodaj notatkę",
    intelAdvice: "porada",
    intelAnalyse: "Sprawdź plan",
    intelApplied: "zastosowano",
    intelAskButton: "Oceń współpracowników",
    intelAskHint:
      "Opisz zadanie. Sahkarmi uszereguje współpracowników tego obszaru roboczego według ich wyników w takiej pracy. Tylko porada: nic nie jest wysyłane.",
    intelAskPlaceholder: "Na przykład: Przygotuj miesięczny raport sprzedaży",
    intelAskTitle: "Kto powinien to zrobić?",
    intelBad: "Słabo",
    intelBottlenecks: "Gdzie praca utyka (30 dni)",
    intelCancel: "Anuluj",
    intelColCoworker: "Współpracownik",
    intelColFailed: "Nieudane",
    intelColKind: "Rodzaj pracy",
    intelColScore: "Wynik",
    intelColSuccess: "Sukces",
    intelColTasks: "Zadania",
    intelColTime: "Typowy czas",
    intelColVerified: "Sprawdzone",
    intelColWait: "Oczekiwanie",
    intelConfidence: "Pewność: {level}",
    intelControlsHint:
      "Wyłączenie Inteligencji w Ustawienia › Funkcje zatrzymuje ją od razu. Możesz też przywrócić wcześniejszą wersję prognozy niepowodzeń albo zapomnieć wszystko, czego nauczono się w tym obszarze roboczym.",
    intelControlsTitle: "Cofnij naukę",
    intelCritical: "najdłuższy łańcuch",
    intelDecisionsEmpty: "Brak decyzji. Tworzą je przebiegi zespołu.",
    intelDecisionsTitle: "Decyzje",
    intelDelete: "Usuń",
    intelDurationError:
      "Szacunki czasu myliły się zwykle o około {percent}% przy {count} zadaniach.",
    intelEdit: "Popraw",
    intelExclude: "Pomiń",
    intelFailureRisk: "Szansa niepowodzenia: {percent}%",
    intelForecastTitle: "Prognoza",
    intelGood: "Dobrze",
    intelGradeFailed: "Nieudane",
    intelGradeInconclusive: "Nie do sprawdzenia",
    intelGradePartial: "Częściowo sprawdzone",
    intelGradeRunning: "W toku",
    intelGrades:
      "Sprawdzone {verified} · częściowo {partial} · nieudane {failed} · nie do sprawdzenia {inconclusive}",
    intelGradeVerified: "Sprawdzone",
    intelInclude: "Licz ponownie",
    intelIssues: "Znalezione problemy",
    intelKindOfWork: "Rodzaj pracy: {category}",
    intelLastError: "Ostatni problem: {error}",
    intelLearnable:
      "{labelled} z {finished} zakończonych prac czegoś uczy ({feedback} z Twoim 👍/👎, {excluded} pominięto).",
    intelLoading: "Ładowanie…",
    intelMemory:
      "Pamięć: wolne {free} MB z {total} MB ({pressure}). Ciężka tura współpracownika potrzebuje około {heavy} MB.",
    intelModeAdaptive: "Uczy się i dostosowuje",
    intelModeHintAdaptive:
      "Przebiegi zespołu mogą dać zadanie współpracownikowi z wyraźnie lepszymi wynikami, dać innym zadania próbne, gdy zwykły słabo radzi sobie z daną pracą, zastąpić współpracownika, którego już nie ma, i zatrzymać zadanie, które dwa razy zawodzi tak samo. Każda decyzja jest wymieniona poniżej.",
    intelModeHintObserve:
      "Sahkarmi zapisuje zakończoną pracę, uczy się z niej i doradza. Niczego nie zmienia. Adaptacyjne przebiegi zespołu włączysz w Ustawienia › Funkcje.",
    intelModeHintOff:
      "Nic nie jest zapisywane. Włącz „Inteligencja: ucz się z zakończonej pracy” w Ustawienia › Funkcje.",
    intelModelNotUseful:
      "Nieużywana: po {updates} przykładach nie przewiduje jeszcze lepiej niż zwykła średnia. Zamiast tego liczą się własne wyniki każdego współpracownika.",
    intelModelNotYet:
      "Uczy się: dotąd {updates} przykładów. Używana dopiero po 30 przykładach i tylko gdy jest lepsza od zwykłego wskaźnika niepowodzeń.",
    intelModelTitle: "Prognoza niepowodzeń",
    intelModelUseful:
      "W użyciu: nauczona na {updates} przykładach. Przewiduje lepiej niż zwykła średnia.",
    intelModeObserve: "Obserwuje",
    intelModeOff: "Wył.",
    intelNoErrors: "Brak powtarzających się błędów.",
    intelNoIssues: "Nie znaleziono problemów.",
    intelNoOverload: "Żaden współpracownik nie jest przeciążony.",
    intelNoteFact: "Fakt",
    intelNotePlaceholder: "np. Emma zajmuje się wszystkimi sprawami podatkowymi",
    intelNotePreference: "Preferencja",
    intelNotesEmpty: "Brak notatek.",
    intelNotesHint:
      "Krótkie notatki z zakończonej pracy. Słowa samego współpracownika są oznaczone jako niezaufane i nigdy nie służą do decyzji. Każdą notatkę możesz poprawić lub usunąć.",
    intelNotesTitle: "Notatki i lekcje",
    intelPick: "Wybór: {name}",
    intelPlanSummary:
      "{steps} kroków w {layers} etapach, do {parallel} naraz. Przewidywany pozostały czas: {time}. Szansa, że każdy pozostały krok się uda: {chance}%.",
    intelPredictedVsActual:
      "Przewidziane ryzyko {predicted}% · trwało {took} (szacowano {estimated})",
    intelQueueRow: "{name}: czeka {queued}, około {wait} do opróżnienia",
    intelRecentEmpty: "Nic jeszcze nie zapisano. Tu pojawi się zakończona praca współpracowników.",
    intelRecentTitle: "Ostatnia praca i dowody",
    intelRecorded: "Zapisana praca",
    intelRecordEmpty: "W tym obszarze roboczym nie zapisano jeszcze zakończonej pracy.",
    intelRecordTitle: "Wyniki według rodzaju pracy",
    intelRefresh: "Odśwież",
    intelRepeatedErrors: "Powtarzające się błędy (14 dni)",
    intelReset: "Zapomnij całą naukę",
    intelResetConfirm:
      "Usunąć wszystkie wpisy, notatki, decyzje i prognozę niepowodzeń dla tego obszaru roboczego? Czaty i pliki pozostaną nietknięte. Tego nie można cofnąć.",
    intelResourcesHint:
      "Zmierzone na tym komputerze, nie oszacowane. Czas procesora może obejmować inną pracę wykonywaną w tym samym momencie.",
    intelResourcesTitle: "Ile to kosztuje",
    intelResourcesTotals:
      "{ops} działań, łącznie {ms} ms, {cpu} ms czasu procesora. Sahkarmi używa {rss} MB pamięci komputera. Zapisane dane: {db}.",
    intelRollback: "Wróć do wersji",
    intelRollbackNone: "Brak wcześniejszych wersji.",
    intelRoutingTitle: "Kto dostaje które zadanie w projekcie zespołu",
    intelRunsEmpty: "Brak przebiegów zespołu.",
    intelRunsHint:
      "Sprawdza plan przebiegu zespołu: kolejność, najdłuższy łańcuch kroków, przewidywany czas, ryzyka i problemy, takie jak pętle czy dwa zadania zapisujące jeden plik.",
    intelRunsTitle: "Sprawdzenie planu zespołu",
    intelRuntimes: "Sahkarmi i jego narzędzia AI teraz",
    intelSave: "Zapisz",
    intelSimilar: "Podobna wcześniejsza praca",
    intelSourceEstimate: "szacunek",
    intelSourceHistory: "zmierzone",
    intelSourceModel: "model",
    intelStatusTitle: "Co wie",
    intelStorage: "{outcomes} wpisów, {experiences} notatek, {size} na dysku.",
    intelSuggestions: "Sugerowane zmiany",
    intelTypicalTime: "Typowy czas: {median} (wolno: {slow})",
    mcpxAdapter: "Połącz jego web API",
    mcpxAdapterAdd: "Dodaj adapter (wył.)",
    mcpxAdapterNote:
      "Sahkarmi pisze mały adapter MCP, który wywołuje web API tego projektu tylko na tym komputerze (127.0.0.1). Najpierw sam uruchom serwer projektu; potem naciśnij Testuj serwer.",
    mcpxAddCandidate: "Dodaj",
    mcpxAddedOff:
      "Nowy serwer pozostaje wyłączony, dopóki Testuj serwer nie przejdzie. Sahkarmi testuje od razu po dodaniu.",
    mcpxAllCoworkers: "Wszyscy współpracownicy",
    mcpxApprove: "Zatwierdź i zainstaluj",
    mcpxApproveNote:
      "Uruchomione zostaną tylko te kroki, w tej kolejności. Nic nie jest kopiowane z README i nic poza tym folderem i folderem narzędzi Sahkarmi się nie zmienia.",
    mcpxApproveTitle: "Zatwierdzić tę instalację?",
    mcpxCandidateTemplate: "To wciąż szablon ({tokens}): uzupełnij to.",
    mcpxChooseCoworkers: "Którzy współpracownicy dostaną ten serwer",
    mcpxChooseWay: "Wybierz, jak go uruchamiać",
    mcpxConflict: "{names} już istnieje. Zastąpić wklejonym?",
    mcpxCoworkers: "Współpracownicy",
    mcpxCwd: "Folder startowy (opcjonalnie)",
    mcpxDiag_auth:
      "Serwer mówi, że brakuje klucza lub tokenu albo jest błędny. Edytuj serwer i sprawdź go.",
    mcpxDiag_buildTools:
      "Potrzebuje narzędzi do kompilacji (kompilatorów C++ lub Rust), których Sahkarmi nie instaluje. Wybierz gotowy pakiet albo inny serwer.",
    mcpxDiag_commandNotFound:
      "Nie udało się uruchomić programu: nie jest zainstalowany albo Sahkarmi go nie znajduje. Zainstaluj go i naciśnij Sprawdź ponownie.",
    mcpxDiag_exited: "Serwer zatrzymał się zaraz po starcie. To, co wypisał, jest poniżej.",
    mcpxDiag_firstRunTimeout:
      "Przy pierwszym uruchomieniu pewnie jeszcze pobierał. Spróbuj ponownie i poczekaj trochę dłużej.",
    mcpxDiag_longPath:
      "Ścieżka pliku stała się dłuższa, niż pozwala Windows (260 znaków). Sahkarmi instaluje teraz do krótszego folderu: naciśnij Zainstaluj ponownie. Albo włącz długie ścieżki w Windows.",
    mcpxDiag_moduleMissing:
      "Serwer wystartował, ale brakuje jego części (nie zainstalowane albo uruchomiony w złym folderze).",
    mcpxDiag_noReply:
      "Program wystartował, ale nigdy nie odpowiedział jak serwer MCP. Może nim nie jest albo na coś czeka.",
    mcpxDiag_notMcp:
      "Ten program to aplikacja webowa lub API, a nie serwer MCP: otworzył adres internetowy zamiast odpowiedzieć. Użyj go jako Umiejętności.",
    mcpxDiag_pathNotFound: "Folder lub plik z ustawień nie istnieje. Edytuj serwer.",
    mcpxDiag_portInUse:
      "Serwer próbuje otworzyć port sieciowy, który jest już zajęty, często dlatego, że działa inna kopia. Włącz Wspólny, aby działała tylko jedna kopia.",
    mcpxDiag_pythonVersion: "Potrzebuje innej wersji Pythona (3.11 jest najbezpieczniejsza).",
    mcpxDiag_stdoutNoise:
      "Serwer wypisuje zwykły tekst tam, gdzie powinny być wiadomości MCP. Poszukaj opcji --quiet lub stdio albo powiedz o tym autorowi.",
    mcpxDiag_storeStub:
      "Windows otworzył Microsoft Store zamiast Pythona: prawdziwy Python nie jest zainstalowany.",
    mcpxDiag_unknown: "Coś poszło nie tak. To, co wypisał serwer, jest poniżej.",
    mcpxDownload: "Pobierz",
    mcpxEvidence: "Skąd Sahkarmi to wie",
    mcpxFix_edit: "Edytuj serwer",
    mcpxFix_installNode: "Zainstaluj za mnie Node.js",
    mcpxFix_installPython: "Zainstaluj za mnie Python 3.11",
    mcpxFix_installUv: "Zainstaluj za mnie uv",
    mcpxFix_recheck: "Sprawdź ponownie",
    mcpxFix_reinstall: "Zainstaluj ponownie",
    mcpxFix_retryLong: "Spróbuj ponownie (dłużej poczekaj)",
    mcpxFix_shared: "Jedna kopia dla wszystkich",
    mcpxFix_skillRoute: "Użyj inaczej",
    mcpxFolder: "Folder",
    mcpxGetIt: "Strona pobierania",
    mcpxGetPexels: "Zdobądź darmowy klucz Pexels",
    mcpxHeavy:
      "Ten jest duży (biblioteki wideo, mowy lub AI). Uruchamiaj jedną kopię naraz: może spowolnić komputer z 8 GB pamięci.",
    mcpxHeavyServer:
      "Ten serwer ładuje duże biblioteki. Włącz Wspólny, by nie startował osobno w każdym czacie.",
    mcpxInstallDone: "Zainstalowano. Sprawdź wynik testu na liście poniżej, a potem go włącz.",
    mcpxInstallFailed: "Instalacja zatrzymała się: {reason}",
    mcpxInstallForMe: "Zainstaluj za mnie",
    mcpxInstalling: "Instalowanie… to może potrwać kilka minut.",
    mcpxInstallLog: "Pokaż szczegóły",
    mcpxKeep: "Zostaw mój",
    mcpxKindBuild: "To serwer MCP, ale najpierw trzeba go zainstalować ze źródeł.",
    mcpxKindHttp: "To hostowany serwer MCP (adres internetowy).",
    mcpxKindNotMcp: "To nie jest serwer MCP.",
    mcpxKindStdio: "To serwer MCP: współpracownicy mogą używać jego narzędzi.",
    mcpxKindUnknown: "Sahkarmi nie potrafi rozpoznać, co to jest.",
    mcpxLastChecked: "Sprawdzono {time}",
    mcpxNeeds: "Ten komputer potrzebuje: {tools}",
    mcpxNeedsTest: "Nowy serwer: naciśnij Testuj serwer. Możesz go włączyć, gdy test przejdzie.",
    mcpxNotMcpApi: "Uruchamia własny mały serwer WWW (API) na Twoim komputerze.",
    mcpxNotMcpCli: "To program uruchamiany wpisywanymi poleceniami (narzędzie wiersza poleceń).",
    mcpxNotMcpWebapp: "To aplikacja, która otwiera się w przeglądarce.",
    mcpxNotMcpWhy:
      "Współpracownicy nie mogą go podłączyć jako narzędzi MCP, a dodanie go jako serwera MCP skończy się błędem. Sahkarmi może go za Ciebie zainstalować i napisać Umiejętność, która mówi współpracownikom, jak go uruchamiać. Każde uruchomienie zatwierdzasz Ty.",
    mcpxOptional: "opcjonalne",
    mcpxPinned: "Sprawdzona wersja: {commit}.",
    mcpxProblemMissingCommand:
      "Windows nie znajduje „{command}” na tym komputerze, więc współpracownicy nie dostaną narzędzi tego serwera. Zainstaluj go albo edytuj serwer i podaj pełną ścieżkę, potem naciśnij Sprawdź ponownie.",
    mcpxProblemMissingEnv: "Ten serwer potrzebuje {name}. Edytuj serwer i dodaj to.",
    mcpxProblemMissingFile:
      "Plik „{path}” nie istnieje. Sprawdź folder albo najpierw pobierz serwer.",
    mcpxProblemMissingFolder:
      "Folder „{path}” nie istnieje. Edytuj serwer i podaj folder, w którym serwer naprawdę jest.",
    mcpxProblemPlaceholder:
      "To szablon: zamień „{token}” na prawdziwą wartość (na przykład folder serwera), potem go włącz.",
    mcpxProblemPlaceholderKey:
      "To szablon: {key} wciąż ma wartość „{token}”. Edytuj serwer i wpisz prawdziwą wartość.",
    mcpxProblemStoreStub:
      "„{command}” to tylko skrót do Microsoft Store, a nie prawdziwy Python. Zainstaluj Python 3.11 i naciśnij Sprawdź ponownie.",
    mcpxRecheck: "Sprawdź ponownie",
    mcpxRecheckHint:
      "Właśnie coś zainstalowano? Naciśnij Sprawdź ponownie: Sahkarmi poszuka znowu, bez restartu.",
    mcpxReplace: "Zastąp",
    mcpxRequired: "wymagane",
    mcpxShared:
      "Wspólny: jeden start dla wszystkich współpracowników (oszczędza pamięć; zatrzymuje się przy bezczynności)",
    mcpxShowDetails: "Co wypisał serwer",
    mcpxSize: "Około {min}–{max}",
    mcpxSizeUnknown: "Rozmiar nieznany",
    mcpxSkillDone: "Gotowe. Umiejętność „{name}” jest w Ustawienia › Umiejętności.",
    mcpxSkillIntro:
      "Ten projekt to zwykły program, a nie serwer MCP. Sahkarmi może zainstalować go we własnym folderze i napisać krótką Umiejętność, aby współpracownicy uruchamiali go za Ciebie (każde uruchomienie zatwierdzasz).",
    mcpxSkillKeys:
      "Przed pierwszym filmem potrzebny jest darmowy klucz Pexels (materiały stockowe) i AI do pisania scenariusza (Twój klucz lub darmowa). Głos jest darmowy.",
    mcpxSkillOutput:
      "Gotowe filmy zapisują się w folderze MoneyPrinterTurbo. Naciśnij Pokaż w folderze, aby go otworzyć.",
    mcpxSkillTitle: "Użyj „{name}” jako Umiejętności",
    mcpxSomeCoworkers: "Współpracownicy: {count}",
    mcpxSource: "Źródło",
    mcpxStep_build: "Zbuduj",
    mcpxStep_clone: "Pobierz kod w sprawdzonej wersji",
    mcpxStep_dockerPull: "Pobierz obraz Docker",
    mcpxStep_downloadNode: "Pobierz Node.js (przenośny) do folderu narzędzi Sahkarmi",
    mcpxStep_downloadUv: "Pobierz uv (menedżer pakietów Pythona) do folderu narzędzi Sahkarmi",
    mcpxStep_npm: "Zainstaluj pakiet Node.js w osobnym folderze",
    mcpxStep_pip: "Zainstaluj pakiet (sprawdzona wersja)",
    mcpxStep_pythonInstall: "Pobierz prywatną kopię Pythona (nie zmienia systemu)",
    mcpxStep_save: "Zapisz serwer (wyłączony)",
    mcpxStep_skill: "Dodaj Umiejętność Sahkarmi, która mówi współpracownikom, jak go używać",
    mcpxStep_test: "Przetestuj: połącz i wypisz narzędzia",
    mcpxStep_venv: "Utwórz dla niego osobne środowisko Pythona",
    mcpxStep_verify: "Sprawdź, czy program się uruchamia",
    mcpxTest: "Testuj serwer",
    mcpxTestFailed: "Test nieudany: {reason}",
    mcpxTesting: "Testowanie… pierwsze uruchomienie może potrwać do minuty, bo trwa pobieranie.",
    mcpxTestOk: "Działa: narzędzia {count} ({names}).",
    mcpxTestOkNone: "Uruchamia się, ale nie oferuje narzędzi.",
    mcpxTools: "Narzędzia",
    mcpxUnknownHint:
      "Nie znaleziono ustawień MCP, pliku pakietu ani kodu MCP. Jeśli README pokazuje JSON MCP, wklej go w pole powyżej.",
    mcpxUseAsSkill: "Użyj jako umiejętności",
    checkBrowser: "Obserwuj przeglądarkę",
    checkBrowserHint:
      "Kliknij Przeglądarka u góry czatu, by obserwować współpracownika. Kliknij Przejmij, by użyć jej samemu.",
    checkProvider: "Połącz AI",
    checkProviderAction: "Połącz",
    checkProviderHint: "Twoi współpracownicy potrzebują AI, by myśleć i odpowiadać.",
    checkTask: "Rozpocznij pierwsze zadanie",
    checkTaskAction: "Rozpocznij zadanie",
    checkTaskHint: "Wpisz w polu czatu, czego potrzebujesz, i naciśnij Wyślij.",
    checkTools: "Dodaj Umiejętności lub narzędzia",
    checkToolsAction: "Otwórz Umiejętności",
    checkToolsHint:
      "Umiejętności to kroki, które wykonuje współpracownik. Serwery MCP podłączają narzędzia, których współpracownik może używać, np. GitHub.",
    checkWorkflow: "Użyj ponownie rutyny",
    checkWorkflowAction: "Otwórz Rutyny",
    checkWorkflowHint:
      "Rutyna ponownie wykonuje te same kroki. Zaimportuj zapisaną rutynę, by jej użyć.",
    crewPickerLabel: "Robot 3D",
    crewPickRobot: "Użyj robota {name}",
    helpAAddNow:
      "Tak. Wpisz ją i naciśnij Dodaj do tego zadania teraz. Współpracownik przyjmie nowe polecenie i będzie kontynuował to samo zadanie; nie zacznie od nowa. Naciśnij Wyślij, jeśli ma poczekać, aż obecne zadanie się skończy.",
    helpAApprovals:
      "Przed wszystkim, co wysyła, publikuje, płaci, usuwa lub zmienia Twój komputer, współpracownik pyta Cię o zgodę. „Zezwól tym razem” pozwala tylko na tę jedną czynność; „Nie zezwalaj” ją zatrzymuje. Możesz odpowiedzieć tutaj lub w Telegramie.",
    helpAContact:
      "Napisz do nas na sahkarmi.site@gmail.com, co próbowałeś, i dołącz zrzut ekranu. Możesz też nacisnąć Oprowadź mnie, by zobaczyć krótką prezentację.",
    helpADescribe:
      "Tak. W Rutynach naciśnij Opisz i powiedz, co ma się dziać, kiedy i kto ma to robić. Twój CEO przygotuje kroki; sprawdzasz je i naciskasz Zapisz. Wcześniej nic się nie uruchamia.",
    helpAFirstTask:
      "Wybierz współpracownika po lewej, wpisz prostymi słowami, czego potrzebujesz, w polu na dole i naciśnij Enter. Odpowiedzi, kroki i pliki pojawią się w czacie. Spinaczem dodasz plik, a mikrofonem możesz mówić.",
    helpAFree:
      "Tak. Zacznij od darmowego modelu, bez logowania. Po mocniejsze odpowiedzi zaloguj się własnym kontem Claude, ChatGPT lub Gemini w Ustawienia › AI i modele; obowiązują tam limity Twojego planu.",
    helpAInterrupted:
      "Zadanie zatrzymało się przed końcem, na przykład bo aplikację zamknięto. Naciśnij ponownie Wyślij przy tej wiadomości, aby wysłać ją jeszcze raz.",
    helpAllDone: "Wypróbowałeś główne funkcje. Pomoc zostaje tutaj, gdy będzie potrzebna.",
    helpAModels:
      "Zostań przy darmowym modelu, gdy próbujesz. Gdy chcesz lepszych odpowiedzi, otwórz Ustawienia › AI i modele i zaloguj się. Każdy współpracownik może używać innej AI z menu nad swoim czatem.",
    helpAPhone:
      "Tak, na dwa darmowe sposoby, oba w Ustawienia › Telefon. To samo Wi-Fi lub Tailscale: zatwierdzaj prośby, czatuj i uruchamiaj rutyny z prywatnej strony na telefonie; skonfiguruj raz w darmowej aplikacji Tailscale i kodem QR. Telegram: stuknij Zatwierdź lub Odrzuć albo wyślij /pending. Tak czy inaczej Sahkarmi musi działać na Twoim komputerze (wystarczy zasobnik).",
    helpAPickModel:
      "Pod polem wiadomości wybierz AI dla tego czatu i jej Wysiłek. Niski jest szybki przy małych zadaniach. Wysoki lub Max myśli dłużej i lepiej radzi sobie z dużymi zadaniami, ale trwa dłużej i zużywa więcej Twojego limitu. Wybór zostaje zapamiętany dla tego czatu.",
    helpAPrivacy:
      "Na Twoim komputerze. Twoje czaty, pliki, pamięć i wiedza zostają tutaj. Wiadomość trafia tylko do AI wybranej dla danego współpracownika.",
    helpAReadyMade:
      "Tak. W Rutynach naciśnij Gotowe, aby zobaczyć 10 typowych zadań firmowych, np. cotygodniowe sprawdzenie podatków, przypomnienia o płatnościach i poniedziałkowy raport sprzedaży. Naciśnij Użyj tego, zmień, co chcesz, i zapisz.",
    helpARerun:
      "Nie. Otwórz rutynę, znajdź krok w ostatnim przebiegu i naciśnij Uruchom ponownie stąd. Ten krok i następne wykonają się znowu; wcześniejsze wyniki i zatwierdzenia zostaną użyte ponownie.",
    helpARoutine:
      "Rutyna to praca, która dzieje się sama: lista kroków, każdy wykonywany przez jednego współpracownika, a wynik idzie do następnego. Uruchom ją przez Uruchom teraz albo według harmonogramu, np. w każdy poniedziałek o 9:00.",
    helpASteps:
      "Współpracownik wykonuje zadanie: współpracownik robi pracę. Sprawdzenie tak/nie: współpracownik odpowiada na pytanie, a Nie zatrzymuje rutynę lub przeskakuje dalej. Najpierw zapytaj mnie: czeka na Twoje zatwierdzenie. Wyślij wynik: zapisuje wynik w pliku lub wysyła na Twój Telegram.",
    helpASwitchAccount:
      "Otwórz Ustawienia › AI i modele, naciśnij Rozłącz przy ChatGPT lub Claude, potem Połącz i zaloguj się na inne konto. Twoi współpracownicy, czaty i pliki zostają bez zmian. Uwaga: logowanie ChatGPT jest wspólne z aplikacją Codex na tym komputerze.",
    helpATeamProject:
      "Otwórz Projekt zespołu, wpisz cel w jednej-dwóch linijkach (np. przygotuj post z ofertą na Diwali, cennik i wiadomość WhatsApp dla klientów) i naciśnij Rozpocznij projekt. Lider zespołu planuje kroki, dodaje współpracownika do każdego rodzaju pracy, a oni pracują równolegle. Widzisz każdy krok, możesz wstrzymać lub zatrzymać i na końcu dostajesz jeden raport.",
    helpAVoice:
      "Tak. Naciśnij mikrofon i wybierz język w Będę mówić w. Za pierwszym razem Sahkarmi poprosi o jednorazowe pobranie tego języka (potem działa bez internetu). Mów, sprawdź słowa, a potem wyślij.",
    helpClose: "Zamknij pomoc",
    helpDone: "Gotowe",
    helpGettingStarted: "Pierwsze kroki",
    helpGroupConnect: "Telefon, przeglądarka i narzędzia",
    helpGroupFix: "Gdy coś pójdzie nie tak",
    helpGroupRoutines: "Rutyny (praca automatyczna)",
    helpGroupSafety: "Zatwierdzenia i prywatność",
    helpGroupStart: "Na start",
    helpGroupTeam: "Twój zespół",
    helpHideChecklist: "Ukryj",
    helpNoResults:
      "Żadna odpowiedź nie pasuje do „{query}”. Spróbuj prostszego słowa albo napisz do nas na sahkarmi.site@gmail.com.",
    helpOptional: "Opcjonalne",
    helpQAddNow: "Czy mogę dodać polecenie, gdy współpracownik pracuje?",
    helpQApprovals: "Dlaczego współpracownik pyta mnie, zanim coś zrobi?",
    helpQAssign: "Jak wybrać, kto może używać aplikacji lub narzędzia?",
    helpQBrowser: "Jak współpracownicy korzystają ze stron internetowych?",
    helpQCeo: "Jak CEO rozdziela pracę?",
    helpQContact: "Nadal potrzebuję pomocy.",
    helpQCrew: "Jak dać współpracownikowi twarz 3D?",
    helpQDeleteWorkspace: "Jak usunąć obszar roboczy?",
    helpQDescribe: "Czy Sahkarmi może zbudować dla mnie rutynę?",
    helpQErrors: "Coś się nie udało. Co robić?",
    helpQFirstTask: "Jak dać współpracownikowi zadanie?",
    helpQFree: "Czy Sahkarmi jest naprawdę darmowe?",
    helpQInterrupted: "Przy mojej wiadomości jest Przerwano. Co teraz?",
    helpQMcp: "Jak dodać serwer narzędzi (MCP)?",
    helpQModels: "Którą AI wybrać?",
    helpQPickModel: "Jak wybrać AI i jak mocno ma myśleć?",
    helpQPrivacy: "Gdzie są przechowywane moje czaty i pliki?",
    helpQPublishing: "Jak publikowanie w mediach społecznościowych jest bezpieczne?",
    helpQReadyMade: "Czy są gotowe rutyny?",
    helpQRerun: "Jeden krok się nie udał. Mam zaczynać od nowa?",
    helpQRoutine: "Co to jest rutyna?",
    helpQSlow: "Mój komputer zwalnia. Czy mogę ograniczyć Sahkarmi?",
    helpQSteps: "Co robią rodzaje kroków?",
    helpQSwitchAccount: "Jak użyć innego konta ChatGPT lub Claude?",
    helpQTeamProject: "Jak sprawić, by cały zespół zrobił duże zadanie?",
    helpQTelegram: "Czy mogę używać Sahkarmi z telefonu?",
    helpQVoice: "Czy mogę mówić po bengalsku lub w hindi?",
    helpReset: "Resetuj wskazówki",
    helpResetCancel: "Anuluj",
    helpResetConfirm: "Pokazać znowu kartę powitalną i listę kontrolną?",
    helpResetDone: "Gotowe. Karta powitalna pokaże się w pustym czacie.",
    helpResetYes: "Tak, resetuj",
    helpSearch: "Szukaj w pomocy",
    helpShowAll: "Pokaż wszystko ({count})",
    helpShowChecklist: "Pokaż",
    helpShowFewer: "Pokaż mniej",
    helpShowMeAround: "Oprowadź mnie",
    helpTeamTitle: "Twój zespół",
    helpThisScreen: "O tym ekranie",
    helpTipAssign:
      "Kto czego używa: Ustawienia › Przydziały pokazują każde API, aplikację, umiejętność i serwer MCP, kto je ma i czy są gotowe, czy czegoś brakuje. Naciśnij Przydziel, by dać je wszystkim, obszarowi roboczemu albo wybranym współpracownikom.",
    helpTipBrowser:
      "Przeglądarka: każdy współpracownik ma własną przeglądarkę i logowania, więc zaloguj się raz w każdym współpracowniku, który potrzebuje danej strony. Strony nieużywane od jakiegoś czasu usypiają, by aplikacja była lekka; budzą się po otwarciu, nadal zalogowane.",
    helpTipCeo:
      "CEO: otwórz menu obszaru roboczego w lewym górnym rogu, wybierz Zespół i CEO i wskaż współpracownika. Daj mu zadanie; on rozdziela pracę, zbiera wyniki i raportuje Tobie. Zatwierdza tylko te rodzaje, które zaznaczysz, przez 24 godziny.",
    helpTipCrew:
      "Roboty 3D: otwórz Ustawienia współpracownika, naciśnij jego zdjęcie i wybierz robota. Rusza się, gdy współpracownik pracuje. W pustym czacie naciśnij robota, by dać go temu współpracownikowi.",
    helpTipDeleteWorkspace:
      "Usuwanie obszaru roboczego: w Zespół i CEO wybierz, czy przenieść jego współpracowników, czy też ich usunąć, i potwierdź. Zapisane przez nich pliki zostają na Twoim komputerze.",
    helpTipErrors:
      "Gdy coś się nie uda, wiadomość mówi prostymi słowami, co się stało i co zrobić dalej, np. ponownie połączyć aplikację albo spróbować później.",
    helpTipMcp:
      "Serwery narzędzi: dodaj serwer w Ustawienia › Serwery MCP i naciśnij Testuj serwer; włączy się dopiero po udanym teście. Jeśli serwer zepsuje się w trakcie zadania, Sahkarmi na chwilę go pominie, powie Ci który i wyśle Twoją wiadomość ponownie.",
    helpTipMemory:
      "Limit pamięci: Ustawienia › Funkcje › Limit pamięci. Wybierz, ile RAM-u może używać Sahkarmi. Ostrzega wcześnie, pokazuje, kiedy limit zostanie osiągnięty w obecnym tempie, i każe nowej pracy w tle czekać, by komputer był szybki. Trwająca praca nigdy nie jest zatrzymywana.",
    helpTipPublishing:
      "Publikowanie: gdy współpracownik pierwszy raz publikuje na Facebooku, Instagramie lub LinkedIn, zatwierdzasz konto, na które jest zalogowany. Potem zatrzymuje się, jeśli zalogowane jest inne konto lub konta nie da się potwierdzić. Powiązane konto usuniesz w Zespół i CEO.",
    helpTipsHint: "Krótka wskazówka, gdy pierwszy raz trafisz na funkcję. Każda pokazuje się raz.",
    helpTipsLabel: "Wskazówki przy funkcjach",
    helpTipTelegram:
      "Telegram: po sparowaniu w Ustawienia › Telefon stuknij Zatwierdź lub Odrzuć przy prośbie albo wyślij /pending, by zobaczyć, co czeka. Sahkarmi musi być otwarte na Twoim komputerze. Komenda /ceo do bota przekazuje Twój czat do CEO.",
    helpTopicsTitle: "Pytania i odpowiedzi",
    screenActivity:
      "Działania, które Twoje reguły uprawnień zablokowały, wymagały pytania lub dopuściły. Sekrety są usunięte.",
    screenApprovals:
      "Tu współpracownicy pytają, zanim zapłacą, wyślą, opublikują lub złożą coś. Decydujesz tutaj lub w Telegramie, a każda decyzja pokazuje, kto ją podjął.",
    screenBusiness: "Cele, które ustalasz, np. 40 zamówień w tym miesiącu, i jak blisko jesteś.",
    screenCoworker:
      "Wpisz zadanie w polu poniżej. Odpowiedzi, kroki i pliki pojawią się w tym czacie.",
    screenFiles:
      "Jeden folder, który każdy współpracownik może czytać i zapisywać. Wrzuć tu pliki, by je udostępnić.",
    screenKnowledge:
      "Twoje pliki PDF, Word, Excel, PowerPoint i tekstowe, czytane na tym komputerze. Współpracownicy je przeszukują i podają stronę. Opcjonalnie: pobierz jeden mały model do wyszukiwania po znaczeniu.",
    screenMarketplace:
      "Gotowi współpracownicy i umiejętności. Dodaj jednego, a jego rola jest już ustawiona.",
    screenMemory:
      "Fakty, które współpracownicy powinni zawsze pamiętać, np. ceny albo jak lubisz, by praca była zrobiona.",
    screenOrchestrator: "Daj jeden duży cel zespołowi współpracowników. Podzielą się pracą.",
    screenRoutines:
      "Rutyna wykonuje kroki po kolei przez różnych współpracowników. Zaimportuj zapisaną rutynę, by użyć jej ponownie.",
    screenSchedules:
      "Zadania ustawione na później lub powtarzane, np. raport dzienny. Włączaj je i wyłączaj.",
    screenSettings:
      "Połącz AI, dodaj umiejętności i narzędzia, przydziel je współpracownikom w Przydziałach, ustaw limit pamięci w Funkcjach i zmień język oraz uprawnienia.",
    screenTasks:
      "Ostatnia praca wszystkich współpracowników. Możesz też poprosić dowolnego o coś nowego.",
    screenUsage: "Ile limitu każdej AI zużyli Twoi współpracownicy.",
    tipApproval:
      "Twój współpracownik pyta, zanim coś zrobi. „Zezwól tym razem” pozwala mu zrobić tylko tę jedną rzecz; „Nie zezwalaj” ją zatrzymuje. Nic się nie dzieje, dopóki nie wybierzesz.",
    tipChatFollowUp:
      "Nie do końca tak? Po prostu odpowiedz własnymi słowami, np. „skróć to” albo „napisz to w innym języku”. Współpracownik dalej pracuje nad tym samym zadaniem.",
    tipGotIt: "Rozumiem",
    tipKnowledge:
      "Dodaj tu cennik, zasady lub notatki. Współpracownicy odpowiadają na ich podstawie i pokazują, z którego pliku pochodzi odpowiedź.",
    tipMarketplace:
      "Wybierz współpracownika pasującego do Twojej pracy i naciśnij Dodaj. Dołączy do zespołu gotowy do pracy, a zmienić go możesz w każdej chwili.",
    tipModels:
      "Nie wiesz, co wybrać? Darmowy model działa bez logowania. Później zaloguj się własnym Claude, ChatGPT lub Gemini po mocniejsze odpowiedzi.",
    tipRoutineEditor:
      "Każdy krok trafia do jednego współpracownika i przekazuje wynik następnemu. Wstaw „Najpierw zapytaj mnie” przed wszystkim, co wysyła, publikuje lub płaci. Nic się nie uruchomi, dopóki nie zapiszesz.",
    tipRoutineRun:
      "Każdy przebieg jest tu wymieniony. Jeśli jakiś krok poszedł źle, naciśnij przy nim Uruchom ponownie stąd; kroki przed nim nie są powtarzane.",
    tipRoutinesStart:
      "Nowość dla Ciebie? Naciśnij Gotowe, by zacząć od gotowej rutyny, albo Opisz i powiedz własnymi słowami, czego chcesz.",
    tipSchedules:
      "Niech zadanie powtarza się samo: wybierz współpracownika, napisz zadanie i wybierz, kiedy. Sahkarmi musi być wtedy otwarte.",
    tipTurnOff: "Wyłącz wskazówki",
    tourApprovalsBody:
      "Przed płatnością, wysłaniem lub publikacją współpracownik prosi tu o Twoje OK.",
    tourApprovalsTitle: "Sprawdź, co czeka na Ciebie",
    tourBack: "Wstecz",
    tourBrowserBody:
      "Otwórz własną przeglądarkę tego współpracownika, by zobaczyć strony, których używa, zalogować się za niego albo przejąć sterowanie.",
    tourBrowserTitle: "Patrz, jak pracuje współpracownik",
    tourComposerBody: "Wpisz, czego potrzebujesz, i naciśnij Wyślij. Współpracownik zaczyna pracę.",
    tourComposerTitle: "Tu rozpoczniesz zadanie",
    tourFinish: "Zakończ",
    tourNext: "Dalej",
    tourSkip: "Pomiń",
    tourStep: "Krok {current} z {total}",
    usageAskNo: "Nie, dziękuję",
    usageAskTitle: "Pomożesz nam policzyć użytkowników Sahkarmi?",
    usageAskYes: "Tak, licz mnie",
    usageCountHelp:
      "Raz dziennie Sahkarmi wysyła losowy numer tej kopii, wersję aplikacji, sposób instalacji i Twoją strefę czasową. Nigdy imienia, czatów, plików ani kont. Wyłączysz to w każdej chwili.",
    usageCountLabel: "Licz mnie jako codziennego użytkownika",
    usageCountSaveFailed: "Nie udało się zapisać wyboru. Spróbuj za chwilę.",
    welcomeBody:
      "Twoi współpracownicy AI pomogą Ci pracować z informacjami, używać narzędzi i automatyzować zadania.",
    welcomeConnect: "Połącz AI",
    welcomeExplore: "Poznaj funkcje",
    welcomeNeedsProvider: "Połącz AI, aby zacząć używać współpracownika AI.",
    welcomeNotNow: "Nie teraz",
    welcomeStart: "Rozpocznij zadanie",
    welcomeTitle: "Witaj w Sahkarmi",
  },
  pt: {
    engineAutoTurnsHint:
      "O Sahkarmi decide sempre que um colega começa: quantos couberem na memória livre deste computador, deixando 1,5 GB livres para o sistema e seus apps. Pelo menos um sempre funciona.",
    engineAutoTurnsLabel: "Automático: seguir a memória livre",
    engineCheckHint:
      "Roda na Pasta compartilhada depois de cada tarefa, só se suas regras de permissão deixarem. Deixe vazio para pular.",
    engineCheckLabel: "Comando de verificação (projetos de software, opcional)",
    engineCheckPlaceholder: "Por exemplo: npm test",
    engineDismiss: "Dispensar",
    engineInterruptedBody: "O Sahkarmi fechou (ou a IA parou) enquanto {name} trabalhava nela.",
    engineInterruptedTitle: "Esta tarefa foi interrompida antes de terminar",
    engineMaxTurnsHint:
      "Os outros esperam a vez e começam assim que um termina. Diminua num computador lento ou com 8 GB de memória.",
    engineMaxTurnsLabel: "Colegas trabalhando ao mesmo tempo",
    enginePlannedByCeo: "Planejado por {name}",
    enginePlannedByTemplate: "Plano padrão",
    engineReplanned: "Plano devolvido ao CEO {count} vezes para corrigir",
    engineReviewTitle: "Segunda opinião",
    engineRunAgain: "Executar de novo",
    engineSaved: "Salvo",
    engineSettingsTitle: "Quanto deste computador os colegas podem usar",
    engineUnverifiedHint:
      "O Sahkarmi não conseguiu verificar este resultado: a resposta não cita nenhum arquivo para conferir.",
    engineVerdictFailed: "Verificação falhou",
    engineVerdictPassed: "Verificado",
    engineVerdictUnverified: "Não verificado",
    engineWatchdogHint:
      "Um colega que não escreve nem faz nada por esse tempo é parado, a menos que esteja esperando sua aprovação.",
    engineWatchdogLabel: "Parar um colega que não avança por (minutos)",
    maxStepsHint:
      "O Claude pausa depois de tantas etapas, para não se repetir para sempre; peça para continuar. Aumente para tarefas longas.",
    maxStepsLabel: "Máximo de etapas antes de o Claude pausar",
    memoryAutomatic: "Automático",
    memoryAutomaticHint:
      "Sem limite do app: o Sahkarmi só observa a memória livre deste computador.",
    memoryCustomLabel: "Limite personalizado (GB)",
    memoryForecast:
      "No ritmo atual (+{rate} MB por minuto), o limite será atingido em cerca de {minutes} minutos.",
    memoryIntro:
      "Quanta RAM o Sahkarmi e os programas dos colegas que ele inicia podem usar juntos. Trabalho em andamento nunca é parado por memória; novos trabalhos em segundo plano esperam, e programas parados fecham para liberar espaço.",
    memoryLevelOk: "Dentro do limite",
    memoryLevelOver: "No limite: trabalho em segundo plano espera",
    memoryLevelWarn: "Perto do limite: economizando memória",
    memoryLimitTitle: "Limite de memória",
    memoryMeasuring: "Medindo…",
    memoryPcLow: "Este computador está com pouca memória livre",
    memoryProcesses: "{count} programas",
    memoryRecommended: "Sugerido para este computador: {limit}",
    memoryUseSuggestion: "Usar sugestão",
    memoryUsing: "O Sahkarmi usa {used} de {limit}",
    memoryUsingNoLimit: "O Sahkarmi usa {used} · este computador tem {free} livres de {total}",
    memoryWarnHint:
      "A partir daqui, programas de colegas parados fecham e o trabalho em segundo plano espera.",
    memoryWarnLabel: "Avisar e economizar memória a partir de (% do limite)",
    memoryWhere: "Para onde vai a memória",
    meterCpu: "Processador {percent}%",
    meterPages: "{count} páginas do navegador ativas",
    performanceByCoworker: "Por colega",
    performanceByModel: "Por modelo",
    performanceDone: "Concluídas",
    performanceEmpty: "Nenhuma resposta concluída registrada ainda.",
    performanceFailed: "Falharam",
    performanceHide: "Ocultar desempenho",
    performanceIntro:
      "Como foram as respostas dos colegas neste computador: tempo gasto, etapas usadas e resultado. Fica salvo só neste computador; nada é enviado.",
    performanceMedian: "Tempo típico",
    performanceRecent: "Respostas recentes",
    performanceRefresh: "Atualizar",
    performanceShow: "Mostrar desempenho",
    performanceTitle: "Desempenho",
    performanceTools: "Etapas por resposta",
    performanceTurns: "Respostas",
    teamCancel: "Cancelar",
    teamCopied: "Copiado",
    teamCopyReport: "Copiar relatório",
    teamEffortHint:
      "Mais esforço pensa por mais tempo e faz um trabalho melhor, mas demora mais e usa mais do seu limite.",
    teamEffortLabel: "Esforço",
    teamLead: "Líder: {name}",
    teamLogTitle: "O que aconteceu",
    teamMembersTitle: "Quem está trabalhando nisso",
    teamModelHint:
      "O líder da equipe e os novos colegas da equipe usam esta IA. Os colegas que você já tem mantêm a deles. Para metas grandes, escolha uma IA paga: as IAs grátis param quando o limite diário acaba.",
    teamModelLabel: "Modelo de IA da equipe",
    teamNeedsYou: "A equipe está esperando o seu OK para continuar:",
    teamOpenToDecide: "Abrir e decidir",
    teamPause: "Pausar",
    teamPlanning: "{name} está lendo sua meta e planejando as etapas…",
    teamReportTitle: "Relatório final",
    teamResult: "O que eles entregaram",
    teamResume: "Retomar",
    teamRunsTitle: "Seus projetos",
    teamStartFailed: "O projeto não pôde começar: {reason}",
    teamStarting: "Começando…",
    teamStatusBlocked: "Bloqueado",
    teamStatusCompleted: "Concluído",
    teamStatusFailed: "Falhou",
    teamStatusIdle: "Pronto",
    teamStatusPaused: "Pausado",
    teamStatusPending: "Esperando",
    teamStatusPlanning: "Planejando",
    teamStatusRepairing: "Corrigindo",
    teamStatusRunning: "Trabalhando",
    teamStatusWaiting: "Esperando",
    teamStepsTitle: "Etapas",
    teamWaiting:
      "Esperando o seu OK em “{title}”. Decida na tela Aprovações ou no Telegram; depois disso o projeto continua sozinho.",
    intelAccuracy: "Previsões conferidas com o que aconteceu: {scored} até agora.",
    intelAddNote: "Adicionar nota",
    intelAdvice: "conselho",
    intelAnalyse: "Verificar plano",
    intelApplied: "aplicado",
    intelAskButton: "Classificar colegas",
    intelAskHint:
      "Descreva uma tarefa. O Sahkarmi classifica os colegas deste espaço de trabalho pelo histórico nesse tipo de trabalho. É só um conselho: nada é enviado.",
    intelAskPlaceholder: "Por exemplo: Preparar o relatório mensal de vendas",
    intelAskTitle: "Quem deve fazer isto?",
    intelBad: "Ruim",
    intelBottlenecks: "Onde o trabalho emperra (30 dias)",
    intelCancel: "Cancelar",
    intelColCoworker: "Colega",
    intelColFailed: "Falhas",
    intelColKind: "Tipo de trabalho",
    intelColScore: "Pontuação",
    intelColSuccess: "Sucesso",
    intelColTasks: "Tarefas",
    intelColTime: "Tempo típico",
    intelColVerified: "Verificadas",
    intelColWait: "Espera",
    intelConfidence: "Confiança: {level}",
    intelControlsHint:
      "Desligar a Inteligência em Configurações › Recursos a para na hora. Você também pode voltar a previsão de falhas para uma versão anterior ou esquecer tudo o que foi aprendido neste espaço de trabalho.",
    intelControlsTitle: "Desfazer aprendizado",
    intelCritical: "cadeia mais longa",
    intelDecisionsEmpty: "Nenhuma decisão ainda. Os projetos da equipe as criam.",
    intelDecisionsTitle: "Decisões",
    intelDelete: "Excluir",
    intelDurationError:
      "As estimativas de tempo erraram em média cerca de {percent}% em {count} tarefas.",
    intelEdit: "Corrigir",
    intelExclude: "Deixar de fora",
    intelFailureRisk: "Chance de falhar: {percent}%",
    intelForecastTitle: "Previsão",
    intelGood: "Bom",
    intelGradeFailed: "Falhou",
    intelGradeInconclusive: "Não verificável",
    intelGradePartial: "Parcialmente verificado",
    intelGradeRunning: "Em andamento",
    intelGrades:
      "Verificadas {verified} · parciais {partial} · falharam {failed} · não verificáveis {inconclusive}",
    intelGradeVerified: "Verificado",
    intelInclude: "Contar de novo",
    intelIssues: "Problemas encontrados",
    intelKindOfWork: "Tipo de trabalho: {category}",
    intelLastError: "Último problema: {error}",
    intelLearnable:
      "{labelled} de {finished} trabalhos concluídos ensinam algo ({feedback} com seu 👍/👎, {excluded} deixados de fora).",
    intelLoading: "Carregando…",
    intelMemory:
      "Memória: {free} MB livres de {total} MB ({pressure}). Uma rodada pesada de um colega precisa de cerca de {heavy} MB.",
    intelModeAdaptive: "Aprende e ajusta",
    intelModeHintAdaptive:
      "Os projetos da equipe podem passar uma tarefa para um colega com histórico claramente melhor, dar tarefas de teste a outros colegas quando o de sempre vai mal nesse tipo de trabalho, substituir um colega que não existe mais e parar uma tarefa que falha do mesmo jeito duas vezes. Cada decisão aparece abaixo.",
    intelModeHintObserve:
      "O Sahkarmi registra e aprende com o trabalho concluído e dá conselhos. Não muda nada. Os projetos de equipe adaptativos podem ser ligados em Configurações › Recursos.",
    intelModeHintOff:
      "Nada é registrado. Ligue “Inteligência: aprender com o trabalho concluído” em Configurações > Recursos.",
    intelModelNotUseful:
      "Fora de uso: depois de {updates} exemplos, ainda não prevê melhor que a média simples. Usa-se o histórico de cada colega.",
    intelModelNotYet:
      "Aprendendo: {updates} exemplos até agora. Só é usada depois de 30 exemplos e se superar a taxa simples de falhas.",
    intelModelTitle: "Previsão de falhas",
    intelModelUseful: "Em uso: aprendeu com {updates} exemplos. Prevê melhor que a média simples.",
    intelModeObserve: "Observando",
    intelModeOff: "Desligado",
    intelNoErrors: "Nenhum erro repetido.",
    intelNoIssues: "Nenhum problema encontrado.",
    intelNoOverload: "Nenhum colega está sobrecarregado.",
    intelNoteFact: "Fato",
    intelNotePlaceholder: "ex.: Emma cuida de tudo sobre GST",
    intelNotePreference: "Preferência",
    intelNotesEmpty: "Nenhuma nota ainda.",
    intelNotesHint:
      "Notas curtas do trabalho concluído. As palavras de um colega são marcadas como não confiáveis e nunca usadas para decidir. Corrija ou exclua qualquer nota.",
    intelNotesTitle: "Notas e lições",
    intelPick: "Escolha: {name}",
    intelPlanSummary:
      "{steps} etapas em {layers} fases, até {parallel} ao mesmo tempo. Tempo restante previsto: {time}. Chance de todas as etapas restantes darem certo: {chance}%.",
    intelPredictedVsActual: "Risco previsto de {predicted}% · levou {took} (estimado {estimated})",
    intelQueueRow: "{name}: {queued} esperando, cerca de {wait} para zerar",
    intelRecentEmpty: "Nada registrado ainda. O trabalho concluído dos colegas aparece aqui.",
    intelRecentTitle: "Trabalho recente e suas evidências",
    intelRecorded: "Trabalho registrado",
    intelRecordEmpty: "Nenhum trabalho concluído registrado neste espaço de trabalho ainda.",
    intelRecordTitle: "Histórico por tipo de trabalho",
    intelRefresh: "Atualizar",
    intelRepeatedErrors: "Erros repetidos (14 dias)",
    intelReset: "Esquecer todo o aprendizado",
    intelResetConfirm:
      "Excluir todos os registros, notas, decisões e a previsão de falhas deste espaço de trabalho? Conversas e arquivos não são afetados. Não dá para desfazer.",
    intelResourcesHint:
      "Medido neste computador, não estimado. O tempo de processador pode incluir outro trabalho feito no mesmo momento.",
    intelResourcesTitle: "Quanto custa",
    intelResourcesTotals:
      "{ops} ações, {ms} ms no total, {cpu} ms de processador. O Sahkarmi usa {rss} MB de memória do computador. Dados salvos: {db}.",
    intelRollback: "Voltar para a versão",
    intelRollbackNone: "Nenhuma versão anterior ainda.",
    intelRoutingTitle: "Quem recebe cada tarefa num projeto da equipe",
    intelRunsEmpty: "Nenhum projeto da equipe ainda.",
    intelRunsHint:
      "Confere o plano de um projeto da equipe: ordem, a cadeia mais longa de etapas, tempo previsto, riscos e problemas como loops ou duas tarefas gravando no mesmo arquivo.",
    intelRunsTitle: "Verificação do plano da equipe",
    intelRuntimes: "O Sahkarmi e suas ferramentas de IA agora",
    intelSave: "Salvar",
    intelSimilar: "Trabalhos parecidos anteriores",
    intelSourceEstimate: "estimativa",
    intelSourceHistory: "medido",
    intelSourceModel: "modelo",
    intelStatusTitle: "O que ela sabe",
    intelStorage: "{outcomes} registros, {experiences} notas, {size} no disco.",
    intelSuggestions: "Mudanças sugeridas",
    intelTypicalTime: "Tempo típico: {median} (lento: {slow})",
    mcpxAdapter: "Conectar a API web dele",
    mcpxAdapterAdd: "Adicionar adaptador (desligado)",
    mcpxAdapterNote:
      "O Sahkarmi escreve um pequeno adaptador MCP que chama a API web deste projeto só neste computador (127.0.0.1). Primeiro, inicie você mesmo o servidor do projeto; depois clique em Testar servidor.",
    mcpxAddCandidate: "Adicionar",
    mcpxAddedOff:
      "Um servidor novo fica desligado até passar em Testar servidor. O Sahkarmi faz o teste logo depois de adicionar.",
    mcpxAllCoworkers: "Todos os colegas",
    mcpxApprove: "Aprovar e instalar",
    mcpxApproveNote:
      "Só estas etapas rodam, nesta ordem. Nada é copiado do README, e nada fora desta pasta e da pasta de ferramentas do Sahkarmi é alterado.",
    mcpxApproveTitle: "Aprovar esta instalação?",
    mcpxCandidateTemplate: "Ainda é um modelo ({tokens}): preencha estes campos.",
    mcpxChooseCoworkers: "Quais colegas recebem este servidor",
    mcpxChooseWay: "Escolha como executar",
    mcpxConflict: "{names} já existe. Substituir pelo que foi colado?",
    mcpxCoworkers: "Colegas",
    mcpxCwd: "Pasta inicial (opcional)",
    mcpxDiag_auth:
      "O servidor diz que a chave ou o token está faltando ou errado. Edite o servidor e confira.",
    mcpxDiag_buildTools:
      "Ele precisa de ferramentas de compilação (compiladores C++ ou Rust) que o Sahkarmi não instala. Escolha um pacote pronto ou outro servidor.",
    mcpxDiag_commandNotFound:
      "O programa não pôde ser iniciado: não está instalado ou o Sahkarmi não o encontra. Instale e clique em Verificar de novo.",
    mcpxDiag_exited: "O servidor parou logo depois de iniciar. O que ele mostrou está abaixo.",
    mcpxDiag_firstRunTimeout:
      "Provavelmente ainda estava baixando na primeira execução. Tente de novo e espere um pouco mais.",
    mcpxDiag_longPath:
      "Um caminho de arquivo ficou maior do que o Windows permite (260 caracteres). Agora o Sahkarmi instala numa pasta mais curta: clique em Instalar de novo. Ou ative os caminhos longos do Windows.",
    mcpxDiag_moduleMissing:
      "O servidor iniciou, mas faltam partes dele (não instaladas ou iniciado na pasta errada).",
    mcpxDiag_noReply:
      "O programa iniciou, mas nunca respondeu como um servidor MCP. Talvez não seja um, ou esteja esperando algo.",
    mcpxDiag_notMcp:
      "Este programa é um app web ou uma API, não um servidor MCP: abriu um endereço web em vez de responder. Use-o como Habilidade.",
    mcpxDiag_pathNotFound: "Uma pasta ou arquivo nas configurações não existe. Edite o servidor.",
    mcpxDiag_portInUse:
      "O servidor tenta abrir uma porta de rede que já está em uso, muitas vezes porque outra cópia está rodando. Ligue Compartilhado para rodar só uma cópia.",
    mcpxDiag_pythonVersion: "Ele precisa de outra versão do Python (a 3.11 é a mais segura).",
    mcpxDiag_stdoutNoise:
      "O servidor escreve texto comum onde deveriam ir as mensagens MCP. Procure uma opção --quiet ou stdio, ou avise o autor.",
    mcpxDiag_storeStub:
      "O Windows abriu a Microsoft Store em vez do Python: não há um Python de verdade instalado.",
    mcpxDiag_unknown: "Algo deu errado. O que o servidor mostrou está abaixo.",
    mcpxDownload: "Baixar",
    mcpxEvidence: "Como o Sahkarmi sabe",
    mcpxFix_edit: "Editar servidor",
    mcpxFix_installNode: "Instalar o Node.js para mim",
    mcpxFix_installPython: "Instalar o Python 3.11 para mim",
    mcpxFix_installUv: "Instalar o uv para mim",
    mcpxFix_recheck: "Verificar de novo",
    mcpxFix_reinstall: "Instalar de novo",
    mcpxFix_retryLong: "Tentar de novo (esperar mais)",
    mcpxFix_shared: "Rodar uma cópia para todos",
    mcpxFix_skillRoute: "Usar de outro jeito",
    mcpxFolder: "Pasta",
    mcpxGetIt: "Página de download",
    mcpxGetPexels: "Obter uma chave grátis do Pexels",
    mcpxHeavy:
      "Este é grande (bibliotecas de vídeo, voz ou IA). Rode uma cópia por vez: pode deixar lento um computador com 8 GB de memória.",
    mcpxHeavyServer:
      "Este servidor carrega bibliotecas grandes. Ligue Compartilhado para ele não iniciar uma vez por conversa.",
    mcpxInstallDone: "Instalado. Confira o resultado do teste na lista abaixo e depois ligue.",
    mcpxInstallFailed: "A instalação parou: {reason}",
    mcpxInstallForMe: "Instalar para mim",
    mcpxInstalling: "Instalando… pode levar alguns minutos.",
    mcpxInstallLog: "Mostrar detalhes",
    mcpxKeep: "Manter o meu",
    mcpxKindBuild:
      "É um servidor MCP, mas precisa ser instalado a partir do código-fonte primeiro.",
    mcpxKindHttp: "É um servidor MCP hospedado (um endereço web).",
    mcpxKindNotMcp: "Isto não é um servidor MCP.",
    mcpxKindStdio: "É um servidor MCP: os colegas podem usar as ferramentas dele.",
    mcpxKindUnknown: "O Sahkarmi não conseguiu identificar o que é isto.",
    mcpxLastChecked: "Verificado {time}",
    mcpxNeeds: "Este computador precisa de: {tools}",
    mcpxNeedsTest:
      "Servidor novo: clique em Testar servidor. Você pode ligá-lo quando o teste passar.",
    mcpxNotMcpApi: "Ele roda seu próprio pequeno servidor web (uma API) no seu computador.",
    mcpxNotMcpCli:
      "É um programa que você usa digitando comandos (uma ferramenta de linha de comando).",
    mcpxNotMcpWebapp: "É um app que abre no seu navegador.",
    mcpxNotMcpWhy:
      "Os colegas não podem conectá-lo como ferramentas MCP, e adicioná-lo como servidor MCP só daria erro. O Sahkarmi pode instalá-lo para você e escrever uma Habilidade que ensina os colegas a usá-lo. Você aprova cada execução.",
    mcpxOptional: "opcional",
    mcpxPinned: "Versão verificada: {commit}.",
    mcpxProblemMissingCommand:
      "O Windows não encontra “{command}” neste computador, então os colegas não vão receber as ferramentas deste servidor. Instale-o, ou edite o servidor e use o caminho completo, depois clique em Verificar de novo.",
    mcpxProblemMissingEnv: "Este servidor precisa de {name}. Edite o servidor e adicione.",
    mcpxProblemMissingFile:
      "O arquivo “{path}” não existe. Confira a pasta ou baixe o servidor primeiro.",
    mcpxProblemMissingFolder:
      "A pasta “{path}” não existe. Edite o servidor e use a pasta onde ele realmente está.",
    mcpxProblemPlaceholder:
      "Isto é um modelo: troque “{token}” pelo valor real (por exemplo, a pasta onde o servidor está) e depois ligue.",
    mcpxProblemPlaceholderKey:
      "Isto é um modelo: {key} ainda diz “{token}”. Edite o servidor e coloque o valor real.",
    mcpxProblemStoreStub:
      "“{command}” é só o atalho da Microsoft Store, não um Python de verdade. Instale o Python 3.11 e clique em Verificar de novo.",
    mcpxRecheck: "Verificar de novo",
    mcpxRecheckHint:
      "Acabou de instalar algo? Clique em Verificar de novo: o Sahkarmi procura outra vez, sem precisar reiniciar.",
    mcpxReplace: "Substituir",
    mcpxRequired: "obrigatório",
    mcpxShared:
      "Compartilhado: iniciar uma vez para todos os colegas (economiza memória; para quando ocioso)",
    mcpxShowDetails: "O que o servidor mostrou",
    mcpxSize: "Cerca de {min} a {max}",
    mcpxSizeUnknown: "Tamanho desconhecido",
    mcpxSkillDone: "Pronto. A Habilidade “{name}” está em Configurações › Habilidades.",
    mcpxSkillIntro:
      "Este projeto é um programa comum, não um servidor MCP. O Sahkarmi pode instalá-lo numa pasta própria e escrever uma Habilidade curta, para seus colegas o executarem por você (você aprova cada execução).",
    mcpxSkillKeys:
      "Antes do primeiro vídeo, ele precisa de uma chave grátis do Pexels (vídeos de banco) e de uma IA para escrever o roteiro (sua própria chave ou uma grátis). A voz é grátis.",
    mcpxSkillOutput:
      "Os vídeos prontos ficam na pasta do MoneyPrinterTurbo. Clique em Mostrar na pasta para abri-la.",
    mcpxSkillTitle: "Usar “{name}” como Habilidade",
    mcpxSomeCoworkers: "{count} colegas",
    mcpxSource: "Origem",
    mcpxStep_build: "Compilar",
    mcpxStep_clone: "Baixar o código na versão verificada",
    mcpxStep_dockerPull: "Baixar a imagem Docker",
    mcpxStep_downloadNode: "Baixar o Node.js (portátil) na pasta de ferramentas do Sahkarmi",
    mcpxStep_downloadUv:
      "Baixar o uv (gerenciador de pacotes Python) na pasta de ferramentas do Sahkarmi",
    mcpxStep_npm: "Instalar o pacote Node.js em uma pasta própria",
    mcpxStep_pip: "Instalar o pacote (versão verificada)",
    mcpxStep_pythonInstall: "Obter uma cópia privada do Python (não altera seu sistema)",
    mcpxStep_save: "Salvar o servidor (desligado)",
    mcpxStep_skill: "Adicionar uma Habilidade do Sahkarmi que ensina os colegas a usá-lo",
    mcpxStep_test: "Testar: conectar e listar as ferramentas",
    mcpxStep_venv: "Criar um ambiente Python separado para ele",
    mcpxStep_verify: "Verificar se o programa inicia",
    mcpxTest: "Testar servidor",
    mcpxTestFailed: "O teste falhou: {reason}",
    mcpxTesting: "Testando… a primeira execução pode levar até um minuto enquanto baixa.",
    mcpxTestOk: "Funciona: {count} ferramentas ({names}).",
    mcpxTestOkNone: "Ele inicia, mas não oferece nenhuma ferramenta.",
    mcpxTools: "Ferramentas",
    mcpxUnknownHint:
      "Não foram encontradas configurações MCP, arquivo de pacote nem código MCP. Se o README mostrar um JSON de MCP, cole-o na caixa acima.",
    mcpxUseAsSkill: "Usar como habilidade",
    checkBrowser: "Acompanhar o navegador",
    checkBrowserHint:
      "Clique em Navegador no topo de uma conversa para ver seu colega trabalhando. Clique em Assumir para usá-lo você mesmo.",
    checkProvider: "Conectar uma IA",
    checkProviderAction: "Conectar",
    checkProviderHint: "Seus colegas precisam de uma IA para pensar e responder.",
    checkTask: "Comece sua primeira tarefa",
    checkTaskAction: "Começar uma tarefa",
    checkTaskHint: "Digite o que precisa na caixa da conversa e clique em Enviar.",
    checkTools: "Adicionar Habilidades ou ferramentas",
    checkToolsAction: "Abrir Habilidades",
    checkToolsHint:
      "Habilidades são passos que um colega segue. Servidores MCP conectam ferramentas que seu colega pode usar, como o GitHub.",
    checkWorkflow: "Reutilizar uma rotina",
    checkWorkflowAction: "Abrir Rotinas",
    checkWorkflowHint:
      "Uma rotina executa as mesmas etapas de novo. Importe uma rotina salva para reutilizá-la.",
    crewPickerLabel: "Robô 3D",
    crewPickRobot: "Usar o robô {name}",
    helpAAddNow:
      "Sim. Digite e clique em Adicionar a esta tarefa agora. O colega recebe sua nova instrução e continua a mesma tarefa; não começa do zero. Clique em Enviar se ele deve esperar a tarefa atual terminar.",
    helpAApprovals:
      "Antes de qualquer coisa que envie, publique, pague, exclua ou mude seu computador, o colega pergunta a você. “Permitir uma vez” libera só aquela ação; “Não permitir” a interrompe. Você pode responder aqui ou no Telegram.",
    helpAContact:
      "Escreva para sahkarmi.site@gmail.com contando o que tentou, com uma captura de tela. Você também pode clicar em Fazer um tour para um passeio rápido.",
    helpADescribe:
      "Sim. Em Rotinas, clique em Descrever e diga o que deve acontecer, quando e quem deve fazer. Seu CEO rascunha as etapas; você confere e clica em Salvar. Nada roda antes disso.",
    helpAFirstTask:
      "Escolha um colega à esquerda, digite o que precisa com palavras simples na caixa de baixo e aperte Enter. Respostas, etapas e arquivos aparecem na conversa. Use o clipe para anexar um arquivo e o microfone para falar.",
    helpAFree:
      "Sim. Comece com o modelo grátis, sem login. Para respostas melhores, entre com sua própria conta do Claude, ChatGPT ou Gemini em Configurações › IA e modelos; os limites do seu plano valem ali.",
    helpAInterrupted:
      "A tarefa parou antes de terminar, por exemplo porque o app fechou. Clique em Enviar de novo nessa mensagem para enviá-la outra vez.",
    helpAllDone:
      "Você já experimentou os principais recursos. A ajuda continua aqui quando precisar.",
    helpAModels:
      "Fique com o modelo grátis enquanto testa. Quando quiser respostas melhores, abra Configurações › IA e modelos e entre na sua conta. Cada colega pode usar uma IA diferente pelo menu acima da conversa.",
    helpAPhone:
      "Sim, de dois jeitos grátis, ambos em Configurações › Celular. Mesma Wi-Fi ou Tailscale: libere pedidos, converse e execute rotinas numa página privada no celular; configure uma vez com o app grátis Tailscale e um QR code. Telegram: toque em Aprovar ou Rejeitar, ou envie /pending. Nos dois casos, o Sahkarmi precisa estar rodando no computador (na bandeja já basta).",
    helpAPickModel:
      "Embaixo da caixa de mensagem, escolha a IA desta conversa e o Esforço. Baixo é rápido para tarefas pequenas. Alto ou Máximo pensa mais e faz um trabalho melhor em tarefas grandes, mas demora mais e usa mais do seu limite. Sua escolha fica salva nesta conversa.",
    helpAPrivacy:
      "No seu computador. Suas conversas, arquivos, memória e conhecimento ficam aqui. Uma mensagem vai só para a IA que você escolheu para aquele colega.",
    helpAReadyMade:
      "Sim. Em Rotinas, clique em Prontos para ver 10 tarefas comuns de negócio, como uma checagem semanal de impostos, lembretes de pagamento e um relatório de vendas na segunda. Clique em Usar este, mude o que quiser e salve.",
    helpARerun:
      "Não. Abra a rotina, encontre a etapa na última execução e clique em Executar daqui de novo. Essa etapa e as seguintes rodam de novo; os resultados e aprovações anteriores são reaproveitados.",
    helpARoutine:
      "Uma rotina é um trabalho que roda sozinho: uma lista de etapas, cada uma feita por um colega, com o resultado passado ao próximo. Execute com Executar agora ou num horário marcado, por exemplo toda segunda às 9h.",
    helpASteps:
      "Colega faz uma tarefa: um colega faz o trabalho. Verificar sim / não: um colega responde a uma pergunta, e Não para a rotina ou pula adiante. Perguntar antes: espera sua aprovação. Enviar o resultado: coloca o resultado num arquivo ou no seu Telegram.",
    helpASwitchAccount:
      "Abra Configurações › IA e modelos, clique em Desconectar ao lado do ChatGPT ou do Claude, depois clique em Conectar e entre com a outra conta. Seus colegas, conversas e arquivos continuam como estão. Obs.: o login do ChatGPT é compartilhado com o app Codex neste computador.",
    helpATeamProject:
      "Abra Projeto da equipe, escreva a meta em uma ou duas linhas (por exemplo: fazer um post de oferta de Diwali, uma lista de preços e uma mensagem de WhatsApp para clientes) e clique em Iniciar o projeto. Um líder de equipe planeja as etapas, adiciona um colega para cada tipo de trabalho, e eles trabalham lado a lado. Você vê cada etapa, pode pausar ou parar, e recebe um relatório no final.",
    helpAVoice:
      "Sim. Clique no microfone e escolha o idioma em Vou falar em. Na primeira vez, o Sahkarmi pede para baixar esse idioma uma única vez (depois funciona sem internet). Fale, confira as palavras e envie.",
    helpClose: "Fechar ajuda",
    helpDone: "Concluído",
    helpGettingStarted: "Primeiros passos",
    helpGroupConnect: "Celular, navegador e ferramentas",
    helpGroupFix: "Quando algo dá errado",
    helpGroupRoutines: "Rotinas (trabalho automático)",
    helpGroupSafety: "Aprovações e privacidade",
    helpGroupStart: "Para começar",
    helpGroupTeam: "Sua equipe",
    helpHideChecklist: "Ocultar",
    helpNoResults:
      "Nenhuma resposta para “{query}”. Tente uma palavra mais simples ou escreva para sahkarmi.site@gmail.com.",
    helpOptional: "Opcional",
    helpQAddNow: "Posso adicionar uma instrução enquanto um colega trabalha?",
    helpQApprovals: "Por que um colega me pergunta antes de agir?",
    helpQAssign: "Como escolho quem pode usar um app ou ferramenta?",
    helpQBrowser: "Como os colegas usam sites?",
    helpQCeo: "Como o CEO divide o trabalho?",
    helpQContact: "Ainda preciso de ajuda.",
    helpQCrew: "Como dou um rosto 3D a um colega?",
    helpQDeleteWorkspace: "Como excluo um espaço de trabalho?",
    helpQDescribe: "O Sahkarmi pode criar uma rotina para mim?",
    helpQErrors: "Algo falhou. O que eu faço?",
    helpQFirstTask: "Como dou uma tarefa a um colega?",
    helpQFree: "O Sahkarmi é grátis mesmo?",
    helpQInterrupted: "Minha mensagem diz Interrompida. E agora?",
    helpQMcp: "Como adiciono um servidor de ferramentas (MCP)?",
    helpQModels: "Qual IA devo escolher?",
    helpQPickModel: "Como escolho a IA e o quanto ela pensa?",
    helpQPrivacy: "Onde ficam minhas conversas e arquivos?",
    helpQPublishing: "Como as publicações em redes sociais ficam seguras?",
    helpQReadyMade: "Existem rotinas prontas?",
    helpQRerun: "Uma etapa falhou. Tenho que começar de novo?",
    helpQRoutine: "O que é uma rotina?",
    helpQSlow: "Meu computador está lento. Posso limitar o Sahkarmi?",
    helpQSteps: "O que fazem os tipos de etapa?",
    helpQSwitchAccount: "Como uso outra conta do ChatGPT ou do Claude?",
    helpQTeamProject: "Como faço uma equipe inteira cuidar de uma tarefa grande?",
    helpQTelegram: "Posso usar o Sahkarmi pelo celular?",
    helpQVoice: "Posso falar em bengali ou hindi?",
    helpReset: "Reiniciar orientações",
    helpResetCancel: "Cancelar",
    helpResetConfirm: "Mostrar de novo o cartão de boas-vindas e a lista de passos?",
    helpResetDone: "Pronto. O cartão de boas-vindas vai aparecer numa conversa vazia.",
    helpResetYes: "Sim, reiniciar",
    helpSearch: "Buscar na ajuda",
    helpShowAll: "Mostrar tudo ({count})",
    helpShowChecklist: "Mostrar",
    helpShowFewer: "Mostrar menos",
    helpShowMeAround: "Fazer um tour",
    helpTeamTitle: "Sua equipe",
    helpThisScreen: "Sobre esta tela",
    helpTipAssign:
      "Quem pode usar o quê: Configurações › Atribuições lista cada API, app, habilidade e servidor MCP, quem tem acesso e se está pronto para uso ou o que falta. Clique em Atribuir para dar a todos, a um espaço de trabalho ou a colegas escolhidos.",
    helpTipBrowser:
      "Navegador: cada colega tem seu próprio navegador e logins, então entre uma vez em cada colega que precisa de um site. Páginas sem uso por um tempo dormem para deixar o app leve; elas acordam ao abrir, ainda conectadas.",
    helpTipCeo:
      "CEO: abra o menu do espaço de trabalho no canto superior esquerdo, escolha Equipe e CEO e selecione um colega. Dê uma tarefa a ele; ele distribui o trabalho, junta os resultados e reporta a você. Ele decide aprovações só dos tipos que você marcar, por 24 horas.",
    helpTipCrew:
      "Robôs 3D: abra as Configurações de um colega, clique na foto dele e escolha um robô. Ele se mexe enquanto o colega trabalha. Numa conversa vazia, clique num robô para dá-lo a esse colega.",
    helpTipDeleteWorkspace:
      "Excluir um espaço de trabalho: em Equipe e CEO, escolha mover os colegas dele ou excluí-los também, e confirme. Os arquivos que eles salvaram ficam no seu computador.",
    helpTipErrors:
      "Quando algo falha, a mensagem diz em palavras simples o que aconteceu e o que fazer, por exemplo reconectar um app ou tentar mais tarde.",
    helpTipMcp:
      "Servidores de ferramentas: adicione um em Configurações › Servidores MCP e clique em Testar servidor; ele só liga depois que o teste passa. Se um servidor quebrar durante uma tarefa, o Sahkarmi o deixa de fora por um tempo, avisa qual foi e envia sua mensagem de novo.",
    helpTipMemory:
      "Limite de memória: Configurações › Recursos › Limite de memória. Escolha quanta RAM o Sahkarmi pode usar. Ele avisa cedo, mostra quando o limite será atingido no ritmo atual e faz novos trabalhos em segundo plano esperarem para o computador continuar rápido. Trabalho em andamento nunca é parado.",
    helpTipPublishing:
      "Publicações: na primeira vez que um colega publica no Facebook, Instagram ou LinkedIn, você aprova a conta em que ele está conectado. Depois disso, ele para se outra conta estiver conectada ou se a conta não puder ser confirmada. Você pode remover uma conta vinculada em Equipe e CEO.",
    helpTipsHint:
      "Uma dica curta na primeira vez que você chega a um recurso. Cada uma aparece só uma vez.",
    helpTipsLabel: "Dicas ao lado dos recursos",
    helpTipTelegram:
      "Telegram: depois de parear em Configurações › Celular, toque em Aprovar ou Rejeitar num pedido, ou envie /pending para ver o que está esperando. O Sahkarmi precisa estar aberto no seu computador. Mandar /ceo ao bot envia sua conversa para o CEO.",
    helpTopicsTitle: "Perguntas e respostas",
    screenActivity:
      "Ações que suas regras de permissão bloquearam, perguntaram ou permitiram. Dados secretos são removidos.",
    screenApprovals:
      "Os colegas perguntam aqui antes de pagar, enviar, publicar ou submeter algo. Você decide, aqui ou no Telegram, e cada decisão mostra quem a tomou.",
    screenBusiness: "Metas que você define, como 40 pedidos este mês, e o quanto falta.",
    screenCoworker:
      "Digite uma tarefa na caixa abaixo. Respostas, etapas e arquivos aparecem nesta conversa.",
    screenFiles:
      "Uma pasta que todo colega pode ler e editar. Coloque arquivos aqui para compartilhá-los.",
    screenKnowledge:
      "Seus PDFs e arquivos Word, Excel, PowerPoint e de texto, lidos neste computador. Os colegas pesquisam neles e citam a página. Opcional: baixe um pequeno modelo para busca por significado.",
    screenMarketplace:
      "Colegas e habilidades prontos. Adicione um e a função dele já vem definida.",
    screenMemory:
      "Fatos que seus colegas devem sempre lembrar, como preços ou como você gosta que o trabalho seja feito.",
    screenOrchestrator: "Dê uma meta grande a uma equipe de colegas. Eles dividem o trabalho.",
    screenRoutines:
      "Uma rotina executa etapas entre colegas, em ordem. Importe uma rotina salva para reutilizá-la.",
    screenSchedules:
      "Tarefas marcadas para rodar mais tarde ou repetir, como um relatório diário. Ligue ou desligue.",
    screenSettings:
      "Conecte uma IA, adicione habilidades e ferramentas, entregue-as aos colegas em Atribuições, defina o limite de memória em Recursos e mude idioma e permissões.",
    screenTasks:
      "Trabalho recente de todos os colegas. Você também pode pedir algo novo a qualquer colega.",
    screenUsage: "Quanto do limite de cada IA seus colegas já usaram.",
    tipApproval:
      "Seu colega está perguntando antes de agir. “Permitir uma vez” deixa fazer só esta coisa; “Não permitir” a interrompe. Nada acontece até você escolher.",
    tipChatFollowUp:
      "Não ficou bom? É só responder com suas palavras, como “deixe mais curto” ou “escreva em outro idioma”. Seu colega continua na mesma tarefa.",
    tipGotIt: "Entendi",
    tipKnowledge:
      "Adicione aqui sua lista de preços, políticas ou anotações. Os colegas respondem com base neles e mostram de qual arquivo veio a resposta.",
    tipMarketplace:
      "Escolha um colega que combine com seu trabalho e clique em Adicionar. Ele entra na sua equipe pronto para usar, e você pode mudá-lo quando quiser.",
    tipModels:
      "Não sabe o que escolher? O modelo grátis funciona sem login. Depois, entre com sua própria conta do Claude, ChatGPT ou Gemini para respostas melhores.",
    tipRoutineEditor:
      "Cada etapa vai para um colega e passa o resultado ao próximo. Coloque “Perguntar antes” antes de qualquer coisa que envie, publique ou pague. Nada roda até você Salvar.",
    tipRoutineRun:
      "Cada execução aparece aqui. Se uma etapa deu errado, clique em Executar daqui de novo nessa etapa; as etapas anteriores não são refeitas.",
    tipRoutinesStart:
      "Novo nas rotinas? Clique em Prontos para começar de uma já feita, ou em Descrever e diga o que quer com suas palavras.",
    tipSchedules:
      "Faça uma tarefa se repetir sozinha: escolha um colega, escreva a tarefa e escolha quando. O Sahkarmi precisa estar aberto nesse horário.",
    tipTurnOff: "Desligar dicas",
    tourApprovalsBody: "Antes de pagar, enviar ou publicar, o colega pede o seu OK aqui.",
    tourApprovalsTitle: "Veja o que precisa de você",
    tourBack: "Voltar",
    tourBrowserBody:
      "Abra o navegador próprio deste colega para ver os sites que ele usa, entrar por ele ou assumir o controle.",
    tourBrowserTitle: "Veja seu colega trabalhando",
    tourComposerBody:
      "Digite o que precisa e clique em Enviar. Seu colega começa a trabalhar nisso.",
    tourComposerTitle: "Comece uma tarefa aqui",
    tourFinish: "Concluir",
    tourNext: "Próximo",
    tourSkip: "Pular",
    tourStep: "Etapa {current} de {total}",
    usageAskNo: "Não, obrigado",
    usageAskTitle: "Nos ajuda a contar os usuários do Sahkarmi?",
    usageAskYes: "Sim, pode contar",
    usageCountHelp:
      "Uma vez por dia, o Sahkarmi envia um número aleatório criado para esta cópia, a versão do app, como ele foi instalado e seu fuso horário. Nunca seu nome, conversas, arquivos ou contas. Desligue quando quiser.",
    usageCountLabel: "Contar como usuário diário",
    usageCountSaveFailed: "Não foi possível salvar esta escolha. Tente de novo em instantes.",
    welcomeBody:
      "Seus colegas de IA podem ajudar você a trabalhar com informações, usar ferramentas e automatizar tarefas.",
    welcomeConnect: "Conectar uma IA",
    welcomeExplore: "Explorar recursos",
    welcomeNeedsProvider: "Conecte uma IA para começar a usar seu colega de IA.",
    welcomeNotNow: "Agora não",
    welcomeStart: "Começar uma tarefa",
    welcomeTitle: "Bem-vindo ao Sahkarmi",
  },
  ru: {
    engineAutoTurnsHint:
      "Sahkarmi решает каждый раз, когда коллега начинает работу: столько, сколько вмещает свободная память компьютера, оставляя 1,5 GB системе и вашим приложениям. Хотя бы один работает всегда.",
    engineAutoTurnsLabel: "Авто: по свободной памяти",
    engineCheckHint:
      "Запускается в общей папке после каждой задачи, только если это позволяют ваши правила разрешений. Оставьте пустым, чтобы пропустить.",
    engineCheckLabel: "Команда проверки (для программных проектов, необязательно)",
    engineCheckPlaceholder: "Например: npm test",
    engineDismiss: "Скрыть",
    engineInterruptedBody: "Sahkarmi закрылся (или ИИ остановился), пока {name} работал над ней.",
    engineInterruptedTitle: "Эта задача прервалась, не завершившись",
    engineMaxTurnsHint:
      "Остальные ждут своей очереди и начинают, как только кто-то закончит. Уменьшите на медленном компьютере или с 8 GB памяти.",
    engineMaxTurnsLabel: "Сколько коллег работают одновременно",
    enginePlannedByCeo: "План: {name}",
    enginePlannedByTemplate: "Стандартный план",
    engineReplanned: "План возвращён CEO на доработку {count} раз(а)",
    engineReviewTitle: "Второе мнение",
    engineRunAgain: "Запустить снова",
    engineSaved: "Сохранено",
    engineSettingsTitle: "Сколько ресурсов компьютера могут брать коллеги",
    engineUnverifiedHint:
      "Sahkarmi не смог сам проверить результат: в ответе не указаны файлы для проверки.",
    engineVerdictFailed: "Проверка не пройдена",
    engineVerdictPassed: "Проверено",
    engineVerdictUnverified: "Не проверено",
    engineWatchdogHint:
      "Коллега, который столько времени ничего не пишет и не делает, останавливается, если только он не ждёт вашего согласования.",
    engineWatchdogLabel: "Останавливать коллегу без прогресса через (минут)",
    maxStepsHint:
      "Claude делает паузу после стольких шагов, чтобы не повторяться бесконечно; попросите его продолжить. Для долгих задач увеличьте.",
    maxStepsLabel: "Максимум шагов до паузы Claude",
    memoryAutomatic: "Автоматически",
    memoryAutomaticHint:
      "Без лимита приложения: Sahkarmi лишь следит за свободной памятью компьютера.",
    memoryCustomLabel: "Свой лимит (GB)",
    memoryForecast:
      "При нынешнем росте (+{rate} MB в минуту) лимит будет достигнут примерно через {minutes} мин.",
    memoryIntro:
      "Сколько RAM могут занимать вместе Sahkarmi и запущенные им программы коллег. Уже идущая работа из-за памяти не останавливается; новая фоновая работа ждёт, а простаивающие программы закрываются, освобождая место.",
    memoryLevelOk: "В пределах лимита",
    memoryLevelOver: "Лимит достигнут: фоновая работа ждёт",
    memoryLevelWarn: "Близко к лимиту: экономим память",
    memoryLimitTitle: "Лимит памяти",
    memoryMeasuring: "Измеряем…",
    memoryPcLow: "На этом компьютере мало свободной памяти",
    memoryProcesses: "Программ: {count}",
    memoryRecommended: "Рекомендуем для этого компьютера: {limit}",
    memoryUseSuggestion: "Применить",
    memoryUsing: "Sahkarmi использует {used} из {limit}",
    memoryUsingNoLimit: "Sahkarmi использует {used} · свободно {free} из {total}",
    memoryWarnHint:
      "С этого уровня простаивающие программы коллег закрываются, а фоновая работа ждёт.",
    memoryWarnLabel: "Предупреждать и экономить память с (% от лимита)",
    memoryWhere: "На что уходит память",
    meterCpu: "Процессор {percent}%",
    meterPages: "Активных страниц браузера: {count}",
    performanceByCoworker: "По коллегам",
    performanceByModel: "По моделям",
    performanceDone: "Готово",
    performanceEmpty: "Завершённых ответов пока нет.",
    performanceFailed: "Ошибка",
    performanceHide: "Скрыть показатели",
    performanceIntro:
      "Как прошли ответы коллег на этом компьютере: время, число шагов и итог. Хранится только здесь; никуда не отправляется.",
    performanceMedian: "Обычное время",
    performanceRecent: "Последние ответы",
    performanceRefresh: "Обновить",
    performanceShow: "Показать показатели",
    performanceTitle: "Показатели",
    performanceTools: "Шагов на ответ",
    performanceTurns: "Ответы",
    teamCancel: "Отмена",
    teamCopied: "Скопировано",
    teamCopyReport: "Копировать отчёт",
    teamEffortHint:
      "Больше усилий — дольше думает и лучше работает, но занимает больше времени и расходует больше вашего лимита.",
    teamEffortLabel: "Усилие",
    teamLead: "Руководитель: {name}",
    teamLogTitle: "Что произошло",
    teamMembersTitle: "Кто над этим работает",
    teamModelHint:
      "Этот ИИ используют руководитель команды и новые коллеги в ней. Уже имеющиеся коллеги сохраняют свой. Для больших целей выберите платный ИИ: бесплатные останавливаются, когда кончается дневной лимит.",
    teamModelLabel: "Модель ИИ команды",
    teamNeedsYou: "Команда ждёт вашего ОК, чтобы продолжить:",
    teamOpenToDecide: "Открыть и решить",
    teamPause: "Пауза",
    teamPlanning: "{name} читает вашу цель и планирует шаги…",
    teamReportTitle: "Итоговый отчёт",
    teamResult: "Что они вернули",
    teamResume: "Продолжить",
    teamRunsTitle: "Ваши проекты",
    teamStartFailed: "Проект не удалось запустить: {reason}",
    teamStarting: "Запускаем…",
    teamStatusBlocked: "Заблокировано",
    teamStatusCompleted: "Готово",
    teamStatusFailed: "Ошибка",
    teamStatusIdle: "Готов",
    teamStatusPaused: "На паузе",
    teamStatusPending: "Ожидает",
    teamStatusPlanning: "Планирование",
    teamStatusRepairing: "Исправление",
    teamStatusRunning: "В работе",
    teamStatusWaiting: "Ожидает",
    teamStepsTitle: "Шаги",
    teamWaiting:
      "Ждёт вашего ОК по «{title}». Решите на экране «Согласования» или в Telegram; после этого проект продолжится сам.",
    intelAccuracy: "Прогнозов, сверенных с фактом: {scored}.",
    intelAddNote: "Добавить заметку",
    intelAdvice: "совет",
    intelAnalyse: "Проверить план",
    intelApplied: "применено",
    intelAskButton: "Оценить коллег",
    intelAskHint:
      "Опишите задачу. Sahkarmi расставит коллег этого рабочего пространства по их опыту в такой работе. Только совет: ничего не отправляется.",
    intelAskPlaceholder: "Например: подготовить ежемесячный отчёт о продажах",
    intelAskTitle: "Кому это поручить?",
    intelBad: "Плохо",
    intelBottlenecks: "Где застревает работа (30 дней)",
    intelCancel: "Отмена",
    intelColCoworker: "Коллега",
    intelColFailed: "Ошибки",
    intelColKind: "Вид работы",
    intelColScore: "Оценка",
    intelColSuccess: "Успех",
    intelColTasks: "Задачи",
    intelColTime: "Обычное время",
    intelColVerified: "Проверено",
    intelColWait: "Ожидание",
    intelConfidence: "Уверенность: {level}",
    intelControlsHint:
      "Если выключить Аналитику в Настройки › Функции, она сразу остановится. Можно также вернуть прогноз сбоев к прежней версии или забыть всё, что выучено в этом рабочем пространстве.",
    intelControlsTitle: "Отменить обучение",
    intelCritical: "самая длинная цепочка",
    intelDecisionsEmpty: "Решений пока нет. Их создают командные запуски.",
    intelDecisionsTitle: "Решения",
    intelDelete: "Удалить",
    intelDurationError:
      "Оценки времени обычно ошибались примерно на {percent}% на {count} задачах.",
    intelEdit: "Исправить",
    intelExclude: "Не учитывать",
    intelFailureRisk: "Вероятность сбоя: {percent}%",
    intelForecastTitle: "Прогноз",
    intelGood: "Хорошо",
    intelGradeFailed: "Ошибка",
    intelGradeInconclusive: "Нельзя проверить",
    intelGradePartial: "Проверено частично",
    intelGradeRunning: "Выполняется",
    intelGrades:
      "Проверено {verified} · частично {partial} · ошибки {failed} · нельзя проверить {inconclusive}",
    intelGradeVerified: "Проверено",
    intelInclude: "Учитывать снова",
    intelIssues: "Найденные проблемы",
    intelKindOfWork: "Вид работы: {category}",
    intelLastError: "Последняя проблема: {error}",
    intelLearnable:
      "{labelled} из {finished} завершённых работ чему-то учат ({feedback} с вашими 👍/👎, {excluded} не учитываются).",
    intelLoading: "Загрузка…",
    intelMemory:
      "Память: свободно {free} MB из {total} MB ({pressure}). Тяжёлому ходу коллеги нужно около {heavy} MB.",
    intelModeAdaptive: "Учится и подстраивается",
    intelModeHintAdaptive:
      "Командные запуски могут передать задачу коллеге с явно лучшим опытом, дать другим коллегам пробные задачи, если обычный исполнитель плохо справляется с таким видом работы, заменить удалённого коллегу и остановить задачу, которая дважды сломалась одинаково. Каждое решение показано ниже.",
    intelModeHintObserve:
      "Sahkarmi записывает завершённую работу, учится на ней и даёт советы. Ничего не меняет. Адаптивные командные запуски включаются в Настройки › Функции.",
    intelModeHintOff:
      "Ничего не записывается. Включите «Аналитика: учиться на завершённой работе» в Настройки › Функции.",
    intelModelNotUseful:
      "Не используется: после {updates} примеров прогноз пока не лучше простого среднего. Вместо него берётся собственный опыт каждого коллеги.",
    intelModelNotYet:
      "Обучение: примеров пока {updates}. Прогноз включается только после 30 примеров и только если он точнее простой доли сбоев.",
    intelModelTitle: "Прогноз сбоев",
    intelModelUseful:
      "Используется: обучен на {updates} примерах. Прогнозирует лучше простого среднего.",
    intelModeObserve: "Наблюдение",
    intelModeOff: "Выкл.",
    intelNoErrors: "Повторяющихся ошибок нет.",
    intelNoIssues: "Проблем не найдено.",
    intelNoOverload: "Никто из коллег не перегружен.",
    intelNoteFact: "Факт",
    intelNotePlaceholder: "напр. Эмма ведёт все дела по GST",
    intelNotePreference: "Предпочтение",
    intelNotesEmpty: "Заметок пока нет.",
    intelNotesHint:
      "Короткие заметки по завершённой работе. Слова самого коллеги помечаются как непроверенные и не используются для решений. Любую заметку можно исправить или удалить.",
    intelNotesTitle: "Заметки и уроки",
    intelPick: "Выбор: {name}",
    intelPlanSummary:
      "{steps} шагов в {layers} этапах, до {parallel} одновременно. Осталось примерно: {time}. Вероятность, что все оставшиеся шаги пройдут: {chance}%.",
    intelPredictedVsActual: "Прогноз риска {predicted}% · заняло {took} (оценка {estimated})",
    intelQueueRow: "{name}: ждут {queued}, разбор примерно за {wait}",
    intelRecentEmpty: "Пока ничего не записано. Здесь появится завершённая работа коллег.",
    intelRecentTitle: "Последняя работа и подтверждения",
    intelRecorded: "Работа записана",
    intelRecordEmpty: "В этом рабочем пространстве ещё нет записанной завершённой работы.",
    intelRecordTitle: "Опыт по видам работы",
    intelRefresh: "Обновить",
    intelRepeatedErrors: "Повторяющиеся ошибки (14 дней)",
    intelReset: "Забыть всё обучение",
    intelResetConfirm:
      "Удалить все записи, заметки, решения и прогноз сбоев для этого рабочего пространства? Чаты и файлы не затрагиваются. Это нельзя отменить.",
    intelResourcesHint:
      "Измерено на этом компьютере, а не оценено. Время процессора может включать другую работу, шедшую в тот же момент.",
    intelResourcesTitle: "Сколько это стоит ресурсов",
    intelResourcesTotals:
      "Действий: {ops}, всего {ms} мс, процессорного времени {cpu} мс. Sahkarmi занимает {rss} MB памяти компьютера. Сохранённые данные: {db}.",
    intelRollback: "Вернуть версию",
    intelRollbackNone: "Прежних версий пока нет.",
    intelRoutingTitle: "Кто какую задачу получает в командном проекте",
    intelRunsEmpty: "Командных запусков пока нет.",
    intelRunsHint:
      "Проверяет план командного запуска: порядок, самую длинную цепочку шагов, прогноз времени, риски и проблемы вроде циклов или двух задач, пишущих в один файл.",
    intelRunsTitle: "Проверка плана команды",
    intelRuntimes: "Sahkarmi и его ИИ-инструменты сейчас",
    intelSave: "Сохранить",
    intelSimilar: "Похожая прошлая работа",
    intelSourceEstimate: "оценка",
    intelSourceHistory: "измерено",
    intelSourceModel: "модель",
    intelStatusTitle: "Что известно",
    intelStorage: "Записей: {outcomes}, заметок: {experiences}, на диске: {size}.",
    intelSuggestions: "Предлагаемые изменения",
    intelTypicalTime: "Обычное время: {median} (медленно: {slow})",
    mcpxAdapter: "Подключить его веб-API",
    mcpxAdapterAdd: "Добавить адаптер (выкл.)",
    mcpxAdapterNote:
      "Sahkarmi пишет небольшой MCP-адаптер, который обращается к веб-API этого проекта только на этом компьютере (127.0.0.1). Сначала сами запустите сервер проекта, затем нажмите «Проверить сервер».",
    mcpxAddCandidate: "Добавить",
    mcpxAddedOff:
      "Новый сервер остаётся выключенным, пока не пройдёт «Проверить сервер». Sahkarmi запускает проверку сразу после добавления.",
    mcpxAllCoworkers: "Все коллеги",
    mcpxApprove: "Одобрить и установить",
    mcpxApproveNote:
      "Выполняются только эти шаги и в этом порядке. Ничего не копируется из README, и ничего за пределами этой папки и папки инструментов Sahkarmi не меняется.",
    mcpxApproveTitle: "Одобрить установку?",
    mcpxCandidateTemplate: "Это ещё шаблон ({tokens}): заполните эти поля.",
    mcpxChooseCoworkers: "Какие коллеги получат этот сервер",
    mcpxChooseWay: "Выберите способ запуска",
    mcpxConflict: "{names} уже есть. Заменить вставленным?",
    mcpxCoworkers: "Коллеги",
    mcpxCwd: "Папка запуска (необязательно)",
    mcpxDiag_auth:
      "Сервер сообщает, что ключ или токен отсутствует или неверен. Измените сервер и проверьте его.",
    mcpxDiag_buildTools:
      "Нужны средства сборки (компиляторы C++ или Rust), которые Sahkarmi не устанавливает. Выберите готовый пакет или другой сервер.",
    mcpxDiag_commandNotFound:
      "Программу не удалось запустить: она не установлена или Sahkarmi её не находит. Установите её и нажмите «Проверить снова».",
    mcpxDiag_exited: "Сервер остановился сразу после запуска. Что он вывел — ниже.",
    mcpxDiag_firstRunTimeout:
      "Скорее всего, при первом запуске он ещё скачивал файлы. Попробуйте снова и подождите подольше.",
    mcpxDiag_longPath:
      "Путь к файлу оказался длиннее, чем позволяет Windows (260 символов). Теперь Sahkarmi ставит в папку с коротким путём: нажмите «Установить снова». Или включите длинные пути в Windows.",
    mcpxDiag_moduleMissing:
      "Сервер запустился, но его частей не хватает (не установлены или запуск не из той папки).",
    mcpxDiag_noReply:
      "Программа запустилась, но так и не ответила как MCP-сервер. Возможно, это не он, или она чего-то ждёт.",
    mcpxDiag_notMcp:
      "Это веб-приложение или API, а не MCP-сервер: вместо ответа оно открыло веб-адрес. Используйте его как навык.",
    mcpxDiag_pathNotFound: "Папки или файла из настроек не существует. Измените сервер.",
    mcpxDiag_portInUse:
      "Сервер пытается занять сетевой порт, который уже занят, часто потому что работает другая копия. Включите «Общий», чтобы работала только одна копия.",
    mcpxDiag_pythonVersion: "Нужна другая версия Python (надёжнее всего 3.11).",
    mcpxDiag_stdoutNoise:
      "Сервер выводит обычный текст туда, где должны идти сообщения MCP. Поищите параметр --quiet или stdio или напишите автору.",
    mcpxDiag_storeStub:
      "Windows открыла Microsoft Store вместо Python: настоящий Python не установлен.",
    mcpxDiag_unknown: "Что-то пошло не так. Что вывел сервер — ниже.",
    mcpxDownload: "Скачать",
    mcpxEvidence: "Откуда Sahkarmi это знает",
    mcpxFix_edit: "Изменить сервер",
    mcpxFix_installNode: "Установить Node.js за меня",
    mcpxFix_installPython: "Установить Python 3.11 за меня",
    mcpxFix_installUv: "Установить uv за меня",
    mcpxFix_recheck: "Проверить снова",
    mcpxFix_reinstall: "Установить снова",
    mcpxFix_retryLong: "Повторить (ждать дольше)",
    mcpxFix_shared: "Одна копия для всех",
    mcpxFix_skillRoute: "Использовать иначе",
    mcpxFolder: "Папка",
    mcpxGetIt: "Страница загрузки",
    mcpxGetPexels: "Получить бесплатный ключ Pexels",
    mcpxHeavy:
      "Этот сервер большой (видео, речь или библиотеки ИИ). Запускайте по одной копии: он может замедлить компьютер с 8 GB памяти.",
    mcpxHeavyServer:
      "Этот сервер загружает большие библиотеки. Включите «Общий», чтобы он не запускался заново для каждого чата.",
    mcpxInstallDone: "Установлено. Посмотрите результат проверки в списке ниже и включите сервер.",
    mcpxInstallFailed: "Установка остановилась: {reason}",
    mcpxInstallForMe: "Установить за меня",
    mcpxInstalling: "Устанавливаем… это может занять несколько минут.",
    mcpxInstallLog: "Подробности",
    mcpxKeep: "Оставить мой",
    mcpxKindBuild: "Это MCP-сервер, но сначала его нужно собрать из исходников.",
    mcpxKindHttp: "Это MCP-сервер в интернете (веб-адрес).",
    mcpxKindNotMcp: "Это не MCP-сервер.",
    mcpxKindStdio: "Это MCP-сервер: коллеги могут пользоваться его инструментами.",
    mcpxKindUnknown: "Sahkarmi не смог определить, что это.",
    mcpxLastChecked: "Проверено {time}",
    mcpxNeeds: "Этому компьютеру нужно: {tools}",
    mcpxNeedsTest:
      "Новый сервер: нажмите «Проверить сервер». Включить его можно после успешной проверки.",
    mcpxNotMcpApi: "Он запускает на вашем компьютере собственный небольшой веб-сервер (API).",
    mcpxNotMcpCli:
      "Это программа, которой управляют набранными командами (инструмент командной строки).",
    mcpxNotMcpWebapp: "Это приложение, которое открывается в браузере.",
    mcpxNotMcpWhy:
      "Коллеги не могут подключить его как инструменты MCP, а добавление как MCP-сервера просто не сработает. Sahkarmi может установить его за вас и написать навык, объясняющий коллегам, как его запускать. Каждый запуск одобряете вы.",
    mcpxOptional: "необязательно",
    mcpxPinned: "Проверенная версия: {commit}.",
    mcpxProblemMissingCommand:
      "Windows не находит «{command}» на этом компьютере, поэтому коллеги не получат инструменты сервера. Установите программу или измените сервер, указав полный путь, затем нажмите «Проверить снова».",
    mcpxProblemMissingEnv: "Этому серверу нужно {name}. Измените сервер и добавьте это.",
    mcpxProblemMissingFile:
      "Файла «{path}» не существует. Проверьте папку или сначала скачайте сервер.",
    mcpxProblemMissingFolder:
      "Папки «{path}» не существует. Измените сервер и укажите папку, где он на самом деле лежит.",
    mcpxProblemPlaceholder:
      "Это шаблон: замените «{token}» настоящим значением (например, папкой с сервером), затем включите его.",
    mcpxProblemPlaceholderKey:
      "Это шаблон: в {key} всё ещё написано «{token}». Измените сервер и впишите настоящее значение.",
    mcpxProblemStoreStub:
      "«{command}» — это лишь ярлык Microsoft Store, а не настоящий Python. Установите Python 3.11 и нажмите «Проверить снова».",
    mcpxRecheck: "Проверить снова",
    mcpxRecheckHint:
      "Только что что-то установили? Нажмите «Проверить снова»: Sahkarmi поищет ещё раз, перезапуск не нужен.",
    mcpxReplace: "Заменить",
    mcpxRequired: "обязательно",
    mcpxShared: "Общий: один запуск для всех коллег (экономит память; останавливается при простое)",
    mcpxShowDetails: "Что вывел сервер",
    mcpxSize: "Примерно от {min} до {max}",
    mcpxSizeUnknown: "Размер неизвестен",
    mcpxSkillDone: "Готово. Навык «{name}» находится в Настройки › Навыки.",
    mcpxSkillIntro:
      "Этот проект — обычная программа, а не MCP-сервер. Sahkarmi может установить её в отдельную папку и написать короткий навык, чтобы коллеги запускали её за вас (каждый запуск одобряете вы).",
    mcpxSkillKeys:
      "Перед первым видео нужен бесплатный ключ Pexels (стоковые видео) и ИИ для сценария (ваш ключ или бесплатный). Голос бесплатный.",
    mcpxSkillOutput:
      "Готовые видео сохраняются в папке MoneyPrinterTurbo. Нажмите «Показать в папке», чтобы открыть её.",
    mcpxSkillTitle: "Использовать «{name}» как навык",
    mcpxSomeCoworkers: "Коллег: {count}",
    mcpxSource: "Источник",
    mcpxStep_build: "Собрать",
    mcpxStep_clone: "Скачать код проверенной версии",
    mcpxStep_dockerPull: "Скачать образ Docker",
    mcpxStep_downloadNode: "Скачать Node.js (портативный) в папку инструментов Sahkarmi",
    mcpxStep_downloadUv: "Скачать uv (менеджер пакетов Python) в папку инструментов Sahkarmi",
    mcpxStep_npm: "Установить пакет Node.js в отдельную папку",
    mcpxStep_pip: "Установить пакет (проверенная версия)",
    mcpxStep_pythonInstall: "Получить личную копию Python (система не меняется)",
    mcpxStep_save: "Сохранить сервер (выключенным)",
    mcpxStep_skill: "Добавить навык Sahkarmi, объясняющий коллегам, как этим пользоваться",
    mcpxStep_test: "Проверить: подключиться и получить список инструментов",
    mcpxStep_venv: "Создать для него отдельное окружение Python",
    mcpxStep_verify: "Проверить, что программа запускается",
    mcpxTest: "Проверить сервер",
    mcpxTestFailed: "Проверка не пройдена: {reason}",
    mcpxTesting: "Проверяем… первый запуск может занять до минуты, пока идёт загрузка.",
    mcpxTestOk: "Работает: инструментов {count} ({names}).",
    mcpxTestOkNone: "Запускается, но инструментов не предлагает.",
    mcpxTools: "Инструменты",
    mcpxUnknownHint:
      "Не найдено ни настроек MCP, ни файла пакета, ни кода MCP. Если в README есть JSON для MCP, вставьте его в поле выше.",
    mcpxUseAsSkill: "Использовать как навык",
    checkBrowser: "Смотреть браузер",
    checkBrowserHint:
      "Нажмите «Браузер» вверху чата, чтобы наблюдать за коллегой. Нажмите «Взять управление», чтобы работать самому.",
    checkProvider: "Подключите ИИ",
    checkProviderAction: "Подключить",
    checkProviderHint: "Коллегам нужен ИИ, чтобы думать и отвечать.",
    checkTask: "Начните первую задачу",
    checkTaskAction: "Начать задачу",
    checkTaskHint: "Напишите, что нужно, в поле чата и нажмите «Отправить».",
    checkTools: "Добавьте навыки или инструменты",
    checkToolsAction: "Открыть навыки",
    checkToolsHint:
      "Навыки — это шаги, которым следует коллега. MCP-серверы подключают инструменты, которыми он может пользоваться, например GitHub.",
    checkWorkflow: "Повторите рутину",
    checkWorkflowAction: "Открыть рутины",
    checkWorkflowHint:
      "Рутина снова выполняет те же шаги. Импортируйте сохранённую рутину, чтобы использовать её повторно.",
    crewPickerLabel: "3D-робот",
    crewPickRobot: "Взять робота {name}",
    helpAAddNow:
      "Да. Напишите и нажмите «Добавить в эту задачу сейчас». Коллега примет новое указание и продолжит ту же задачу, не начиная заново. Нажмите «Отправить», если нужно подождать, пока текущая задача закончится.",
    helpAApprovals:
      "Прежде чем что-то отправить, опубликовать, оплатить, удалить или изменить на компьютере, коллега спрашивает вас. «Разрешить один раз» разрешает только это действие; «Не разрешать» останавливает его. Ответить можно здесь или в Telegram.",
    helpAContact:
      "Напишите нам на sahkarmi.site@gmail.com, что вы пробовали, и приложите скриншот. Можно также нажать «Покажите, что здесь есть» для короткой экскурсии.",
    helpADescribe:
      "Да. В разделе «Рутины» нажмите «Описать» и расскажите, что должно происходить, когда и кто это делает. CEO набросает шаги; вы их проверяете и нажимаете «Сохранить». До этого ничего не запускается.",
    helpAFirstTask:
      "Выберите коллегу слева, напишите простыми словами, что нужно, в поле внизу и нажмите Enter. Ответы, шаги и файлы появятся в чате. Скрепка добавляет файл, микрофон — голос.",
    helpAFree:
      "Да. Начните с бесплатной модели, вход не нужен. Для более сильных ответов войдите в свой аккаунт Claude, ChatGPT или Gemini в Настройки › ИИ и модели; там действуют лимиты вашего тарифа.",
    helpAInterrupted:
      "Задача остановилась до завершения, например потому что приложение закрылось. Нажмите «Отправить» у этого сообщения ещё раз, чтобы отправить его повторно.",
    helpAllDone: "Вы попробовали основные функции. Справка остаётся здесь, когда понадобится.",
    helpAModels:
      "Пока пробуете, оставьте бесплатную модель. Когда захотите ответы получше, откройте Настройки › ИИ и модели и войдите. Каждый коллега может использовать свой ИИ из меню над его чатом.",
    helpAPhone:
      "Да, двумя бесплатными способами, оба в Настройки › Телефон. Та же Wi-Fi или Tailscale: одобряйте запросы, общайтесь и запускайте рутины с личной страницы на телефоне; настраивается один раз через бесплатное приложение Tailscale и QR-код. Telegram: нажмите «Одобрить» или «Отклонить» либо отправьте /pending. В любом случае Sahkarmi должен работать на компьютере (достаточно значка в трее).",
    helpAPickModel:
      "Под полем сообщения выберите ИИ для этого чата и его усилие. Низкое — быстро для мелких задач. Высокое или Макс. думает дольше и лучше справляется с большими задачами, но занимает больше времени и тратит больше вашего лимита. Выбор сохраняется для этого чата.",
    helpAPrivacy:
      "На вашем компьютере. Чаты, файлы, память и знания остаются здесь. Сообщение уходит только тому ИИ, который вы выбрали для этого коллеги.",
    helpAReadyMade:
      "Да. В разделе «Рутины» нажмите «Готовые» — там 10 частых бизнес-задач, например еженедельная налоговая проверка, напоминания об оплате и отчёт о продажах по понедельникам. Нажмите «Взять эту», измените что нужно и сохраните.",
    helpARerun:
      "Нет. Откройте рутину, найдите шаг в последнем запуске и нажмите «Перезапустить отсюда». Этот шаг и следующие выполнятся снова; прежние результаты и согласования используются повторно.",
    helpARoutine:
      "Рутина — это работа, которая выполняется сама: список шагов, каждый делает один коллега и передаёт результат следующему. Запускайте кнопкой «Запустить сейчас» или по расписанию, например каждый понедельник в 9 утра.",
    helpASteps:
      "Коллега выполняет задачу: коллега делает работу. Проверка да / нет: коллега отвечает на вопрос, и «Нет» останавливает рутину или переходит дальше. Сначала спросить меня: ждёт вашего согласования. Отправить результат: сохраняет результат в файл или шлёт в ваш Telegram.",
    helpASwitchAccount:
      "Откройте Настройки › ИИ и модели, нажмите «Отключить» рядом с ChatGPT или Claude, затем «Подключить» и войдите в другой аккаунт. Коллеги, чаты и файлы останутся как есть. Учтите: вход в ChatGPT общий с приложением Codex на этом компьютере.",
    helpATeamProject:
      "Откройте «Командный проект», опишите цель в одной-двух строках (например: сделать пост с предложением к Diwali, прайс-лист и сообщение в WhatsApp для клиентов) и нажмите «Запустить проект». Руководитель команды спланирует шаги, добавит коллегу для каждого вида работы, и они будут работать параллельно. Вы видите каждый шаг, можете поставить на паузу или остановить и получите один отчёт в конце.",
    helpAVoice:
      "Да. Нажмите микрофон и выберите язык в пункте «Я буду говорить на». В первый раз Sahkarmi попросит один раз скачать этот язык (потом он работает без интернета). Говорите, проверьте текст и отправьте.",
    helpClose: "Закрыть справку",
    helpDone: "Готово",
    helpGettingStarted: "С чего начать",
    helpGroupConnect: "Телефон, браузер и инструменты",
    helpGroupFix: "Если что-то пошло не так",
    helpGroupRoutines: "Рутины (автоматическая работа)",
    helpGroupSafety: "Согласования и приватность",
    helpGroupStart: "Первые шаги",
    helpGroupTeam: "Ваша команда",
    helpHideChecklist: "Скрыть",
    helpNoResults:
      "Нет ответа по запросу «{query}». Попробуйте слово попроще или напишите нам на sahkarmi.site@gmail.com.",
    helpOptional: "Необязательно",
    helpQAddNow: "Можно ли добавить указание, пока коллега работает?",
    helpQApprovals: "Почему коллега спрашивает меня, прежде чем действовать?",
    helpQAssign: "Как выбрать, кто может пользоваться приложением или инструментом?",
    helpQBrowser: "Как коллеги работают с сайтами?",
    helpQCeo: "Как CEO распределяет работу?",
    helpQContact: "Мне всё ещё нужна помощь.",
    helpQCrew: "Как дать коллеге 3D-лицо?",
    helpQDeleteWorkspace: "Как удалить рабочее пространство?",
    helpQDescribe: "Может ли Sahkarmi составить рутину за меня?",
    helpQErrors: "Что-то не получилось. Что делать?",
    helpQFirstTask: "Как дать коллеге задачу?",
    helpQFree: "Sahkarmi правда бесплатный?",
    helpQInterrupted: "В сообщении написано «Прервано». Что теперь?",
    helpQMcp: "Как добавить сервер инструментов (MCP)?",
    helpQModels: "Какой ИИ выбрать?",
    helpQPickModel: "Как выбрать ИИ и насколько усердно он думает?",
    helpQPrivacy: "Где хранятся мои чаты и файлы?",
    helpQPublishing: "Как публикации в соцсетях защищены?",
    helpQReadyMade: "Есть ли готовые рутины?",
    helpQRerun: "Один шаг не сработал. Начинать заново?",
    helpQRoutine: "Что такое рутина?",
    helpQSlow: "Компьютер тормозит. Можно ограничить Sahkarmi?",
    helpQSteps: "Что делают разные типы шагов?",
    helpQSwitchAccount: "Как использовать другой аккаунт ChatGPT или Claude?",
    helpQTeamProject: "Как поручить большую задачу целой команде?",
    helpQTelegram: "Можно ли пользоваться Sahkarmi с телефона?",
    helpQVoice: "Можно говорить на бенгальском или хинди?",
    helpReset: "Сбросить подсказки",
    helpResetCancel: "Отмена",
    helpResetConfirm: "Снова показать приветственную карточку и список шагов?",
    helpResetDone: "Готово. Приветственная карточка появится в пустом чате.",
    helpResetYes: "Да, сбросить",
    helpSearch: "Поиск по справке",
    helpShowAll: "Показать все ({count})",
    helpShowChecklist: "Показать",
    helpShowFewer: "Показать меньше",
    helpShowMeAround: "Покажите, что здесь есть",
    helpTeamTitle: "Ваша команда",
    helpThisScreen: "Об этом экране",
    helpTipAssign:
      "Кто чем пользуется: в Настройки › Назначения перечислены все API, приложения, навыки и MCP-серверы — у кого они есть, готовы ли к работе или чего не хватает. Нажмите «Назначить», чтобы выдать всем, рабочему пространству или выбранным коллегам.",
    helpTipBrowser:
      "Браузер: у каждого коллеги свой браузер и свои входы, поэтому войдите на сайт один раз в каждом коллеге, которому он нужен. Неиспользуемые страницы засыпают, чтобы приложение оставалось лёгким; при открытии они просыпаются, вход сохраняется.",
    helpTipCeo:
      "CEO: откройте меню рабочего пространства вверху слева, выберите «Команда и CEO» и укажите коллегу. Дайте ему задачу: он раздаст работу, соберёт результаты и отчитается вам. Согласования он решает только тех видов, которые вы отметили, и на 24 часа.",
    helpTipCrew:
      "3D-роботы: откройте настройки коллеги, нажмите на его картинку и выберите робота. Он двигается, пока коллега работает. В пустом чате нажмите на робота, чтобы отдать его этому коллеге.",
    helpTipDeleteWorkspace:
      "Удаление рабочего пространства: в «Команда и CEO» выберите, перенести его коллег или удалить их тоже, затем подтвердите. Сохранённые ими файлы остаются на компьютере.",
    helpTipErrors:
      "Когда что-то не получается, сообщение простыми словами говорит, что случилось и что делать дальше, например переподключить приложение или повторить позже.",
    helpTipMcp:
      "Серверы инструментов: добавьте сервер в Настройки › Серверы MCP и нажмите «Проверить сервер»; он включится только после успешной проверки. Если сервер ломается во время задачи, Sahkarmi на время его отключает, сообщает, какой именно, и отправляет ваше сообщение снова.",
    helpTipMemory:
      "Лимит памяти: Настройки › Функции › Лимит памяти. Выберите, сколько RAM может занимать Sahkarmi. Он заранее предупреждает, показывает, когда при нынешнем темпе лимит будет достигнут, и придерживает новую фоновую работу, чтобы компьютер оставался быстрым. Уже идущая работа никогда не останавливается.",
    helpTipPublishing:
      "Публикации: когда коллега впервые публикует в Facebook, Instagram или LinkedIn, вы одобряете аккаунт, в который он вошёл. Дальше он останавливается, если вошли в другой аккаунт или аккаунт не удаётся подтвердить. Привязанный аккаунт можно убрать в «Команда и CEO».",
    helpTipsHint:
      "Короткая подсказка, когда вы впервые открываете функцию. Каждая показывается один раз.",
    helpTipsLabel: "Подсказки у функций",
    helpTipTelegram:
      "Telegram: после привязки в Настройки › Телефон нажмите «Одобрить» или «Отклонить» на запросе либо отправьте /pending, чтобы увидеть, что ждёт. Sahkarmi должен быть открыт на компьютере. Команда /ceo боту отправляет ваш чат CEO.",
    helpTopicsTitle: "Вопросы и ответы",
    screenActivity:
      "Действия, которые ваши правила разрешений заблокировали, запросили или разрешили. Секреты удалены.",
    screenApprovals:
      "Здесь коллеги спрашивают, прежде чем платить, отправлять, публиковать или подавать. Решаете вы — здесь или в Telegram, и у каждого решения видно, кто его принял.",
    screenBusiness: "Ваши цели, например 40 заказов в этом месяце, и насколько вы близки к ним.",
    screenCoworker: "Напишите задачу в поле ниже. Ответы, шаги и файлы появятся в этом чате.",
    screenFiles:
      "Одна папка, которую может читать и менять каждый коллега. Положите сюда файлы, чтобы поделиться ими.",
    screenKnowledge:
      "Ваши файлы PDF, Word, Excel, PowerPoint и текст, прочитанные на этом компьютере. Коллеги ищут в них и указывают страницу. По желанию: скачайте одну небольшую модель для поиска по смыслу.",
    screenMarketplace: "Готовые коллеги и навыки. Добавьте — и роль уже настроена.",
    screenMemory:
      "Факты, которые коллеги должны помнить всегда, например цены или как вы любите, чтобы делалась работа.",
    screenOrchestrator: "Дайте одну большую цель команде коллег. Они разделят работу.",
    screenRoutines:
      "Рутина выполняет шаги у разных коллег по порядку. Импортируйте сохранённую рутину, чтобы использовать её снова.",
    screenSchedules:
      "Задачи, которые выполнятся позже или повторяются, например ежедневный отчёт. Включайте и выключайте их.",
    screenSettings:
      "Подключите ИИ, добавьте навыки и инструменты, выдайте их коллегам в «Назначениях», задайте лимит памяти в «Функциях», смените язык и разрешения.",
    screenTasks: "Недавняя работа всех коллег. Здесь же можно попросить любого коллегу о новом.",
    screenUsage: "Какую часть лимита каждого ИИ уже израсходовали коллеги.",
    tipApproval:
      "Коллега спрашивает, прежде чем действовать. «Разрешить один раз» позволяет сделать только это; «Не разрешать» останавливает. Пока вы не выберете, ничего не происходит.",
    tipChatFollowUp:
      "Не совсем то? Просто ответьте своими словами, например «сделай короче» или «напиши на другом языке». Коллега продолжит ту же задачу.",
    tipGotIt: "Понятно",
    tipKnowledge:
      "Добавьте сюда прайс-лист, правила или заметки. Коллеги отвечают по ним и показывают, из какого файла ответ.",
    tipMarketplace:
      "Выберите коллегу под вашу работу и нажмите «Добавить». Он сразу войдёт в команду готовым к работе, и его можно менять когда угодно.",
    tipModels:
      "Не знаете, что выбрать? Бесплатная модель работает без входа. Позже войдите в свой Claude, ChatGPT или Gemini для более сильных ответов.",
    tipRoutineEditor:
      "Каждый шаг выполняет один коллега и передаёт результат следующему. Ставьте «Сначала спросить меня» перед всем, что отправляет, публикует или платит. Ничего не запускается, пока вы не нажмёте «Сохранить».",
    tipRoutineRun:
      "Здесь перечислен каждый запуск. Если шаг пошёл не так, нажмите на нём «Перезапустить отсюда»; шаги до него заново не выполняются.",
    tipRoutinesStart:
      "Впервые с рутинами? Нажмите «Готовые», чтобы начать с готовой, или «Описать» и расскажите своими словами, что нужно.",
    tipSchedules:
      "Сделайте так, чтобы задача повторялась сама: выберите коллегу, напишите задачу и укажите время. В это время Sahkarmi должен быть открыт.",
    tipTurnOff: "Выключить подсказки",
    tourApprovalsBody:
      "Прежде чем платить, отправлять или публиковать, коллега просит здесь вашего ОК.",
    tourApprovalsTitle: "Проверьте, что ждёт вас",
    tourBack: "Назад",
    tourBrowserBody:
      "Откройте собственный браузер коллеги, чтобы увидеть сайты, с которыми он работает, войти за него или взять управление.",
    tourBrowserTitle: "Смотрите, как работает коллега",
    tourComposerBody: "Напишите, что нужно, и нажмите «Отправить». Коллега возьмётся за работу.",
    tourComposerTitle: "Начните задачу здесь",
    tourFinish: "Завершить",
    tourNext: "Далее",
    tourSkip: "Пропустить",
    tourStep: "Шаг {current} из {total}",
    usageAskNo: "Нет, спасибо",
    usageAskTitle: "Поможете посчитать пользователей Sahkarmi?",
    usageAskYes: "Да, учитывать меня",
    usageCountHelp:
      "Раз в день Sahkarmi отправляет случайный номер этой копии, версию приложения, способ установки и ваш часовой пояс. Никогда — ваше имя, чаты, файлы или аккаунты. Можно выключить в любой момент.",
    usageCountLabel: "Учитывать меня как ежедневного пользователя",
    usageCountSaveFailed: "Не удалось сохранить выбор. Попробуйте чуть позже.",
    welcomeBody:
      "Ваши ИИ-коллеги помогут работать с информацией, пользоваться инструментами и автоматизировать задачи.",
    welcomeConnect: "Подключить ИИ",
    welcomeExplore: "Посмотреть функции",
    welcomeNeedsProvider: "Подключите ИИ, чтобы начать работать с ИИ-коллегой.",
    welcomeNotNow: "Не сейчас",
    welcomeStart: "Начать задачу",
    welcomeTitle: "Добро пожаловать в Sahkarmi",
  },
  tr: {
    engineAutoTurnsHint:
      "Bir çalışma arkadaşı her başladığında Sahkarmi karar verir: sistem ve uygulamalarınız için 1,5 GB boş bırakarak bu bilgisayarın boş belleği kadarı çalışır. En az biri her zaman çalışır.",
    engineAutoTurnsLabel: "Otomatik: boş belleğe göre",
    engineCheckHint:
      "Her görevden sonra Paylaşılan klasörde, yalnızca izin kurallarınızın izin verdiği ölçüde çalışır. Atlamak için boş bırakın.",
    engineCheckLabel: "Kontrol komutu (yazılım projeleri, isteğe bağlı)",
    engineCheckPlaceholder: "Örneğin: npm test",
    engineDismiss: "Kapat",
    engineInterruptedBody:
      "{name} bu görev üzerinde çalışırken Sahkarmi kapandı (ya da yapay zekâ durdu).",
    engineInterruptedTitle: "Bu görev bitmeden yarıda kaldı",
    engineMaxTurnsHint:
      "Diğerleri sırasını bekler ve biri bitince hemen başlar. Yavaş bir bilgisayarda ya da 8 GB belleği olanda düşürün.",
    engineMaxTurnsLabel: "Aynı anda çalışan çalışma arkadaşları",
    enginePlannedByCeo: "Planlayan: {name}",
    enginePlannedByTemplate: "Standart plan",
    engineReplanned: "Plan düzeltilmesi için CEO'ya {count} kez geri gönderildi",
    engineReviewTitle: "İkinci görüş",
    engineRunAgain: "Yeniden çalıştır",
    engineSaved: "Kaydedildi",
    engineSettingsTitle: "Çalışma arkadaşları bu bilgisayarın ne kadarını kullanabilir",
    engineUnverifiedHint:
      "Sahkarmi bu sonucu kendisi kontrol edemedi: yanıtta bakılacak dosya adı yok.",
    engineVerdictFailed: "Kontrol başarısız",
    engineVerdictPassed: "Kontrol edildi",
    engineVerdictUnverified: "Doğrulanmadı",
    engineWatchdogHint:
      "Bu kadar süre hiçbir şey yazmayan ve yapmayan bir çalışma arkadaşı, onayınızı beklemiyorsa durdurulur.",
    engineWatchdogLabel: "İlerlemeyen çalışma arkadaşını şu süre sonra durdur (dakika)",
    maxStepsHint:
      "Claude kendini sonsuza dek tekrarlamasın diye bu kadar adımdan sonra durur; devam etmesini isteyin. Uzun görevler için artırın.",
    maxStepsLabel: "Claude durmadan önce en fazla adım",
    memoryAutomatic: "Otomatik",
    memoryAutomaticHint:
      "Uygulama sınırı yok: Sahkarmi yalnızca bu bilgisayarın boş belleğini izler.",
    memoryCustomLabel: "Özel sınır (GB)",
    memoryForecast:
      "Şu anki artışla (dakikada +{rate} MB) sınıra yaklaşık {minutes} dakikada ulaşılır.",
    memoryIntro:
      "Sahkarmi ve başlattığı çalışma arkadaşı programlarının birlikte ne kadar RAM kullanabileceği. Çalışan işler bellek yüzünden asla durdurulmaz; yeni arka plan işleri bekler, boştaki programlar yer açmak için kapanır.",
    memoryLevelOk: "Sınırın içinde",
    memoryLevelOver: "Sınırda: arka plan işleri bekliyor",
    memoryLevelWarn: "Sınıra yakın: bellek tasarrufu",
    memoryLimitTitle: "Bellek sınırı",
    memoryMeasuring: "Ölçülüyor…",
    memoryPcLow: "Bu bilgisayarda boş bellek az",
    memoryProcesses: "{count} program",
    memoryRecommended: "Bu bilgisayar için önerilen: {limit}",
    memoryUseSuggestion: "Öneriyi kullan",
    memoryUsing: "Sahkarmi {limit} sınırın {used} kadarını kullanıyor",
    memoryUsingNoLimit:
      "Sahkarmi {used} kullanıyor · bu bilgisayarda {total} belleğin {free} kadarı boş",
    memoryWarnHint:
      "Bu noktadan sonra boştaki çalışma arkadaşı programları kapanır ve arka plan işleri bekler.",
    memoryWarnLabel: "Şu noktadan itibaren uyar ve bellek tasarrufu yap (sınırın %'si)",
    memoryWhere: "Bellek nereye gidiyor",
    meterCpu: "İşlemci %{percent}",
    meterPages: "{count} tarayıcı sayfası açık",
    performanceByCoworker: "Çalışma arkadaşına göre",
    performanceByModel: "Modele göre",
    performanceDone: "Tamamlandı",
    performanceEmpty: "Henüz kaydedilmiş biten yanıt yok.",
    performanceFailed: "Başarısız",
    performanceHide: "Performansı gizle",
    performanceIntro:
      "Bu bilgisayarda çalışma arkadaşlarının yanıtları nasıl geçti: süre, kullanılan adımlar ve sonuç. Yalnızca bu bilgisayarda saklanır; hiçbir yere gönderilmez.",
    performanceMedian: "Tipik süre",
    performanceRecent: "Son yanıtlar",
    performanceRefresh: "Yenile",
    performanceShow: "Performansı göster",
    performanceTitle: "Performans",
    performanceTools: "Yanıt başına adım",
    performanceTurns: "Yanıtlar",
    teamCancel: "İptal",
    teamCopied: "Kopyalandı",
    teamCopyReport: "Raporu kopyala",
    teamEffortHint:
      "Daha yüksek çaba daha uzun düşünür ve daha iyi iş çıkarır, ama daha fazla zaman alır ve sınırınızdan daha çok harcar.",
    teamEffortLabel: "Çaba",
    teamLead: "Lider: {name}",
    teamLogTitle: "Neler oldu",
    teamMembersTitle: "Kimler çalışıyor",
    teamModelHint:
      "Ekip lideri ve ekipteki yeni çalışma arkadaşları bu yapay zekâyı kullanır. Mevcut çalışma arkadaşlarınız kendi yapay zekâlarını korur. Büyük hedefler için ücretli bir yapay zekâ seçin: ücretsiz olanlar günlük sınırları dolunca durur.",
    teamModelLabel: "Ekibin yapay zekâ modeli",
    teamNeedsYou: "Ekip devam etmek için onayınızı bekliyor:",
    teamOpenToDecide: "Aç ve karar ver",
    teamPause: "Duraklat",
    teamPlanning: "{name} hedefinizi okuyor ve adımları planlıyor…",
    teamReportTitle: "Son rapor",
    teamResult: "Teslim ettikleri",
    teamResume: "Devam et",
    teamRunsTitle: "Projeleriniz",
    teamStartFailed: "Proje başlatılamadı: {reason}",
    teamStarting: "Başlatılıyor…",
    teamStatusBlocked: "Engellendi",
    teamStatusCompleted: "Tamamlandı",
    teamStatusFailed: "Başarısız",
    teamStatusIdle: "Hazır",
    teamStatusPaused: "Duraklatıldı",
    teamStatusPending: "Bekliyor",
    teamStatusPlanning: "Planlanıyor",
    teamStatusRepairing: "Düzeltiliyor",
    teamStatusRunning: "Çalışıyor",
    teamStatusWaiting: "Bekliyor",
    teamStepsTitle: "Adımlar",
    teamWaiting:
      "“{title}” için onayınız bekleniyor. Onaylar ekranında ya da Telegram'da karar verin; proje ondan sonra kendiliğinden devam eder.",
    intelAccuracy: "Gerçekleşenle karşılaştırılan tahminler: şimdiye kadar {scored}.",
    intelAddNote: "Not ekle",
    intelAdvice: "öneri",
    intelAnalyse: "Planı kontrol et",
    intelApplied: "uygulandı",
    intelAskButton: "Çalışma arkadaşlarını sırala",
    intelAskHint:
      "Bir görev tarif edin. Sahkarmi bu çalışma alanındaki çalışma arkadaşlarını o tür işteki geçmişlerine göre sıralar. Yalnızca öneridir: hiçbir şey gönderilmez.",
    intelAskPlaceholder: "Örneğin: Aylık satış raporunu hazırla",
    intelAskTitle: "Bunu kim yapmalı?",
    intelBad: "İyi değil",
    intelBottlenecks: "İşin takıldığı yerler (30 gün)",
    intelCancel: "İptal",
    intelColCoworker: "Çalışma arkadaşı",
    intelColFailed: "Başarısız",
    intelColKind: "İş türü",
    intelColScore: "Puan",
    intelColSuccess: "Başarı",
    intelColTasks: "Görevler",
    intelColTime: "Tipik süre",
    intelColVerified: "Doğrulandı",
    intelColWait: "Bekleme",
    intelConfidence: "Güven: {level}",
    intelControlsHint:
      "Ayarlar › Özellikler'den Öngörüler'i kapatmak onu hemen durdurur. Hata tahminini önceki bir sürüme de döndürebilir ya da bu çalışma alanında öğrenilen her şeyi unutturabilirsiniz.",
    intelControlsTitle: "Öğrenmeyi geri al",
    intelCritical: "en uzun zincir",
    intelDecisionsEmpty: "Henüz karar yok. Ekip çalışmaları kararları oluşturur.",
    intelDecisionsTitle: "Kararlar",
    intelDelete: "Sil",
    intelDurationError: "Süre tahminleri {count} görevde genellikle yaklaşık %{percent} sapmıştı.",
    intelEdit: "Düzelt",
    intelExclude: "Dışarıda bırak",
    intelFailureRisk: "Başarısız olma olasılığı: %{percent}",
    intelForecastTitle: "Tahmin",
    intelGood: "İyi",
    intelGradeFailed: "Başarısız",
    intelGradeInconclusive: "Kontrol edilemez",
    intelGradePartial: "Kısmen doğrulandı",
    intelGradeRunning: "Çalışıyor",
    intelGrades:
      "Doğrulanan {verified} · kısmen {partial} · başarısız {failed} · kontrol edilemeyen {inconclusive}",
    intelGradeVerified: "Doğrulandı",
    intelInclude: "Yeniden say",
    intelIssues: "Bulunan sorunlar",
    intelKindOfWork: "İş türü: {category}",
    intelLastError: "Son sorun: {error}",
    intelLearnable:
      "Biten {finished} işin {labelled} tanesi bir şey öğretiyor ({feedback} tanesi 👍/👎 değerlendirmenizle, {excluded} tanesi dışarıda bırakıldı).",
    intelLoading: "Yükleniyor…",
    intelMemory:
      "Bellek: {total} MB'ın {free} MB'ı boş ({pressure}). Ağır bir çalışma arkadaşı turu yaklaşık {heavy} MB gerektirir.",
    intelModeAdaptive: "Öğrenir ve uyarlar",
    intelModeHintAdaptive:
      "Ekip çalışmaları bir görevi açıkça daha iyi geçmişi olan bir çalışma arkadaşına verebilir, olağan arkadaş o tür işte zayıf kalınca diğerlerine deneme görevleri verebilir, artık olmayan bir çalışma arkadaşının yerine başkasını koyabilir ve aynı şekilde iki kez başarısız olan bir görevi durdurabilir. Her karar aşağıda listelenir.",
    intelModeHintObserve:
      "Sahkarmi biten işleri kaydeder, onlardan öğrenir ve öneri verir. Hiçbir şeyi değiştirmez. Uyarlanan ekip çalışmaları Ayarlar › Özellikler'den açılabilir.",
    intelModeHintOff:
      "Hiçbir şey kaydedilmez. Ayarlar > Özellikler'de “Öngörüler: biten işlerden öğren” seçeneğini açın.",
    intelModelNotUseful:
      "Kullanılmıyor: {updates} örnekten sonra henüz basit ortalamadan iyi tahmin etmiyor. Bunun yerine her çalışma arkadaşının kendi geçmişi kullanılıyor.",
    intelModelNotYet:
      "Öğreniyor: şimdiye kadar {updates} örnek. Yalnızca 30 örnekten sonra ve düz hata oranını geçerse kullanılır.",
    intelModelTitle: "Hata tahmini",
    intelModelUseful:
      "Kullanımda: {updates} örnekten öğrendi. Basit ortalamadan daha iyi tahmin ediyor.",
    intelModeObserve: "İzliyor",
    intelModeOff: "Kapalı",
    intelNoErrors: "Tekrarlanan hata yok.",
    intelNoIssues: "Sorun bulunmadı.",
    intelNoOverload: "Aşırı yüklenen çalışma arkadaşı yok.",
    intelNoteFact: "Bilgi",
    intelNotePlaceholder: "örn. Tüm GST işlerine Emma bakar",
    intelNotePreference: "Tercih",
    intelNotesEmpty: "Henüz not yok.",
    intelNotesHint:
      "Biten işlerden kısa notlar. Bir çalışma arkadaşının kendi sözleri güvenilmez olarak işaretlenir ve asla kararlarda kullanılmaz. Herhangi bir notu düzeltin ya da silin.",
    intelNotesTitle: "Notlar ve dersler",
    intelPick: "Seçim: {name}",
    intelPlanSummary:
      "{layers} aşamada {steps} adım, aynı anda en fazla {parallel}. Tahmini kalan süre: {time}. Kalan tüm adımların başarılı olma olasılığı: %{chance}.",
    intelPredictedVsActual: "Tahmini risk %{predicted} · sürdü {took} (tahmin {estimated})",
    intelQueueRow: "{name}: {queued} bekliyor, bitmesi yaklaşık {wait}",
    intelRecentEmpty: "Henüz kayıt yok. Biten çalışma arkadaşı işleri burada görünür.",
    intelRecentTitle: "Son işler ve kanıtları",
    intelRecorded: "Kaydedilen iş",
    intelRecordEmpty: "Bu çalışma alanında henüz kaydedilmiş biten iş yok.",
    intelRecordTitle: "İş türüne göre geçmiş başarı",
    intelRefresh: "Yenile",
    intelRepeatedErrors: "Tekrarlanan hatalar (14 gün)",
    intelReset: "Tüm öğrenileni unut",
    intelResetConfirm:
      "Bu çalışma alanındaki her kayıt, not, karar ve hata tahmini silinsin mi? Sohbetlere ve dosyalara dokunulmaz. Bu geri alınamaz.",
    intelResourcesHint:
      "Tahmin değil, bu bilgisayarda ölçüldü. İşlemci süresi aynı anda yapılan başka işleri de içerebilir.",
    intelResourcesTitle: "Neye mal oluyor",
    intelResourcesTotals:
      "{ops} işlem, toplam {ms} ms, {cpu} ms işlemci süresi. Sahkarmi {rss} MB bilgisayar belleği kullanıyor. Kayıtlı veri: {db}.",
    intelRollback: "Sürüme dön",
    intelRollbackNone: "Henüz önceki sürüm yok.",
    intelRoutingTitle: "Ekip projesinde hangi görev kime gider",
    intelRunsEmpty: "Henüz ekip çalışması yok.",
    intelRunsHint:
      "Bir ekip çalışmasının planını kontrol eder: sıra, en uzun adım zinciri, tahmini süre, riskler ve döngüler ya da aynı dosyaya yazan iki görev gibi sorunlar.",
    intelRunsTitle: "Ekip çalışması plan kontrolü",
    intelRuntimes: "Şu anda Sahkarmi ve yapay zekâ araçları",
    intelSave: "Kaydet",
    intelSimilar: "Benzer önceki işler",
    intelSourceEstimate: "tahmin",
    intelSourceHistory: "ölçülen",
    intelSourceModel: "model",
    intelStatusTitle: "Ne biliyor",
    intelStorage: "{outcomes} kayıt, {experiences} not, diskte {size}.",
    intelSuggestions: "Önerilen değişiklikler",
    intelTypicalTime: "Tipik süre: {median} (yavaş: {slow})",
    mcpxAdapter: "Web API'sini bağla",
    mcpxAdapterAdd: "Bağdaştırıcı ekle (kapalı)",
    mcpxAdapterNote:
      "Sahkarmi, bu projenin web API'sini yalnızca bu bilgisayarda (127.0.0.1) çağıran küçük bir MCP bağdaştırıcısı yazar. Önce projenin kendi sunucusunu kendiniz başlatın; sonra Sunucuyu test et'e basın.",
    mcpxAddCandidate: "Ekle",
    mcpxAddedOff:
      "Yeni bir sunucu, Sunucuyu test et başarılı olana kadar kapalı kalır. Sahkarmi testi ekledikten hemen sonra çalıştırır.",
    mcpxAllCoworkers: "Tüm çalışma arkadaşları",
    mcpxApprove: "Onayla ve kur",
    mcpxApproveNote:
      "Yalnızca bu adımlar, bu sırayla çalışır. README'den hiçbir şey kopyalanmaz ve bu klasör ile Sahkarmi'nin araçlar klasörü dışında hiçbir şey değişmez.",
    mcpxApproveTitle: "Bu kurulum onaylansın mı?",
    mcpxCandidateTemplate: "Hâlâ bir şablon ({tokens}): bunları doldurun.",
    mcpxChooseCoworkers: "Bu sunucuyu hangi çalışma arkadaşları alsın",
    mcpxChooseWay: "Nasıl çalıştırılacağını seçin",
    mcpxConflict: "{names} zaten var. Yapıştırdığınızla değiştirilsin mi?",
    mcpxCoworkers: "Çalışma arkadaşları",
    mcpxCwd: "Başlangıç klasörü (isteğe bağlı)",
    mcpxDiag_auth:
      "Sunucu, anahtarın ya da token'ın eksik veya yanlış olduğunu söylüyor. Sunucuyu düzenleyip kontrol edin.",
    mcpxDiag_buildTools:
      "Sahkarmi'nin kurmayacağı derleme araçlarına (C++ veya Rust derleyicileri) ihtiyaç duyuyor. Hazır bir paket ya da başka bir sunucu seçin.",
    mcpxDiag_commandNotFound:
      "Program başlatılamadı: kurulu değil ya da Sahkarmi onu bulamıyor. Kurun, sonra Yeniden kontrol et'e basın.",
    mcpxDiag_exited: "Sunucu başladıktan hemen sonra durdu. Yazdıkları aşağıda.",
    mcpxDiag_firstRunTimeout:
      "Muhtemelen ilk çalıştırmada hâlâ indiriyordu. Tekrar deneyin ve biraz daha bekleyin.",
    mcpxDiag_longPath:
      "Bir dosya yolu Windows'un izin verdiğinden (260 karakter) uzun oldu. Sahkarmi artık daha kısa bir klasöre kuruyor: Yeniden kur'a basın. Ya da Windows uzun yollarını açın.",
    mcpxDiag_moduleMissing:
      "Sunucu başladı ama parçaları eksik (kurulmamış ya da yanlış klasörde başlatılmış).",
    mcpxDiag_noReply:
      "Program başladı ama hiç bir MCP sunucusu gibi yanıt vermedi. MCP sunucusu olmayabilir ya da bir şey bekliyor olabilir.",
    mcpxDiag_notMcp:
      "Bu program bir web uygulaması ya da API, MCP sunucusu değil: yanıt vermek yerine bir web adresi açtı. Onun yerine Beceri olarak kullanın.",
    mcpxDiag_pathNotFound: "Ayarlardaki bir klasör ya da dosya yok. Sunucuyu düzenleyin.",
    mcpxDiag_portInUse:
      "Sunucu zaten kullanılan bir ağ portunu açmaya çalışıyor; çoğu zaman başka bir kopyası çalıştığı için. Tek kopya çalışsın diye Paylaşılan'ı açın.",
    mcpxDiag_pythonVersion: "Farklı bir Python sürümü gerekiyor (en güvenlisi 3.11).",
    mcpxDiag_stdoutNoise:
      "Sunucu, MCP mesajlarının gitmesi gereken yere normal metin yazıyor. --quiet veya stdio seçeneği arayın ya da geliştiricisine bildirin.",
    mcpxDiag_storeStub:
      "Windows, Python yerine Microsoft Store'u açtı: gerçek bir Python kurulu değil.",
    mcpxDiag_unknown: "Bir şeyler ters gitti. Sunucunun yazdıkları aşağıda.",
    mcpxDownload: "İndir",
    mcpxEvidence: "Sahkarmi bunu nereden biliyor",
    mcpxFix_edit: "Sunucuyu düzenle",
    mcpxFix_installNode: "Node.js'i benim için kur",
    mcpxFix_installPython: "Python 3.11'i benim için kur",
    mcpxFix_installUv: "uv'yi benim için kur",
    mcpxFix_recheck: "Yeniden kontrol et",
    mcpxFix_reinstall: "Yeniden kur",
    mcpxFix_retryLong: "Tekrar dene (daha uzun bekle)",
    mcpxFix_shared: "Herkes için tek kopya çalıştır",
    mcpxFix_skillRoute: "Başka şekilde kullan",
    mcpxFolder: "Klasör",
    mcpxGetIt: "İndirme sayfası",
    mcpxGetPexels: "Ücretsiz Pexels anahtarı al",
    mcpxHeavy:
      "Bu büyük bir tane (video, konuşma ya da yapay zekâ kütüphaneleri). Aynı anda tek kopya çalıştırın: 8 GB belleği olan bir bilgisayarı yavaşlatabilir.",
    mcpxHeavyServer:
      "Bu sunucu büyük kütüphaneler yükler. Her sohbette ayrı başlamasın diye Paylaşılan'ı açın.",
    mcpxInstallDone: "Kuruldu. Aşağıdaki listede test sonucuna bakın, sonra açın.",
    mcpxInstallFailed: "Kurulum durdu: {reason}",
    mcpxInstallForMe: "Benim için kur",
    mcpxInstalling: "Kuruluyor… bu birkaç dakika sürebilir.",
    mcpxInstallLog: "Ayrıntıları göster",
    mcpxKeep: "Benimkini koru",
    mcpxKindBuild: "Bir MCP sunucusu, ama önce kaynak kodundan kurulması gerekiyor.",
    mcpxKindHttp: "Barındırılan bir MCP sunucusu (bir web adresi).",
    mcpxKindNotMcp: "Bu bir MCP sunucusu değil.",
    mcpxKindStdio: "Bir MCP sunucusu: çalışma arkadaşları araçlarını kullanabilir.",
    mcpxKindUnknown: "Sahkarmi bunun ne olduğunu anlayamadı.",
    mcpxLastChecked: "Kontrol edildi: {time}",
    mcpxNeeds: "Bu bilgisayarın ihtiyacı: {tools}",
    mcpxNeedsTest: "Yeni sunucu: Sunucuyu test et'e basın. Test geçince açabilirsiniz.",
    mcpxNotMcpApi: "Bilgisayarınızda kendi küçük web sunucusunu (bir API) çalıştırıyor.",
    mcpxNotMcpCli: "Yazılan komutlarla çalıştırılan bir program (komut satırı aracı).",
    mcpxNotMcpWebapp: "Web tarayıcınızda açılan bir uygulama.",
    mcpxNotMcpWhy:
      "Çalışma arkadaşları bunu MCP aracı olarak takamaz ve MCP sunucusu olarak eklemek yalnızca başarısız olur. Sahkarmi onu sizin için kurabilir ve çalışma arkadaşlarına nasıl çalıştıracaklarını anlatan bir Beceri yazabilir. Her çalıştırmayı siz onaylarsınız.",
    mcpxOptional: "isteğe bağlı",
    mcpxPinned: "Kontrol edilen sürüm: {commit}.",
    mcpxProblemMissingCommand:
      "Windows bu bilgisayarda “{command}” komutunu bulamıyor, bu yüzden çalışma arkadaşları bu sunucunun araçlarını alamayacak. Kurun ya da sunucuyu düzenleyip tam yolunu kullanın, sonra Yeniden kontrol et'e basın.",
    mcpxProblemMissingEnv:
      "Bu sunucunun {name} değerine ihtiyacı var. Sunucuyu düzenleyip ekleyin.",
    mcpxProblemMissingFile:
      "“{path}” dosyası yok. Klasörü kontrol edin ya da önce sunucuyu indirin.",
    mcpxProblemMissingFolder:
      "“{path}” klasörü yok. Sunucuyu düzenleyin ve sunucunun gerçekten bulunduğu klasörü kullanın.",
    mcpxProblemPlaceholder:
      "Bu bir şablon: “{token}” yerine gerçek değeri yazın (örneğin sunucunun bulunduğu klasör), sonra açın.",
    mcpxProblemPlaceholderKey:
      "Bu bir şablon: {key} hâlâ “{token}” diyor. Sunucuyu düzenleyip gerçek değeri girin.",
    mcpxProblemStoreStub:
      "“{command}” yalnızca Microsoft Store kısayolu, gerçek bir Python değil. Python 3.11'i kurun, sonra Yeniden kontrol et'e basın.",
    mcpxRecheck: "Yeniden kontrol et",
    mcpxRecheckHint:
      "Az önce bir şey mi kurdunuz? Yeniden kontrol et'e basın: Sahkarmi onu tekrar arar, yeniden başlatmaya gerek yok.",
    mcpxReplace: "Değiştir",
    mcpxRequired: "zorunlu",
    mcpxShared:
      "Paylaşılan: tüm çalışma arkadaşları için bir kez başlat (bellek tasarrufu sağlar; boştayken durur)",
    mcpxShowDetails: "Sunucunun yazdıkları",
    mcpxSize: "Yaklaşık {min} ile {max} arası",
    mcpxSizeUnknown: "Boyut bilinmiyor",
    mcpxSkillDone: "Bitti. “{name}” Becerisi Ayarlar › Beceriler'de.",
    mcpxSkillIntro:
      "Bu proje MCP sunucusu değil, normal bir program. Sahkarmi onu kendi klasörüne kurup kısa bir Beceri yazabilir; böylece çalışma arkadaşlarınız onu sizin için çalıştırır (her çalıştırmayı siz onaylarsınız).",
    mcpxSkillKeys:
      "İlk videodan önce ücretsiz bir Pexels anahtarına (hazır görüntüler) ve senaryoyu yazacak bir yapay zekâya (kendi anahtarınız ya da ücretsiz bir tane) ihtiyaç var. Ses ücretsiz.",
    mcpxSkillOutput:
      "Biten videolar MoneyPrinterTurbo klasörüne kaydedilir. Açmak için Klasörde göster'e basın.",
    mcpxSkillTitle: "“{name}” uygulamasını Beceri olarak kullan",
    mcpxSomeCoworkers: "{count} çalışma arkadaşı",
    mcpxSource: "Kaynak",
    mcpxStep_build: "Derle",
    mcpxStep_clone: "Kodu kontrol edilen sürümde indir",
    mcpxStep_dockerPull: "Docker imajını indir",
    mcpxStep_downloadNode: "Node.js'i (taşınabilir) Sahkarmi'nin araçlar klasörüne indir",
    mcpxStep_downloadUv: "uv'yi (Python paket yöneticisi) Sahkarmi'nin araçlar klasörüne indir",
    mcpxStep_npm: "Node.js paketini kendi klasörüne kur",
    mcpxStep_pip: "Paketi kur (kontrol edilen sürüm)",
    mcpxStep_pythonInstall: "Özel bir Python kopyası al (sisteminizi değiştirmez)",
    mcpxStep_save: "Sunucuyu kaydet (kapalı)",
    mcpxStep_skill:
      "Çalışma arkadaşlarına nasıl kullanılacağını anlatan bir Sahkarmi Becerisi ekle",
    mcpxStep_test: "Test et: bağlan ve araçlarını listele",
    mcpxStep_venv: "Onun için ayrı bir Python ortamı oluştur",
    mcpxStep_verify: "Programın başladığını kontrol et",
    mcpxTest: "Sunucuyu test et",
    mcpxTestFailed: "Test başarısız: {reason}",
    mcpxTesting: "Test ediliyor… ilk çalıştırma indirme yaparken bir dakikayı bulabilir.",
    mcpxTestOk: "Çalışıyor: {count} araç ({names}).",
    mcpxTestOkNone: "Başlıyor ama hiç araç sunmuyor.",
    mcpxTools: "Araçlar",
    mcpxUnknownHint:
      "MCP ayarı, paket dosyası ya da MCP kodu bulunamadı. README'sinde MCP JSON'u varsa yukarıdaki kutuya yapıştırın.",
    mcpxUseAsSkill: "Beceri olarak kullan",
    checkBrowser: "Tarayıcıyı izleyin",
    checkBrowserHint:
      "Çalışma arkadaşınızı izlemek için sohbetin üstündeki Tarayıcı'ya tıklayın. Kendiniz kullanmak için Devral'a tıklayın.",
    checkProvider: "Bir yapay zekâ bağlayın",
    checkProviderAction: "Bağlan",
    checkProviderHint:
      "Çalışma arkadaşlarınızın düşünmek ve yanıt vermek için bir yapay zekâya ihtiyacı var.",
    checkTask: "İlk görevinizi başlatın",
    checkTaskAction: "Görev başlat",
    checkTaskHint: "Sohbet kutusuna ne istediğinizi yazın ve Gönder'e basın.",
    checkTools: "Beceri ya da araç ekleyin",
    checkToolsAction: "Becerileri aç",
    checkToolsHint:
      "Beceriler, bir çalışma arkadaşının izlediği adımlardır. MCP sunucuları, çalışma arkadaşınızın kullanabileceği GitHub gibi araçları bağlar.",
    checkWorkflow: "Bir rutini yeniden kullanın",
    checkWorkflowAction: "Rutinleri aç",
    checkWorkflowHint:
      "Bir rutin aynı adımları yeniden çalıştırır. Kayıtlı bir rutini yeniden kullanmak için içe aktarın.",
    crewPickerLabel: "3D robot",
    crewPickRobot: "{name} robotunu kullan",
    helpAAddNow:
      "Evet. Yazın ve Bu göreve şimdi ekle'ye basın. Çalışma arkadaşı yeni talimatınızı alır ve aynı göreve devam eder; baştan başlamaz. Mevcut görev bitene kadar beklemesi gerekiyorsa bunun yerine Gönder'e basın.",
    helpAApprovals:
      "Bir şey göndermeden, paylaşmadan, ödemeden, silmeden ya da bilgisayarınızı değiştirmeden önce çalışma arkadaşı size sorar. “Bir kez izin ver” yalnızca o tek işleme izin verir; “İzin verme” onu durdurur. Burada ya da Telegram'da yanıtlayabilirsiniz.",
    helpAContact:
      "Ne denediğinizi ve bir ekran görüntüsünü sahkarmi.site@gmail.com adresine e-postayla gönderin. Kısa bir tur için Bana etrafı göster'e de basabilirsiniz.",
    helpADescribe:
      "Evet. Rutinler'de Tarif et'e basın ve ne olacağını, ne zaman ve kimin yapacağını söyleyin. CEO'nuz adımların taslağını hazırlar; siz kontrol edip Kaydet'e basarsınız. O zamana kadar hiçbir şey çalışmaz.",
    helpAFirstTask:
      "Soldan bir çalışma arkadaşı seçin, alttaki kutuya ne istediğinizi sade sözcüklerle yazın ve Enter'a basın. Yanıtlar, adımlar ve dosyalar sohbette görünür. Dosya eklemek için ataşı, konuşmak için mikrofonu kullanın.",
    helpAFree:
      "Evet. Giriş gerektirmeyen ücretsiz modelle başlayın. Daha güçlü yanıtlar için Ayarlar › Yapay zekâ ve modeller'de kendi Claude, ChatGPT ya da Gemini hesabınızla giriş yapın; orada planınızın sınırları geçerlidir.",
    helpAInterrupted:
      "Görev bitmeden durdu, örneğin uygulama kapandığı için. Bir kez daha göndermek için o mesajda yeniden Gönder'e basın.",
    helpAllDone: "Ana özellikleri denediniz. Yardım, ihtiyaç duyduğunuzda burada.",
    helpAModels:
      "Bir şeyler denerken ücretsiz modelde kalın. Daha iyi yanıtlar istediğinizde Ayarlar › Yapay zekâ ve modeller'i açıp giriş yapın. Her çalışma arkadaşı, sohbetinin üstündeki menüden farklı bir yapay zekâ kullanabilir.",
    helpAPhone:
      "Evet, iki ücretsiz yolla; ikisi de Ayarlar › Telefon'da. Aynı Wi-Fi ya da Tailscale: telefonunuzdaki özel bir sayfadan isteklere izin verin, sohbet edin ve rutin çalıştırın; ücretsiz Tailscale uygulaması ve bir QR koduyla bir kez kurun. Telegram: Onayla ya da Reddet'e dokunun veya /pending gönderin. Her iki durumda da Sahkarmi bilgisayarınızda çalışıyor olmalı (sistem tepsisinde olması yeterli).",
    helpAPickModel:
      "Mesaj kutusunun altında bu sohbet için yapay zekâyı ve Çabasını seçin. Düşük, küçük görevler için hızlıdır. Yüksek ya da Maks. daha uzun düşünür ve büyük görevlerde daha iyi iş çıkarır, ama daha fazla zaman alır ve sınırınızdan daha çok harcar. Seçiminiz bu sohbet için saklanır.",
    helpAPrivacy:
      "Bilgisayarınızda. Sohbetleriniz, dosyalarınız, belleğiniz ve bilgileriniz burada kalır. Bir mesaj yalnızca o çalışma arkadaşı için seçtiğiniz yapay zekâya gider.",
    helpAReadyMade:
      "Evet. Rutinler'de haftalık vergi kontrolü, ödeme hatırlatmaları ve pazartesi satış raporu gibi 10 yaygın iş görevi için Hazır olanlar'a basın. Bunu kullan'a basın, istediğinizi değiştirin ve kaydedin.",
    helpARerun:
      "Hayır. Rutini açın, son çalıştırmada o adımı bulun ve Buradan yeniden çalıştır'a basın. O adım ve sonrakiler yeniden çalışır; önceki sonuçlar ve onaylar yeniden kullanılır.",
    helpARoutine:
      "Rutin, kendi kendine çalışan iştir: her biri bir çalışma arkadaşı tarafından yapılan ve sonucu bir sonrakine aktarılan adımlar listesi. Şimdi çalıştır ile ya da bir zamanlamayla çalıştırın, örneğin her pazartesi saat 9'da.",
    helpASteps:
      "Çalışma arkadaşı görevi yapar: bir çalışma arkadaşı işi yapar. Evet / hayır kontrolü: bir çalışma arkadaşı bir soruyu yanıtlar; Hayır rutini durdurur ya da ileri atlar. Önce bana sor: onayınızı bekler. Sonucu gönder: sonucu bir dosyaya ya da Telegram'ınıza koyar.",
    helpASwitchAccount:
      "Ayarlar › Yapay zekâ ve modeller'i açın, ChatGPT ya da Claude'un yanındaki Bağlantıyı kes'e basın, sonra Bağlan'a basıp diğer hesapla giriş yapın. Çalışma arkadaşlarınız, sohbetleriniz ve dosyalarınız olduğu gibi kalır. Not: ChatGPT girişi bu bilgisayardaki Codex uygulamasıyla paylaşılır.",
    helpATeamProject:
      "Ekip projesi'ni açın, hedefi bir iki satırda yazın (örneğin: müşteriler için bir Diwali kampanya gönderisi, bir fiyat listesi ve bir WhatsApp mesajı hazırla) ve Projeyi başlat'a basın. Bir ekip lideri adımları planlar, her iş türü için bir çalışma arkadaşı ekler ve hepsi yan yana çalışır. Her adımı görürsünüz, duraklatabilir ya da durdurabilirsiniz ve sonunda tek bir rapor alırsınız.",
    helpAVoice:
      "Evet. Mikrofona basın ve Konuşacağım dil altından dili seçin. İlk seferde Sahkarmi o dili bir kez indirmek ister (sonra internetsiz çalışır). Konuşun, sözcükleri kontrol edin, sonra gönderin.",
    helpClose: "Yardımı kapat",
    helpDone: "Tamam",
    helpGettingStarted: "Başlarken",
    helpGroupConnect: "Telefon, tarayıcı ve araçlar",
    helpGroupFix: "Bir şeyler ters gittiğinde",
    helpGroupRoutines: "Rutinler (otomatik iş)",
    helpGroupSafety: "Onaylar ve gizlilik",
    helpGroupStart: "İlk adımlar",
    helpGroupTeam: "Ekibiniz",
    helpHideChecklist: "Gizle",
    helpNoResults:
      "“{query}” ile eşleşen yanıt yok. Daha basit bir sözcük deneyin ya da sahkarmi.site@gmail.com adresine e-posta gönderin.",
    helpOptional: "İsteğe bağlı",
    helpQAddNow: "Bir çalışma arkadaşı çalışırken talimat ekleyebilir miyim?",
    helpQApprovals: "Çalışma arkadaşı harekete geçmeden önce neden bana soruyor?",
    helpQAssign: "Bir uygulamayı ya da aracı kimin kullanabileceğini nasıl seçerim?",
    helpQBrowser: "Çalışma arkadaşları web sitelerini nasıl kullanır?",
    helpQCeo: "CEO işleri nasıl paylaştırır?",
    helpQContact: "Hâlâ yardıma ihtiyacım var.",
    helpQCrew: "Bir çalışma arkadaşına nasıl 3D yüz veririm?",
    helpQDeleteWorkspace: "Bir çalışma alanını nasıl silerim?",
    helpQDescribe: "Sahkarmi benim için bir rutin oluşturabilir mi?",
    helpQErrors: "Bir şey başarısız oldu. Ne yapmalıyım?",
    helpQFirstTask: "Bir çalışma arkadaşına nasıl görev veririm?",
    helpQFree: "Sahkarmi gerçekten ücretsiz mi?",
    helpQInterrupted: "Mesajımda Yarıda kaldı yazıyor. Şimdi ne olacak?",
    helpQMcp: "Nasıl araç sunucusu (MCP) eklerim?",
    helpQModels: "Hangi yapay zekâyı seçmeliyim?",
    helpQPickModel: "Yapay zekâyı ve ne kadar düşüneceğini nasıl seçerim?",
    helpQPrivacy: "Sohbetlerim ve dosyalarım nerede saklanıyor?",
    helpQPublishing: "Sosyal medyada paylaşım nasıl güvende tutuluyor?",
    helpQReadyMade: "Hazır rutinler var mı?",
    helpQRerun: "Bir adım başarısız oldu. Baştan mı başlamalıyım?",
    helpQRoutine: "Rutin nedir?",
    helpQSlow: "Bilgisayarım yavaş geliyor. Sahkarmi'yi sınırlayabilir miyim?",
    helpQSteps: "Adım türleri ne işe yarar?",
    helpQSwitchAccount: "Başka bir ChatGPT ya da Claude hesabını nasıl kullanırım?",
    helpQTeamProject: "Büyük bir işi bütün bir ekibe nasıl yaptırırım?",
    helpQTelegram: "Sahkarmi'yi telefonumdan kullanabilir miyim?",
    helpQVoice: "Bengalce ya da Hintçe konuşabilir miyim?",
    helpReset: "Rehberliği sıfırla",
    helpResetCancel: "İptal",
    helpResetConfirm: "Karşılama kartı ve kontrol listesi yeniden gösterilsin mi?",
    helpResetDone: "Tamam. Karşılama kartı boş bir sohbette görünecek.",
    helpResetYes: "Evet, sıfırla",
    helpSearch: "Yardımda ara",
    helpShowAll: "Tümünü göster ({count})",
    helpShowChecklist: "Göster",
    helpShowFewer: "Daha az göster",
    helpShowMeAround: "Bana etrafı göster",
    helpTeamTitle: "Ekibiniz",
    helpThisScreen: "Bu ekran hakkında",
    helpTipAssign:
      "Kim neyi kullanabilir: Ayarlar › Atamalar her API'yi, uygulamayı, beceriyi ve MCP sunucusunu, kimde olduğunu ve kullanıma hazır mı yoksa neyin eksik olduğunu listeler. Herkese, bir çalışma alanına ya da seçtiğiniz çalışma arkadaşlarına vermek için Ata'ya basın.",
    helpTipBrowser:
      "Tarayıcı: her çalışma arkadaşının kendi tarayıcısı ve girişleri vardır; bu yüzden bir siteye ihtiyacı olan her çalışma arkadaşının içinde bir kez giriş yapın. Bir süre kullanılmayan sayfalar uygulama hafif kalsın diye uyur; açıldıklarında hâlâ giriş yapmış olarak uyanırlar.",
    helpTipCeo:
      "CEO: sol üstteki çalışma alanı menüsünü açın, Ekip ve CEO'yu seçin ve bir çalışma arkadaşı seçin. Ona bir görev verin; işi dağıtır, sonuçları toplar ve size rapor verir. Onayları yalnızca işaretlediğiniz türler için, 24 saat boyunca kendisi verir.",
    helpTipCrew:
      "3D robotlar: bir çalışma arkadaşının Ayarlar'ını açın, resmine basın ve bir robot seçin. Çalışma arkadaşı çalışırken robot hareket eder. Boş bir sohbette bir robota basarak onu o çalışma arkadaşına verin.",
    helpTipDeleteWorkspace:
      "Çalışma alanını silme: Ekip ve CEO'da çalışma arkadaşlarını taşımayı ya da onları da silmeyi seçin, sonra onaylayın. Kaydettikleri dosyalar bilgisayarınızda kalır.",
    helpTipErrors:
      "Bir şey başarısız olduğunda mesaj, ne olduğunu ve sırada ne yapılacağını sade sözcüklerle söyler; örneğin bir uygulamayı yeniden bağlamak ya da daha sonra tekrar denemek.",
    helpTipMcp:
      "Araç sunucuları: Ayarlar › MCP sunucuları'nda bir tane ekleyin ve Sunucuyu test et'e basın; yalnızca test geçtikten sonra açılır. Bir sunucu görev sırasında bozulursa Sahkarmi onu bir süre dışarıda bırakır, hangisi olduğunu söyler ve mesajınızı yeniden gönderir.",
    helpTipMemory:
      "Bellek sınırı: Ayarlar › Özellikler › Bellek sınırı. Sahkarmi'nin ne kadar RAM kullanabileceğini seçin. Erken uyarır, şu anki hızla sınıra ne zaman ulaşılacağını gösterir ve bilgisayarınız hızlı kalsın diye yeni arka plan işlerini bekletir. Çalışan işler asla durdurulmaz.",
    helpTipPublishing:
      "Paylaşım: bir çalışma arkadaşı Facebook, Instagram ya da LinkedIn'de ilk kez paylaşım yaptığında, giriş yaptığı hesabı siz onaylarsınız. Sonrasında farklı bir hesapla giriş yapılmışsa ya da hesap doğrulanamıyorsa durur. Bağlı bir hesabı Ekip ve CEO'dan kaldırabilirsiniz.",
    helpTipsHint: "Bir özelliğe ilk kez geldiğinizde kısa bir ipucu. Her biri bir kez görünür.",
    helpTipsLabel: "Özelliklerin yanında ipuçları",
    helpTipTelegram:
      "Telegram: Ayarlar › Telefon'da eşleştirdikten sonra bir istekte Onayla ya da Reddet'e dokunun veya bekleyenleri görmek için /pending gönderin. Sahkarmi bilgisayarınızda açık olmalı. Bota /ceo yazmak sohbetinizi CEO'ya gönderir.",
    helpTopicsTitle: "Sorular ve yanıtlar",
    screenActivity:
      "İzin kurallarınızın engellediği, sorduğu ya da izin verdiği işlemler. Gizli bilgiler çıkarılır.",
    screenApprovals:
      "Çalışma arkadaşları ödeme, gönderme, paylaşma ya da form göndermeden önce burada sorar. Burada ya da Telegram'da siz karar verirsiniz ve her kararda kimin verdiği görünür.",
    screenBusiness: "Belirlediğiniz hedefler (örneğin bu ay 40 sipariş) ve ne kadar yaklaştığınız.",
    screenCoworker:
      "Aşağıdaki kutuya bir görev yazın. Yanıtlar, adımlar ve dosyalar bu sohbette görünür.",
    screenFiles:
      "Her çalışma arkadaşının okuyup yazabildiği tek bir klasör. Paylaşmak için dosyaları buraya koyun.",
    screenKnowledge:
      "Bu bilgisayarda okunan PDF, Word, Excel, PowerPoint ve metin dosyalarınız. Çalışma arkadaşları bunlarda arama yapar ve sayfayı belirtir. İsteğe bağlı: anlama göre arama için küçük bir model indirin.",
    screenMarketplace: "Hazır çalışma arkadaşları ve beceriler. Birini ekleyin, rolü zaten ayarlı.",
    screenMemory:
      "Çalışma arkadaşlarınızın her zaman hatırlaması gereken bilgiler; fiyatlar ya da işlerin nasıl yapılmasını sevdiğiniz gibi.",
    screenOrchestrator:
      "Büyük bir hedefi bir çalışma arkadaşı ekibine verin. İşi aralarında paylaşırlar.",
    screenRoutines:
      "Bir rutin, adımları çalışma arkadaşları arasında sırayla çalıştırır. Kayıtlı bir rutini yeniden kullanmak için içe aktarın.",
    screenSchedules:
      "Daha sonra çalışacak ya da tekrarlanacak görevler, örneğin günlük rapor. Açıp kapatabilirsiniz.",
    screenSettings:
      "Bir yapay zekâ bağlayın, beceri ve araç ekleyin, bunları Atamalar'da çalışma arkadaşlarına verin, Özellikler'de bellek sınırını ayarlayın, dili ve izinleri değiştirin.",
    screenTasks:
      "Tüm çalışma arkadaşlarının son işleri. Herhangi bir çalışma arkadaşından yeni bir şey de isteyebilirsiniz.",
    screenUsage: "Çalışma arkadaşlarınızın her yapay zekânın sınırından ne kadar kullandığı.",
    tipApproval:
      "Çalışma arkadaşınız harekete geçmeden önce soruyor. “Bir kez izin ver” yalnızca bu tek şeyi yapmasına izin verir; “İzin verme” onu durdurur. Siz seçene kadar hiçbir şey olmaz.",
    tipChatFollowUp:
      "Tam olmadı mı? Kendi sözlerinizle yanıt verin, örneğin “daha kısa yap” ya da “başka bir dilde yaz”. Çalışma arkadaşınız aynı görev üzerinde çalışmaya devam eder.",
    tipGotIt: "Anladım",
    tipKnowledge:
      "Fiyat listenizi, politikalarınızı ya da notlarınızı buraya ekleyin. Çalışma arkadaşları bunlardan yanıt verir ve yanıtın hangi dosyadan geldiğini gösterir.",
    tipMarketplace:
      "İşinize uyan bir çalışma arkadaşı seçin ve Ekle'ye basın. Ekibinize kullanıma hazır katılır ve onu istediğiniz zaman değiştirebilirsiniz.",
    tipModels:
      "Ne seçeceğinizden emin değil misiniz? Ücretsiz model giriş gerektirmeden çalışır. Daha güçlü yanıtlar için sonra kendi Claude, ChatGPT ya da Gemini hesabınızla giriş yapın.",
    tipRoutineEditor:
      "Her adım bir çalışma arkadaşına gider ve sonucunu bir sonrakine aktarır. Gönderen, paylaşan ya da ödeyen her şeyden önce “Önce bana sor” koyun. Kaydet'e basana kadar hiçbir şey çalışmaz.",
    tipRoutineRun:
      "Her çalıştırma burada listelenir. Bir adım ters gittiyse o adımda Buradan yeniden çalıştır'a basın; önceki adımlar yeniden yapılmaz.",
    tipRoutinesStart:
      "Rutinlerde yeni misiniz? Hazır bir rutinle başlamak için Hazır olanlar'a ya da istediğinizi kendi sözlerinizle anlatmak için Tarif et'e basın.",
    tipSchedules:
      "Bir görevi kendi kendine tekrarlatın: bir çalışma arkadaşı seçin, görevi yazın ve zamanını seçin. Sahkarmi o saatte açık olmalı.",
    tipTurnOff: "İpuçlarını kapat",
    tourApprovalsBody:
      "Ödeme, gönderme ya da paylaşımdan önce çalışma arkadaşı onayınızı burada ister.",
    tourApprovalsTitle: "Sizi bekleyenlere bakın",
    tourBack: "Geri",
    tourBrowserBody:
      "Kullandığı web sitelerini görmek, onun için giriş yapmak ya da devralmak için bu çalışma arkadaşının kendi tarayıcısını açın.",
    tourBrowserTitle: "Çalışma arkadaşınızı iş başında izleyin",
    tourComposerBody:
      "Ne istediğinizi yazın ve Gönder'e basın. Çalışma arkadaşınız üzerinde çalışmaya başlar.",
    tourComposerTitle: "Görevi buradan başlatın",
    tourFinish: "Bitir",
    tourNext: "İleri",
    tourSkip: "Atla",
    tourStep: "Adım {current} / {total}",
    usageAskNo: "Hayır, teşekkürler",
    usageAskTitle: "Sahkarmi kullanıcılarını saymamıza yardım eder misiniz?",
    usageAskYes: "Evet, beni say",
    usageCountHelp:
      "Sahkarmi günde bir kez bu kopya için üretilmiş rastgele bir sayı, uygulama sürümü, nasıl kurulduğu ve saat diliminizi gönderir. Adınızı, sohbetlerinizi, dosyalarınızı ya da hesaplarınızı asla göndermez. İstediğiniz zaman kapatabilirsiniz.",
    usageCountLabel: "Beni günlük kullanıcı olarak say",
    usageCountSaveFailed: "Bu seçim kaydedilemedi. Birazdan tekrar deneyin.",
    welcomeBody:
      "Yapay zekâ çalışma arkadaşlarınız bilgiyle çalışmanıza, araçları kullanmanıza ve görevleri otomatikleştirmenize yardımcı olabilir.",
    welcomeConnect: "Bir yapay zekâ bağlayın",
    welcomeExplore: "Özellikleri keşfedin",
    welcomeNeedsProvider:
      "Yapay zekâ çalışma arkadaşınızı kullanmaya başlamak için bir yapay zekâ bağlayın.",
    welcomeNotNow: "Şimdi değil",
    welcomeStart: "Görev başlat",
    welcomeTitle: "Sahkarmi'ye hoş geldiniz",
  },
  zh: {
    engineAutoTurnsHint:
      "每次有同事开始工作时，Sahkarmi 都会自动决定：按这台电脑的空闲内存能容纳多少就开多少，并为系统和你的应用留出 1.5 GB。至少总有一位在工作。",
    engineAutoTurnsLabel: "自动：按空闲内存",
    engineCheckHint: "每个任务完成后在共享文件夹里运行，但只在你的权限规则允许时运行。留空则跳过。",
    engineCheckLabel: "检查命令（软件项目，可选）",
    engineCheckPlaceholder: "例如：npm test",
    engineDismiss: "关闭",
    engineInterruptedBody: "{name} 正在处理时，Sahkarmi 关闭了（或 AI 停止了）。",
    engineInterruptedTitle: "这个任务在完成前被中断了",
    engineMaxTurnsHint: "其他同事会排队，有人完成就马上开始。电脑较慢或只有 8 GB 内存时请调低。",
    engineMaxTurnsLabel: "同时工作的同事数",
    enginePlannedByCeo: "由 {name} 规划",
    enginePlannedByTemplate: "标准计划",
    engineReplanned: "计划已退回 CEO 修改 {count} 次",
    engineReviewTitle: "第二意见",
    engineRunAgain: "再运行一次",
    engineSaved: "已保存",
    engineSettingsTitle: "同事可以使用这台电脑的多少资源",
    engineUnverifiedHint: "Sahkarmi 无法自行检查这个结果：回复里没有提到可查看的文件。",
    engineVerdictFailed: "检查未通过",
    engineVerdictPassed: "已检查",
    engineVerdictUnverified: "未验证",
    engineWatchdogHint: "同事如果这么长时间什么也不写、什么也不做，就会被停止，除非它在等你批准。",
    engineWatchdogLabel: "同事无进展多久后停止（分钟）",
    maxStepsHint: "Claude 做到这么多步后会暂停，免得一直重复；可以让它继续。长任务请调高。",
    maxStepsLabel: "Claude 暂停前的最多步数",
    memoryAutomatic: "自动",
    memoryAutomaticHint: "不设应用上限：Sahkarmi 只关注这台电脑的空闲内存。",
    memoryCustomLabel: "自定义上限（GB）",
    memoryForecast: "按目前的增长速度（每分钟 +{rate} MB），大约 {minutes} 分钟后达到上限。",
    memoryIntro:
      "Sahkarmi 和它启动的同事程序总共可以使用多少 RAM。正在进行的工作绝不会因内存而停止；新的后台工作会等待，空闲程序会关闭以腾出空间。",
    memoryLevelOk: "在上限以内",
    memoryLevelOver: "已到上限：后台工作在等待",
    memoryLevelWarn: "接近上限：正在节省内存",
    memoryLimitTitle: "内存上限",
    memoryMeasuring: "正在测量…",
    memoryPcLow: "这台电脑的空闲内存不足",
    memoryProcesses: "{count} 个程序",
    memoryRecommended: "建议这台电脑使用：{limit}",
    memoryUseSuggestion: "使用建议值",
    memoryUsing: "Sahkarmi 已用 {used} / {limit}",
    memoryUsingNoLimit: "Sahkarmi 已用 {used} · 这台电脑共 {total}，空闲 {free}",
    memoryWarnHint: "从这里开始，空闲的同事程序会关闭，后台工作会等待。",
    memoryWarnLabel: "从多少开始提醒并节省内存（上限的 %）",
    memoryWhere: "内存用在哪里",
    meterCpu: "处理器 {percent}%",
    meterPages: "{count} 个浏览器页面处于活动状态",
    performanceByCoworker: "按同事",
    performanceByModel: "按模型",
    performanceDone: "完成",
    performanceEmpty: "还没有记录到已完成的回复。",
    performanceFailed: "失败",
    performanceHide: "隐藏性能",
    performanceIntro:
      "同事在这台电脑上的回复情况：用时、步数和结果。只保存在这台电脑上，不会发送到任何地方。",
    performanceMedian: "一般用时",
    performanceRecent: "最近的回复",
    performanceRefresh: "刷新",
    performanceShow: "显示性能",
    performanceTitle: "性能",
    performanceTools: "每次回复的步数",
    performanceTurns: "回复",
    teamCancel: "取消",
    teamCopied: "已复制",
    teamCopyReport: "复制报告",
    teamEffortHint: "思考强度越高，想得越久、做得越好，但耗时更长，也更费你的额度。",
    teamEffortLabel: "思考强度",
    teamLead: "负责人：{name}",
    teamLogTitle: "发生了什么",
    teamMembersTitle: "谁在做",
    teamModelHint:
      "团队负责人和团队里的新同事使用这个 AI。已有的同事保留各自的 AI。大目标请选付费 AI：免费 AI 用完每日额度就会停下。",
    teamModelLabel: "团队的 AI 模型",
    teamNeedsYou: "团队在等你确认才能继续：",
    teamOpenToDecide: "打开并决定",
    teamPause: "暂停",
    teamPlanning: "{name} 正在阅读你的目标并规划步骤…",
    teamReportTitle: "最终报告",
    teamResult: "他们交回的结果",
    teamResume: "继续",
    teamRunsTitle: "你的项目",
    teamStartFailed: "项目无法开始：{reason}",
    teamStarting: "正在开始…",
    teamStatusBlocked: "受阻",
    teamStatusCompleted: "已完成",
    teamStatusFailed: "失败",
    teamStatusIdle: "就绪",
    teamStatusPaused: "已暂停",
    teamStatusPending: "等待中",
    teamStatusPlanning: "规划中",
    teamStatusRepairing: "修复中",
    teamStatusRunning: "工作中",
    teamStatusWaiting: "等待中",
    teamStepsTitle: "步骤",
    teamWaiting: "正在等你确认“{title}”。在审批页面或 Telegram 上做决定；之后项目会自己继续。",
    intelAccuracy: "已对照实际结果检查的预测：目前 {scored} 个。",
    intelAddNote: "添加备注",
    intelAdvice: "建议",
    intelAnalyse: "检查计划",
    intelApplied: "已应用",
    intelAskButton: "给同事排名",
    intelAskHint:
      "描述一个任务。Sahkarmi 会按这个工作区的同事在这类工作上的记录给他们排名。仅供参考：不会发送任何内容。",
    intelAskPlaceholder: "例如：准备月度销售报告",
    intelAskTitle: "谁来做这件事？",
    intelBad: "不好",
    intelBottlenecks: "工作卡在哪里（30 天）",
    intelCancel: "取消",
    intelColCoworker: "同事",
    intelColFailed: "失败",
    intelColKind: "工作类型",
    intelColScore: "得分",
    intelColSuccess: "成功",
    intelColTasks: "任务",
    intelColTime: "一般用时",
    intelColVerified: "已验证",
    intelColWait: "等待",
    intelConfidence: "可信度：{level}",
    intelControlsHint:
      "在 设置 › 功能 中关闭洞察会立即停止它。你也可以把失败预测退回到早先的版本，或忘掉在这个工作区学到的一切。",
    intelControlsTitle: "撤销学习",
    intelCritical: "最长链",
    intelDecisionsEmpty: "还没有决定。团队运行会产生决定。",
    intelDecisionsTitle: "决定",
    intelDelete: "删除",
    intelDurationError: "在 {count} 个任务上，时间估计通常偏差约 {percent}%。",
    intelEdit: "更正",
    intelExclude: "排除",
    intelFailureRisk: "失败几率：{percent}%",
    intelForecastTitle: "预测",
    intelGood: "好",
    intelGradeFailed: "失败",
    intelGradeInconclusive: "无法检查",
    intelGradePartial: "部分验证",
    intelGradeRunning: "运行中",
    intelGrades: "已验证 {verified} · 部分 {partial} · 失败 {failed} · 无法检查 {inconclusive}",
    intelGradeVerified: "已验证",
    intelInclude: "重新计入",
    intelIssues: "发现的问题",
    intelKindOfWork: "工作类型：{category}",
    intelLastError: "最近的问题：{error}",
    intelLearnable:
      "{finished} 项已完成的工作中有 {labelled} 项可供学习（{feedback} 项有你的 👍/👎，{excluded} 项已排除）。",
    intelLoading: "正在加载…",
    intelMemory:
      "内存：{total} MB 中空闲 {free} MB（{pressure}）。同事做一次繁重工作约需 {heavy} MB。",
    intelModeAdaptive: "学习并调整",
    intelModeHintAdaptive:
      "团队运行可能会把任务交给记录明显更好的同事；当常用同事在某类工作上表现不佳时，让其他同事试做；替换已不在的同事；并停止以同样方式失败两次的任务。每个决定都列在下面。",
    intelModeHintObserve:
      "Sahkarmi 会记录已完成的工作、从中学习并给出建议，但不会做任何改动。可在 设置 › 功能 中开启自适应团队运行。",
    intelModeHintOff: "不记录任何内容。请在 设置 › 功能 中开启“洞察：从已完成的工作中学习”。",
    intelModelNotUseful:
      "未使用：已有 {updates} 个例子，但预测还不如简单平均值准。改用每位同事自己的记录。",
    intelModelNotYet: "学习中：目前 {updates} 个例子。满 30 个例子且比单纯的失败率更准时才会使用。",
    intelModelTitle: "失败预测",
    intelModelUseful: "使用中：已从 {updates} 个例子中学习，预测比简单平均值更准。",
    intelModeObserve: "观察中",
    intelModeOff: "关闭",
    intelNoErrors: "没有重复的错误。",
    intelNoIssues: "没有发现问题。",
    intelNoOverload: "没有同事负担过重。",
    intelNoteFact: "事实",
    intelNotePlaceholder: "例如：所有 GST 工作都由 Emma 负责",
    intelNotePreference: "偏好",
    intelNotesEmpty: "还没有备注。",
    intelNotesHint:
      "来自已完成工作的简短备注。同事自己写的内容会标为不可信，绝不用于做决定。任何备注都可以更正或删除。",
    intelNotesTitle: "备注和经验",
    intelPick: "选择：{name}",
    intelPlanSummary:
      "{steps} 个步骤，分 {layers} 个阶段，最多同时 {parallel} 个。预计剩余时间：{time}。剩余步骤全部成功的几率：{chance}%。",
    intelPredictedVsActual: "预测风险 {predicted}% · 实际用时 {took}（估计 {estimated}）",
    intelQueueRow: "{name}：{queued} 个在等待，约 {wait} 后处理完",
    intelRecentEmpty: "还没有记录。同事完成的工作会显示在这里。",
    intelRecentTitle: "最近的工作及其依据",
    intelRecorded: "已记录的工作",
    intelRecordEmpty: "这个工作区还没有记录到已完成的工作。",
    intelRecordTitle: "按工作类型的表现记录",
    intelRefresh: "刷新",
    intelRepeatedErrors: "重复错误（14 天）",
    intelReset: "忘掉所有学习内容",
    intelResetConfirm:
      "删除这个工作区的所有记录、备注、决定和失败预测吗？聊天和文件不受影响。此操作无法撤销。",
    intelResourcesHint: "在这台电脑上实测，而非估计。处理器时间可能包含同一时刻进行的其他工作。",
    intelResourcesTitle: "资源消耗",
    intelResourcesTotals:
      "{ops} 次操作，共 {ms} 毫秒，其中处理器时间 {cpu} 毫秒。Sahkarmi 使用 {rss} MB 电脑内存。已保存数据：{db}。",
    intelRollback: "退回到此版本",
    intelRollbackNone: "还没有早先的版本。",
    intelRoutingTitle: "团队项目中谁接哪个任务",
    intelRunsEmpty: "还没有团队运行。",
    intelRunsHint:
      "检查团队运行的计划：顺序、最长的步骤链、预计时间、风险，以及循环或两个任务写同一个文件等问题。",
    intelRunsTitle: "团队运行计划检查",
    intelRuntimes: "Sahkarmi 及其 AI 工具当前状态",
    intelSave: "保存",
    intelSimilar: "以前类似的工作",
    intelSourceEstimate: "估计",
    intelSourceHistory: "实测",
    intelSourceModel: "模型",
    intelStatusTitle: "它知道什么",
    intelStorage: "{outcomes} 条记录，{experiences} 条备注，占用磁盘 {size}。",
    intelSuggestions: "建议的改动",
    intelTypicalTime: "一般用时：{median}（慢的时候：{slow}）",
    mcpxAdapter: "连接它的 Web API",
    mcpxAdapterAdd: "添加适配器（关闭状态）",
    mcpxAdapterNote:
      "Sahkarmi 会写一个小型 MCP 适配器，只在这台电脑上（127.0.0.1）调用这个项目的 Web API。请先自己启动项目的服务器，然后点“测试服务器”。",
    mcpxAddCandidate: "添加",
    mcpxAddedOff: "新服务器在通过“测试服务器”之前保持关闭。Sahkarmi 会在添加后立即测试。",
    mcpxAllCoworkers: "所有同事",
    mcpxApprove: "批准并安装",
    mcpxApproveNote:
      "只按这个顺序运行这些步骤。不会从 README 复制任何内容，这个文件夹和 Sahkarmi 工具文件夹以外的东西都不会改动。",
    mcpxApproveTitle: "批准这次安装？",
    mcpxCandidateTemplate: "仍是模板（{tokens}）：请填写这些内容。",
    mcpxChooseCoworkers: "哪些同事可以使用这个服务器",
    mcpxChooseWay: "选择运行方式",
    mcpxConflict: "{names} 已存在。要用粘贴的内容替换吗？",
    mcpxCoworkers: "同事",
    mcpxCwd: "启动文件夹（可选）",
    mcpxDiag_auth: "服务器说密钥或令牌缺失或错误。请编辑服务器并检查。",
    mcpxDiag_buildTools:
      "它需要构建工具（C++ 或 Rust 编译器），Sahkarmi 不会安装这些。请选择现成的软件包或其他服务器。",
    mcpxDiag_commandNotFound:
      "程序无法启动：没有安装，或 Sahkarmi 找不到它。请安装后点“重新检查”。",
    mcpxDiag_exited: "服务器启动后立刻停止了。它输出的内容在下面。",
    mcpxDiag_firstRunTimeout: "它可能在首次运行时还在下载。请再试一次，多等一会儿。",
    mcpxDiag_longPath:
      "文件路径超出了 Windows 允许的长度（260 个字符）。Sahkarmi 现在会安装到更短的文件夹：请再点“重新安装”。或者开启 Windows 长路径。",
    mcpxDiag_moduleMissing: "服务器已启动，但缺少组件（没有安装，或在错误的文件夹中启动）。",
    mcpxDiag_noReply:
      "程序已启动，但从未像 MCP 服务器那样回应。它可能不是 MCP 服务器，或在等待什么。",
    mcpxDiag_notMcp:
      "这个程序是网页应用或 API，不是 MCP 服务器：它打开了一个网址而不是回应。请把它作为技能使用。",
    mcpxDiag_pathNotFound: "设置中的某个文件夹或文件不存在。请编辑服务器。",
    mcpxDiag_portInUse:
      "服务器要打开的网络端口已被占用，通常是因为另一个副本在运行。请开启“共用”，只运行一个副本。",
    mcpxDiag_pythonVersion: "它需要另一个 Python 版本（3.11 最稳妥）。",
    mcpxDiag_stdoutNoise:
      "服务器在应输出 MCP 消息的地方输出了普通文本。请找找 --quiet 或 stdio 选项，或告诉它的作者。",
    mcpxDiag_storeStub: "Windows 打开了 Microsoft Store 而不是 Python：没有安装真正的 Python。",
    mcpxDiag_unknown: "出了点问题。服务器输出的内容在下面。",
    mcpxDownload: "下载",
    mcpxEvidence: "Sahkarmi 的判断依据",
    mcpxFix_edit: "编辑服务器",
    mcpxFix_installNode: "帮我安装 Node.js",
    mcpxFix_installPython: "帮我安装 Python 3.11",
    mcpxFix_installUv: "帮我安装 uv",
    mcpxFix_recheck: "重新检查",
    mcpxFix_reinstall: "重新安装",
    mcpxFix_retryLong: "再试一次（等久一点）",
    mcpxFix_shared: "所有人共用一个副本",
    mcpxFix_skillRoute: "换一种方式使用",
    mcpxFolder: "文件夹",
    mcpxGetIt: "下载页面",
    mcpxGetPexels: "获取免费的 Pexels 密钥",
    mcpxHeavy:
      "这个很大（视频、语音或 AI 库）。一次只运行一个副本：在 8 GB 内存的电脑上可能会变慢。",
    mcpxHeavyServer: "这个服务器会加载大型库。请开启“共用”，这样它不会每个聊天都启动一次。",
    mcpxInstallDone: "已安装。请在下方列表中查看测试结果，然后开启。",
    mcpxInstallFailed: "安装已停止：{reason}",
    mcpxInstallForMe: "帮我安装",
    mcpxInstalling: "正在安装…可能需要几分钟。",
    mcpxInstallLog: "显示详情",
    mcpxKeep: "保留我的",
    mcpxKindBuild: "这是 MCP 服务器，但需要先从源代码安装。",
    mcpxKindHttp: "这是托管的 MCP 服务器（一个网址）。",
    mcpxKindNotMcp: "这不是 MCP 服务器。",
    mcpxKindStdio: "这是 MCP 服务器：同事可以使用它的工具。",
    mcpxKindUnknown: "Sahkarmi 无法判断这是什么。",
    mcpxLastChecked: "检查于 {time}",
    mcpxNeeds: "这台电脑需要：{tools}",
    mcpxNeedsTest: "新服务器：请点“测试服务器”。测试通过后即可开启。",
    mcpxNotMcpApi: "它会在你的电脑上运行自己的小型网页服务器（API）。",
    mcpxNotMcpCli: "这是一个靠输入命令运行的程序（命令行工具）。",
    mcpxNotMcpWebapp: "这是一个在网页浏览器中打开的应用。",
    mcpxNotMcpWhy:
      "同事无法把它当作 MCP 工具接入，作为 MCP 服务器添加也只会失败。Sahkarmi 可以帮你安装它，并写一个技能告诉同事如何运行它。每次运行都需要你批准。",
    mcpxOptional: "可选",
    mcpxPinned: "已检查的版本：{commit}。",
    mcpxProblemMissingCommand:
      "Windows 在这台电脑上找不到“{command}”，所以同事用不了这个服务器的工具。请安装它，或编辑服务器改用完整路径，然后点“重新检查”。",
    mcpxProblemMissingEnv: "这个服务器需要 {name}。请编辑服务器并添加。",
    mcpxProblemMissingFile: "文件“{path}”不存在。请检查文件夹，或先下载服务器。",
    mcpxProblemMissingFolder: "文件夹“{path}”不存在。请编辑服务器，改用服务器实际所在的文件夹。",
    mcpxProblemPlaceholder:
      "这是一个模板：请把“{token}”换成真实的值（例如服务器所在的文件夹），然后开启。",
    mcpxProblemPlaceholderKey: "这是一个模板：{key} 仍然是“{token}”。请编辑服务器并填入真实的值。",
    mcpxProblemStoreStub:
      "“{command}”只是 Microsoft Store 的快捷方式，不是真正的 Python。请安装 Python 3.11，然后点“重新检查”。",
    mcpxRecheck: "重新检查",
    mcpxRecheckHint: "刚装好了什么？点“重新检查”：Sahkarmi 会再找一次，无需重启。",
    mcpxReplace: "替换",
    mcpxRequired: "必填",
    mcpxShared: "共用：所有同事只启动一次（节省内存；空闲时停止）",
    mcpxShowDetails: "服务器输出的内容",
    mcpxSize: "约 {min} 到 {max}",
    mcpxSizeUnknown: "大小未知",
    mcpxSkillDone: "完成。技能“{name}”在 设置 › 技能 中。",
    mcpxSkillIntro:
      "这个项目是普通程序，不是 MCP 服务器。Sahkarmi 可以把它安装到单独的文件夹，并写一个简短的技能，让你的同事替你运行它（每次运行由你批准）。",
    mcpxSkillKeys:
      "做第一个视频前，它需要一个免费的 Pexels 密钥（素材视频），以及一个写脚本的 AI（你自己的密钥或免费的）。配音是免费的。",
    mcpxSkillOutput: "做好的视频保存在 MoneyPrinterTurbo 文件夹中。点“在文件夹中显示”即可打开。",
    mcpxSkillTitle: "把“{name}”作为技能使用",
    mcpxSomeCoworkers: "{count} 位同事",
    mcpxSource: "来源",
    mcpxStep_build: "构建",
    mcpxStep_clone: "下载已检查版本的代码",
    mcpxStep_dockerPull: "下载 Docker 镜像",
    mcpxStep_downloadNode: "把 Node.js（便携版）下载到 Sahkarmi 的工具文件夹",
    mcpxStep_downloadUv: "把 uv（Python 包管理器）下载到 Sahkarmi 的工具文件夹",
    mcpxStep_npm: "把 Node.js 包安装到单独的文件夹",
    mcpxStep_pip: "安装软件包（已检查版本）",
    mcpxStep_pythonInstall: "获取一份私有的 Python（不改动你的系统）",
    mcpxStep_save: "保存服务器（关闭状态）",
    mcpxStep_skill: "添加一个 Sahkarmi 技能，告诉同事如何使用它",
    mcpxStep_test: "测试：连接并列出它的工具",
    mcpxStep_venv: "为它创建单独的 Python 环境",
    mcpxStep_verify: "检查程序能否启动",
    mcpxTest: "测试服务器",
    mcpxTestFailed: "测试失败：{reason}",
    mcpxTesting: "正在测试…首次运行需要下载，最多可能要一分钟。",
    mcpxTestOk: "可用：{count} 个工具（{names}）。",
    mcpxTestOkNone: "能启动，但没有提供任何工具。",
    mcpxTools: "工具",
    mcpxUnknownHint:
      "没有找到 MCP 设置、包文件或 MCP 代码。如果它的 README 里有 MCP JSON，请粘贴到上面的框中。",
    mcpxUseAsSkill: "作为技能使用",
    checkBrowser: "观看浏览器",
    checkBrowserHint: "点聊天顶部的“浏览器”观看同事操作。点“接管”可自己使用。",
    checkProvider: "连接 AI",
    checkProviderAction: "连接",
    checkProviderHint: "你的同事需要 AI 来思考和回复。",
    checkTask: "开始你的第一个任务",
    checkTaskAction: "开始任务",
    checkTaskHint: "在聊天框里输入你需要的内容，然后点“发送”。",
    checkTools: "添加技能或工具",
    checkToolsAction: "打开技能",
    checkToolsHint: "技能是同事按步骤执行的做法。MCP 服务器能接入同事可用的工具，比如 GitHub。",
    checkWorkflow: "复用例行任务",
    checkWorkflowAction: "打开例行任务",
    checkWorkflowHint: "例行任务会重复执行同样的步骤。导入已保存的例行任务即可复用。",
    crewPickerLabel: "3D 机器人",
    crewPickRobot: "使用 {name} 机器人",
    helpAAddNow:
      "可以。输入后点“现在加到这个任务”。同事会接收你的新指示，继续做同一个任务，不会从头开始。如果要等当前任务完成后再处理，就点“发送”。",
    helpAApprovals:
      "在发送、发布、付款、删除或改动你的电脑之前，同事会先问你。“仅允许一次”只允许这一个操作；“不允许”会阻止它。你可以在这里或在 Telegram 上回答。",
    helpAContact:
      "发邮件到 sahkarmi.site@gmail.com，说明你试过什么并附上截图。你也可以点“带我看看”快速浏览一遍。",
    helpADescribe:
      "可以。在例行任务中点“描述一下”，说明要做什么、什么时候做、由谁做。你的 CEO 会草拟步骤；你检查后点“保存”。在此之前不会运行任何东西。",
    helpAFirstTask:
      "在左侧选一位同事，在底部的框里用平常的话输入你需要的内容，然后按 Enter。回复、步骤和文件都会出现在聊天中。用回形针添加文件，用麦克风说话。",
    helpAFree:
      "是的。先用免费模型，无需登录。想要更好的回答，可在 设置 › AI 与模型 中登录你自己的 Claude、ChatGPT 或 Gemini 账号；届时按你套餐的额度计算。",
    helpAInterrupted:
      "任务在完成前停止了，例如因为应用关闭了。在那条消息上再点一次“发送”即可重新发送。",
    helpAllDone: "你已经试过主要功能了。需要时随时来这里看帮助。",
    helpAModels:
      "试用时先用免费模型。想要更好的回答时，打开 设置 › AI 与模型 并登录。每位同事都可以在聊天上方的菜单中选用不同的 AI。",
    helpAPhone:
      "可以，有两种免费方式，都在 设置 › 手机 中。同一 Wi-Fi 或 Tailscale：在手机上的私密页面批准请求、聊天和运行例行任务；用免费的 Tailscale 应用和二维码设置一次即可。Telegram：点“批准”或“拒绝”，或发送 /pending。无论哪种方式，Sahkarmi 都必须在你的电脑上运行（在托盘中即可）。",
    helpAPickModel:
      "在消息框下方，为这个聊天选择 AI 和思考强度。低适合小任务，速度快。高或最高想得更久，大任务做得更好，但耗时更长，也更费你的额度。你的选择会为这个聊天保留。",
    helpAPrivacy:
      "在你的电脑上。你的聊天、文件、记忆和知识都保存在这里。消息只会发给你为那位同事选的 AI。",
    helpAReadyMade:
      "有。在例行任务中点“现成的”，有 10 个常见业务任务，比如每周税务检查、付款提醒和周一销售报告。点“用这个”，按需修改后保存。",
    helpARerun:
      "不用。打开例行任务，在上一次运行中找到那一步，点“从这里重新运行”。这一步及之后的步骤会重新运行；之前的结果和批准会沿用。",
    helpARoutine:
      "例行任务是会自己运行的工作：一串步骤，每步由一位同事完成，结果交给下一位。点“立即运行”或按计划运行，例如每周一上午 9 点。",
    helpASteps:
      "同事做任务：由一位同事完成工作。是 / 否判断：同事回答一个问题，选“否”会停止例行任务或跳过后面的步骤。先问我：等你批准。发送结果：把结果放进文件或发到你的 Telegram。",
    helpASwitchAccount:
      "打开 设置 › AI 与模型，点 ChatGPT 或 Claude 旁边的“断开”，再点“连接”并用另一个账号登录。你的同事、聊天和文件都保持不变。注意：ChatGPT 的登录与这台电脑上的 Codex 应用共用。",
    helpATeamProject:
      "打开“团队项目”，用一两行写下目标（例如：为客户做一张 Diwali 优惠海报、一份价目表和一条 WhatsApp 消息），然后点“开始项目”。团队负责人会规划步骤，为每类工作添加一位同事，大家并肩工作。你能看到每一步，可以暂停或停止，最后会收到一份报告。",
    helpAVoice:
      "可以。点麦克风，在“我要说的语言”下选择语言。第一次使用时，Sahkarmi 会请你下载该语言一次（之后无需联网也能用）。说话，检查文字，然后发送。",
    helpClose: "关闭帮助",
    helpDone: "完成",
    helpGettingStarted: "入门",
    helpGroupConnect: "手机、浏览器和工具",
    helpGroupFix: "出问题时",
    helpGroupRoutines: "例行任务（自动工作）",
    helpGroupSafety: "审批与隐私",
    helpGroupStart: "开始使用",
    helpGroupTeam: "你的团队",
    helpHideChecklist: "隐藏",
    helpNoResults:
      "没有与“{query}”匹配的答案。试试更简单的词，或发邮件到 sahkarmi.site@gmail.com。",
    helpOptional: "可选",
    helpQAddNow: "同事工作时，我能追加指示吗？",
    helpQApprovals: "为什么同事行动前要先问我？",
    helpQAssign: "怎么选择谁能使用某个应用或工具？",
    helpQBrowser: "同事怎么使用网站？",
    helpQCeo: "CEO 怎么分配工作？",
    helpQContact: "我还需要帮助。",
    helpQCrew: "怎么给同事一张 3D 脸？",
    helpQDeleteWorkspace: "怎么删除工作区？",
    helpQDescribe: "Sahkarmi 能帮我建一个例行任务吗？",
    helpQErrors: "有东西失败了，我该怎么办？",
    helpQFirstTask: "怎么给同事布置任务？",
    helpQFree: "Sahkarmi 真的免费吗？",
    helpQInterrupted: "我的消息显示“已中断”，怎么办？",
    helpQMcp: "怎么添加工具服务器（MCP）？",
    helpQModels: "我该选哪个 AI？",
    helpQPickModel: "怎么选择 AI 以及它思考的强度？",
    helpQPrivacy: "我的聊天和文件存在哪里？",
    helpQPublishing: "发布到社交媒体时怎么保证安全？",
    helpQReadyMade: "有现成的例行任务吗？",
    helpQRerun: "有一步失败了，要从头再来吗？",
    helpQRoutine: "什么是例行任务？",
    helpQSlow: "我的电脑变慢了，能限制 Sahkarmi 吗？",
    helpQSteps: "各种步骤类型是做什么的？",
    helpQSwitchAccount: "怎么使用另一个 ChatGPT 或 Claude 账号？",
    helpQTeamProject: "怎么让整个团队完成一项大任务？",
    helpQTelegram: "我能在手机上使用 Sahkarmi 吗？",
    helpQVoice: "我能说孟加拉语或印地语吗？",
    helpReset: "重置引导",
    helpResetCancel: "取消",
    helpResetConfirm: "再次显示欢迎卡片和清单吗？",
    helpResetDone: "完成。欢迎卡片会在空白聊天中显示。",
    helpResetYes: "是，重置",
    helpSearch: "搜索帮助",
    helpShowAll: "全部显示（{count}）",
    helpShowChecklist: "显示",
    helpShowFewer: "收起",
    helpShowMeAround: "带我看看",
    helpTeamTitle: "你的团队",
    helpThisScreen: "关于此页面",
    helpTipAssign:
      "谁能用什么：设置 › 分配 列出了每个 API、应用、技能和 MCP 服务器，谁拥有它，以及它是否可用或缺什么。点“分配”可以把它给所有人、某个工作区或选定的同事。",
    helpTipBrowser:
      "浏览器：每位同事都有自己的浏览器和登录，所以需要用某个网站的同事，都要在其中各登录一次。一段时间没用的页面会休眠，让应用保持轻快；打开时会唤醒，仍保持登录。",
    helpTipCeo:
      "CEO：打开左上角的工作区菜单，选择“团队与 CEO”，然后选一位同事。给它一个任务；它会分派工作、收集结果并向你汇报。它只对你勾选的类型做审批决定，有效期 24 小时。",
    helpTipCrew:
      "3D 机器人：打开同事的设置，点它的头像并选择一个机器人。同事工作时它会动起来。在空白聊天中，点一个机器人就能把它给那位同事。",
    helpTipDeleteWorkspace:
      "删除工作区：在“团队与 CEO”中，选择把它的同事移走还是一起删除，然后确认。它们保存的文件会留在你的电脑上。",
    helpTipErrors:
      "出错时，消息会用平常的话说明发生了什么以及下一步怎么做，例如重新连接某个应用或稍后再试。",
    helpTipMcp:
      "工具服务器：在 设置 › MCP 服务器 中添加，并点“测试服务器”；测试通过后才会开启。如果某个服务器在任务中出错，Sahkarmi 会暂时不用它，告诉你是哪一个，然后重新发送你的消息。",
    helpTipMemory:
      "内存上限：设置 › 功能 › 内存上限。选择 Sahkarmi 最多可用多少 RAM。它会提前提醒，按当前速度显示何时达到上限，并让新的后台工作等待，保持电脑流畅。正在进行的工作绝不会被停止。",
    helpTipPublishing:
      "发布：同事第一次发布到 Facebook、Instagram 或 LinkedIn 时，由你批准它登录的账号。之后如果登录的是其他账号或无法确认账号，它就会停下。你可以在“团队与 CEO”中移除绑定的账号。",
    helpTipsHint: "第一次用到某个功能时显示一条简短提示。每条只显示一次。",
    helpTipsLabel: "功能旁的提示",
    helpTipTelegram:
      "Telegram：在 设置 › 手机 中配对后，对请求点“批准”或“拒绝”，或发送 /pending 查看待处理的内容。Sahkarmi 必须在你的电脑上打开。对机器人发送 /ceo 会把你的聊天发给 CEO。",
    helpTopicsTitle: "常见问题",
    screenActivity: "被你的权限规则阻止、询问或允许的操作。机密信息已移除。",
    screenApprovals:
      "同事在付款、发送、发布或提交前会在这里询问。你在这里或 Telegram 上决定，每个决定都会显示是谁做的。",
    screenBusiness: "你设定的目标，比如本月 40 个订单，以及你离目标还有多远。",
    screenCoworker: "在下面的框里输入任务。回复、步骤和文件会出现在这个聊天中。",
    screenFiles: "一个所有同事都能读写的文件夹。把文件放在这里就能共享。",
    screenKnowledge:
      "你的 PDF、Word、Excel、PowerPoint 和文本文件，在这台电脑上读取。同事会搜索它们并注明页码。可选：下载一个小模型，实现按意思搜索。",
    screenMarketplace: "现成的同事和技能。添加后角色已设置好。",
    screenMemory: "同事应始终记住的事实，比如价格或你喜欢的做事方式。",
    screenOrchestrator: "把一个大目标交给一组同事，他们会分工完成。",
    screenRoutines: "例行任务会按顺序让多位同事执行步骤。导入已保存的例行任务即可复用。",
    screenSchedules: "设定稍后运行或重复运行的任务，比如每日报告。可随时开启或关闭。",
    screenSettings:
      "连接 AI，添加技能和工具，在“分配”中把它们给同事，在“功能”中设置内存上限，以及更改语言和权限。",
    screenTasks: "每位同事最近的工作。你也可以让任何同事做新的事。",
    screenUsage: "你的同事已用掉每个 AI 多少额度。",
    tipApproval:
      "你的同事在行动前先问你。“仅允许一次”只让它做这一件事；“不允许”会阻止它。你选择之前什么都不会发生。",
    tipChatFollowUp:
      "不太对？直接用自己的话回复，比如“写短一点”或“用另一种语言写”。同事会继续做同一个任务。",
    tipGotIt: "知道了",
    tipKnowledge: "把你的价目表、政策或笔记放在这里。同事会据此回答，并显示答案来自哪个文件。",
    tipMarketplace:
      "挑一位适合你工作的同事，点“添加”。它会加入你的团队，马上可用，之后随时可以修改。",
    tipModels:
      "不知道选哪个？免费模型无需登录就能用。之后可以登录你自己的 Claude、ChatGPT 或 Gemini，获得更好的回答。",
    tipRoutineEditor:
      "每一步交给一位同事，并把结果交给下一步。在任何发送、发布或付款之前放一个“先问我”。点“保存”之前什么都不会运行。",
    tipRoutineRun:
      "每次运行都列在这里。如果某一步出错，在那一步上点“从这里重新运行”；之前的步骤不会重做。",
    tipRoutinesStart:
      "第一次用例行任务？点“现成的”从做好的开始，或点“描述一下”用自己的话说出你想要什么。",
    tipSchedules: "让任务自动重复：选一位同事，写下任务并选择时间。到时 Sahkarmi 必须是打开的。",
    tipTurnOff: "关闭提示",
    tourApprovalsBody: "在付款、发送或发布之前，同事会在这里请你确认。",
    tourApprovalsTitle: "查看需要你处理的事",
    tourBack: "上一步",
    tourBrowserBody: "打开这位同事自己的浏览器，查看它使用的网站、替它登录，或接管操作。",
    tourBrowserTitle: "看同事工作",
    tourComposerBody: "输入你需要的内容并点“发送”。同事就会开始做。",
    tourComposerTitle: "在这里开始任务",
    tourFinish: "完成",
    tourNext: "下一步",
    tourSkip: "跳过",
    tourStep: "第 {current} 步，共 {total} 步",
    usageAskNo: "不用了",
    usageAskTitle: "帮我们统计 Sahkarmi 用户数？",
    usageAskYes: "好，算我一个",
    usageCountHelp:
      "Sahkarmi 每天发送一次：为这份副本生成的随机编号、应用版本、安装方式和你的时区。绝不包括你的姓名、聊天、文件或账号。随时可以关闭。",
    usageCountLabel: "把我算作每日用户",
    usageCountSaveFailed: "无法保存这个选择。请稍后再试。",
    welcomeBody: "你的 AI 同事可以帮你处理信息、使用工具和自动完成任务。",
    welcomeConnect: "连接 AI",
    welcomeExplore: "探索功能",
    welcomeNeedsProvider: "连接一个 AI，就能开始使用你的 AI 同事。",
    welcomeNotNow: "暂时不用",
    welcomeStart: "开始任务",
    welcomeTitle: "欢迎使用 Sahkarmi",
  },
};
