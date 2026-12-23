// @vitest-environment node
import { describe, expect, it } from "vitest";
import { AGENT_CATALOG } from "../../shared/agent-catalog";
import { KNOWN_API_SERVICES } from "../../shared/known-api-services";
import { CONNECTOR_PRESETS } from "../../shared/mcp-presets";
import { SKILL_PACKS } from "../../shared/skill-packs";
import { suggestFor } from "./matcher";

/** One ordinary message for every entry of the four catalogs: "id: message". */
const MESSAGES = `
gst-accountant: Prepare the GSTR-3B figures for last month
sales-follow-up: Follow up with the people who asked for a quote last week
customer-support: Answer the customer questions that came in today
social-media-writer: Write captions and hashtags for our new cake
inventory-planner: Which items should I reorder this week
hiring-partner: Help with recruitment for the shop
research-analyst: Do a market research on electric scooters
meeting-notes: Turn this recording into minutes of meeting
payment-reminders: Chase the overdue payments politely
marketplace-seller: Update my Flipkart and Amazon listings
translator: I need a translation of this brochure into French
operations-planner: Write an SOP for opening the shop
bookkeeper: Do the ledger posting for these vouchers
accounts-payable: Which vendor payments are due this week
sales-invoicing: Make invoices for these orders
bank-reconciliation: Match the bank statement with our books
mis-reporting: Prepare the monthly MIS report
expense-manager: Sort the team's reimbursements
budget-forecaster: Make a cash flow forecast for next quarter
payroll-operations: Calculate payroll and payslips for March
itr-document-organizer: Collect the documents for my income tax return
procurement-documentation: Draft a purchase order for the paper supplier
design-ux-researcher: Plan a usability testing round for the app
ui-ux-designer: Draw wireframes for the booking screen
website-content-designer: Plan the microcopy of the checkout page
design-graphic-brief: Prepare a flyer for the opening day
design-presentation: Design a pitch deck for investors
design-brand-identity: Build a brand identity for the bakery
design-image-generation: Write prompts for image generation of the product
design-video-script: Write a video script for a one minute reel
video-production-planner: Make a shot list for the video shoot
podcast-audio-producer: Write podcast show notes for episode four
design-creative-research: Collect a moodboard for the campaign
digital-asset-organizer: Tag the brand assets in our image library
design-qa: Do a design QA of the new screens
product-listing-writer: Write the product description for this kettle
product-research: Find trending products I could sell
catalog-manager: Fix the SKU variants in the catalogue
pricing-research: Compare competitor prices for these mixers
order-management: Track the orders with Shiprocket today
returns-processing: Process the returns and refunds from this week
customer-review-analyst: Sort the product reviews by complaint
ecommerce-seo: Find Amazon keywords for the listing
product-image-brief: Plan the product photography for the lamp
sales-performance-analyst: Show the best selling products of this month
retail-operations: Plan the store staff roster and daily opening checklist
distributor-dealer-operations: Check the dealer scheme claims
learning-content-developer: Build an e-learning module on safety
course-research: Compare online courses on data science
lesson-plan-creator: Make a lesson plan for class 8 science
quiz-generator: Create a quiz with 20 MCQ on photosynthesis
study-material-organizer: Turn my notes into flashcards
training-presentation-builder: Prepare training slides for the new staff
knowledge-base-search: Answer from our internal documents what the leave rule is
educational-translator: Translate the textbook chapter to Tamil
software-engineering-team: Build an app for my delivery business
eng-tech-lead: Review the software architecture and tech stack
eng-requirements-analyst: Write a PRD with user stories
eng-frontend-engineer: Fix the React component on the home page
eng-backend-engineer: Write a REST API for bookings
eng-full-stack-engineer: Make a working prototype of the booking web app
eng-database-engineer: Optimise this slow SQL query
eng-qa-automation: Add Playwright tests for the login
eng-security-review: Do a security review of the login code
eng-devops-release: Set up the CI/CD pipeline
eng-bug-investigator: Find the root cause of this crash from the stack trace
eng-code-reviewer: Do a code review of this change
eng-legacy-migration: Upgrade this legacy code to a new framework
eng-developer-support: Answer developer questions about our SDK
eng-technical-writer: Write the README and the changelog
recruitment-coordinator: Schedule the interviews with the candidates
job-description-writer: Write a job description for a cook
candidate-research: Do candidate sourcing for a welder
interview-kit-builder: Prepare interview questions for a driver
onboarding-coordinator: Plan the induction of two new joiners
hr-documentation: Prepare an offer letter for Asha
training-content-developer: Write a training manual for the counter staff
employee-survey-analyst: Read the employee engagement survey
workforce-reporting: Show the attrition and headcount report
clinic-front-office: Handle patient appointments at the clinic
real-estate-assistant: List my flat on MagicBricks
industry-logistics-coordinator: Track the consignment with the transporter
industry-manufacturing-planner: Make a production plan for the factory
construction-site-office: Prepare the BOQ for the site
hospitality-front-desk: Reply to homestay guests about room booking
consulting-proposal-office: Write a consulting proposal with a statement of work
industry-school-admin: Make the school timetable
ngo-office-assistant: Write a grant proposal for our NGO
ca-practice-assistant: Track the client compliance due dates of my CA firm
contract-review-assistant: Do a contract review of the vendor agreement
contract-summary: Give me a contract summary with renewal dates
document-comparison: Make a redline of the two versions
legal-document-organizer: Organise the legal documents of this matter
policy-documentation: Write a leave policy for the office
compliance-checklist: Make a compliance checklist for the shop
regulatory-research: Which FSSAI rules apply to a home kitchen
dpdp-privacy-checklist: Check our data privacy and consent notices
social-media-manager: Plan a social media calendar
content-strategist: Make a content strategy for the year
seo-specialist: Do keyword research for our site
technical-seo-analyst: Check the robots.txt and the canonical tags
paid-ads-specialist: Set up PPC ads for the sale
ads-performance-analyst: Why did our ROAS fall last week
email-marketing: Plan an email campaign for the festival
community-manager: Reply to Google reviews of the restaurant
influencer-researcher: Find influencers for a skincare brand
brand-competitor-research: Study the brand positioning of our rivals
marketing-copywriter: Write ad copy and taglines for the sofa
landing-page-optimizer: Improve the landing page conversion
marketing-analytics: Explain the GA4 attribution numbers
project-coordinator: Make a project plan with milestones
business-analyst: Write a BRD after the requirement gathering
workflow-automation-specialist: Automate this manual process in the office
task-tracker: Keep a task list of who does what
project-status-reporter: Write the weekly project status report
risk-register: Keep a risk register for the project
vendor-manager: Score our vendors on vendor performance
procurement-research: Send an RFQ to three suppliers
qa-coordinator: Plan the quality audit and the inspection checklist
process-improvement-analyst: Find the bottleneck with a process improvement study
executive-assistant: I need an executive assistant for my inbox and calendar
calendar-planner: Plan my week with time blocking
email-organizer: Clean up my inbox
travel-research: Plan a trip and an itinerary for Goa
expense-documentation: Scan these receipts into an expense report
personal-task-planner: Make my daily to-do list
file-organizer: Organise the files in my downloads folder
document-formatter: Fix the formatting of this Word document
meeting-prep: Prepare an agenda and a pre-read for tomorrow
follow-up-reminder: Give me a nudge if nobody answers by Friday
market-sizing-analyst: Work out the TAM and SAM market size
web-research-assistant: Do some web research on solar panels
competitor-intelligence: Do a competitor analysis of three bakeries
data-collector: Collect data from websites into a table, like web scraping
data-cleaner: Remove duplicates and do the data cleaning
spreadsheet-analyst: Make a pivot table with a VLOOKUP
dashboard-builder: Build a KPI dashboard with charts
survey-analyst: Do the survey analysis of these answers
report-generator: Turn these numbers into a data report
document-comparer: Compare two spreadsheets and list the differences
knowledge-base-builder: Build a knowledge base for the team
lead-researcher: Do lead generation for dentists in Pune
lead-qualifier: Do lead scoring with BANT
crm-administrator: Do a CRM cleanup of old contacts
sales-ops-analyst: Make a sales pipeline report
account-manager: Prepare the QBR and find upsell chances
proposal-quotation-writer: Send a quotation for 40 chairs
sales-deck-builder: Make a sales deck for the hotel chain
customer-onboarding: Plan the customer onboarding for the new client
customer-feedback-analyst: Find the themes in customer feedback and NPS
support-ticket-triage: Sort the support tickets by priority
browser-task-agent: Do the form filling on the government portal
website-auditor: Do a website audit with Lighthouse
cms-content-manager: Update the pages of our Wix site
web-qa-tester: Do website testing for broken links before launch
web-accessibility-review: Check the accessibility with WCAG
web-seo-auditor: Do an SEO audit of our website
website-migration-planner: Plan the website migration to a new platform
web-analytics-reporting: Make a website traffic report
web-asset-migration: Move the media library to the new site
web-enquiry-processor: Sort the enquiries from the contact form
website-documentation: Write a website documentation with a style guide
content-writer: Write a blog post about monsoon shoes
proofreader-copyeditor: Do the copyediting of my article
manuscript-editor: Edit my book manuscript for self-publishing
citation-checker: Check the citations and references of my thesis
technical-writer: Write a user manual for the pump
business-report-writer: Write a business report for the board
email-drafter: Do the email drafting for this complaint
tender-proposal-writer: Prepare the tender bid for the municipality
resume-writer: Improve my resume and cover letter
presentation-writer: Write the speaker notes for my presentation
localization-specialist: Do the localisation of the app strings
transcript-cleanup: Clean the interview transcript
editorial-consistency: Check the editorial style guide consistency of the chapters
small-business: What should I do in my shop on Monday, a Monday brief for my small business
sales: Prepare me for a sales call and an account plan
hr: Write a performance review and a comp analysis
legal: Do NDA triage and vendor legal check
finance: Prepare the journal entries and a variance analysis
product-management: Write a feature spec and a product roadmap update
operations: Make a runbook and a change request
marketing: Plan a campaign with a brand voice check
data: Write a SQL query and do a statistical analysis
productivity: Remember my tasks and keep a memory of my projects
documents: Fill this PDF form and merge the PDF files
growth-marketing: Plan a referral program and the signup flow
product-playbooks: Run a pre-mortem and write a North Star metric
design-ux: Do a UX critique of my screen
contract-review: Which clause of the contract is unusual
privacy-dpdp: Write a privacy policy and a data breach plan
hr-handbook: Write an employee handbook
web-reader: Read this web page and tell me what it says
files: Let the coworker work in another folder of my computer
git: Show the git history of this project
time: What time is it in New York now, convert the time zone
code-hosting: Open the pull request and the issues of our repo
databases: Query our Postgres database
email-sending: Send transactional emails from my own domain
google-workspace: Connect our Google Workspace
india-lookups: Check this IFSC and the pin code
tally-accounts: Pull the ledgers from Tally
document-converter: Convert this PDF to Word
website-debugging: Our website is not loading since morning
weatherapi: Will it rain in Kolkata tomorrow, show the weather
openweather: What is the air quality in Delhi today
newsapi: Show me today's news headlines
tmdb: Which TV shows and films came out this month
alphavantage: What is the share price of IBM
omdb: What is the IMDb rating of this movie
nasa: Show me the astronomy picture of the day from space
exchangerate: What is the exchange rate of dollar to euro
unsplash: Find a free stock photo of a mountain
pexels: Find free stock videos of the sea
ipinfo: Where is this IP address from
resend: Set up a Resend email API
brevo: Send an SMS campaign
googlemaps: How far is the distance from here, show directions to the station
`
  .trim()
  .split("\n")
  .map((line) => {
    const at = line.indexOf(": ");
    return [line.slice(0, at), line.slice(at + 2)] as [string, string];
  });

/** Ordinary chat that needs none of them. */
const ORDINARY = [
  "Good morning, how are you",
  "Yes, do that",
  "No, use the second one",
  "What are you doing now?",
  "Tell me when it is done",
  "Add one more line about the price",
  "Read it again and check the numbers",
  "Where did you save the file?",
  "Open the file",
  "Send me the link again",
  "Why did it stop?",
  "Use a table instead",
  "Change the title to Summer Plan",
  "Is this right?",
  "Continue from where you left",
  "Can you do it faster?",
  "I will tell you tomorrow",
  "Write the answer in Hindi",
  "Remind me what you did last time",
  "Give me three options",
  "The date is wrong, it was Tuesday",
  "Keep the old version too",
  "Wait, I am in a meeting",
  "That report looks nice, thanks",
];

describe("C0b point 10: every entry of the four catalogs can be suggested", () => {
  const ids = [
    ...AGENT_CATALOG.map((agent) => agent.id),
    ...SKILL_PACKS.map((pack) => pack.id),
    ...CONNECTOR_PRESETS.map((preset) => preset.id),
    ...KNOWN_API_SERVICES.map((service) => service.id),
  ];

  it("has a message for every entry, so a new entry cannot be added without its words", () => {
    const covered = new Set(MESSAGES.map(([id]) => id));
    expect(ids.filter((id) => !covered.has(id))).toEqual([]);
  });

  it("reaches every entry with its message", () => {
    const wrong = MESSAGES.map(([id, message]) => [id, suggestFor(message)?.id, message]).filter(
      ([id, found]) => id !== found,
    );
    expect(wrong).toEqual([]);
  });

  it("stays silent on ordinary chat", () => {
    expect(ORDINARY.filter((message) => suggestFor(message) !== null)).toEqual([]);
  });
});
