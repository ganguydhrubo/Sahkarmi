/** Settings > Skills > Skill packs, suggested connections, and Settings > About > credits. */
export const skillPacksEn = {
  packsHeading: "Skill packs",
  packsIntro:
    "Free, ready-made skills grouped by role. Each pack installs from one fixed, checked version: text only, no scripts, with the same safety check as any skill.",
  packsSkills: "{count} skills",
  packsSkillsOne: "1 skill",
  packsInstalledCount: "{installed} of {count} installed",
  packsInstall: "Install pack",
  packsInstallRest: "Install the rest",
  packsShowSkills: "Show skills",
  packsHideSkills: "Hide skills",
  packsInstallSkill: "Install",
  packsInstalling: "Installing… this can take a minute.",
  packsNotLegalAdvice: "Not legal advice: check with a lawyer",
  packsFrom: "From the {pack}",
  packsCreditsNote: "Where these come from: Settings › About › Open-source credits.",
  mcpRecsHeading: "Suggested connections",
  mcpRecsIntro:
    "Skills you installed work best with these services. Nothing is connected: press Connect to add one to MCP servers, then test it there.",
  mcpRecsConnect: "Connect",
  mcpRecsConfirm:
    "Add “{name}” to Settings › MCP servers? It is saved switched off until you test it, and any key it needs you add there yourself.",
  mcpRecsAdd: "Add to MCP servers",
  mcpRecsCancel: "Cancel",
  mcpRecsAdded: "Added “{name}”. Open Settings › MCP servers to test it and switch it on.",
  mcpRecsNeeds: "Needs: {names}",
  skillsLinkedFiles: "{count} linked files brought along",
  skillsUnresolved: "Mentions files that were not copied: {paths}",
  skillsPlugin: "Plugin: {name}",
  creditsHeading: "Open-source credits",
  creditsIntro:
    "Skill packs and presets in Sahkarmi come from these open-source projects. Thank you to their authors.",
  creditsLicence: "Licence",
  creditsNotice: "NOTICE",
  creditsNoNotice: "This project publishes no NOTICE file.",
  creditsOpen: "Open project page",
  "pack.small-business.title": "Small business pack",
  "pack.small-business.summary":
    "Run the shop: cash flow, invoices to chase, payroll prep, hiring, leads, reviews, social posts and a Monday brief. You approve anything that touches money or customers.",
  "pack.sales.title": "Sales pack",
  "pack.sales.summary":
    "Account research, call prep and summaries, pipeline and forecast reviews, outreach drafts, objection handling and weekly wraps.",
  "pack.customer-support.title": "Customer support pack",
  "pack.customer-support.summary":
    "Triage tickets, draft replies, write help-centre articles, research a customer and escalate well.",
  "pack.hr.title": "HR pack",
  "pack.hr.summary":
    "Offers, onboarding, interview prep, performance reviews, pay analysis, org planning and policy look-ups.",
  "pack.legal.title": "Legal pack (not legal advice)",
  "pack.legal.summary":
    "First-pass contract and NDA reviews, compliance checks, risk notes and meeting briefs, for you to take to a lawyer.",
  "pack.finance.title": "Finance & accounting pack",
  "pack.finance.summary":
    "Month-end close, journal entries, reconciliations, financial statements, variance analysis and audit support.",
  "pack.product-management.title": "Product management pack",
  "pack.product-management.summary":
    "Write specs, plan sprints, update the roadmap, review metrics, brainstorm and summarise research.",
  "pack.operations.title": "Operations pack",
  "pack.operations.summary":
    "Process docs, runbooks, change requests, capacity plans, vendor reviews, risk and status reports.",
  "pack.marketing.title": "Marketing pack",
  "pack.marketing.summary":
    "Campaign plans, content drafts, email sequences, brand reviews, SEO audits and performance reports.",
  "pack.data.title": "Data & analysis pack",
  "pack.data.summary":
    "Explore and validate data, write SQL, run statistics, build charts and dashboards.",
  "pack.productivity.title": "Productivity pack",
  "pack.productivity.summary":
    "Task lists, a daily start and update routine, and a tidy working memory.",
  "pack.documents.title": "Documents & writing pack",
  "pack.documents.summary":
    "Internal updates and newsletters, colour and font themes for documents, polished web page design, and follow-up questions that check a draft before you act on it.",
  "pack.growth-marketing.title": "Growth marketing pack",
  "pack.growth-marketing.summary":
    "Copywriting, SEO, ads, landing-page conversion, pricing, launches, referrals, email and social: 51 marketing playbooks.",
  "pack.product-playbooks.title": "Product playbooks pack",
  "pack.product-playbooks.summary":
    "PRDs, user stories, OKRs, RICE scoring, launch checklists, positioning, journey maps, churn and cohort analysis.",
  "pack.design-ux.title": "Design & UX pack",
  "pack.design-ux.summary": "Banners for social, ads and print, and HTML slide decks with charts.",
  "pack.contract-review.title": "Contract review pack (not legal advice)",
  "pack.contract-review.summary":
    "Read a contract, NDA, employment or SaaS agreement, flag one-sided terms and suggest edits to discuss with a lawyer.",
  "pack.privacy-dpdp.title": "Privacy & DPDP pack (not legal advice)",
  "pack.privacy-dpdp.summary":
    "India's DPDP Act 2023 and GDPR: consent, records of processing, DPIAs, processor contracts, gap analysis and remediation plans.",
  "pack.hr-handbook.title": "HR handbook pack",
  "pack.hr-handbook.summary":
    "Hiring, job descriptions, interviews, onboarding and exits, payroll, pay and benefits, policies, engagement and wellbeing.",
};

export type SkillPacksDictionary = Record<keyof typeof skillPacksEn, string>;
