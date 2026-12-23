/**
 * C1b: 24 ready jobs, three for each of eight kinds of work. Each is data only: a coworker from
 * the catalogue, a small made-up file and the file it ends in. The app shows the title in the
 * person's language; readyJobGuide() is what the coworker reads.
 */
export const JOB_FIELDS = [
  "shop",
  "accounts",
  "hiring",
  "sales",
  "content",
  "teaching",
  "career",
  "software",
] as const;
export type JobField = (typeof JOB_FIELDS)[number];

export interface ReadyJob {
  id: string;
  field: JobField;
  /** The ready coworker that does it, and stays in the team. */
  coworker: string;
  sample: { name: string; text: string };
  /** The file the job ends in. */
  makes: string;
  /** What to do, for the coworker only. */
  task: string;
}

const csv = (...rows: string[]) => `${rows.join("\n")}\n`;

const ROLE = csv(
  "Role: Shop assistant, full time, six days a week",
  "Work: serve customers, keep the shelves full, close the till",
  "Needs: friendly, good with numbers, one year in a shop is a plus",
  "Offers: fixed pay, one free day a week, training in the first month",
);

export const READY_JOBS: readonly ReadyJob[] = [
  {
    id: "reorder",
    field: "shop",
    coworker: "inventory-planner",
    sample: {
      name: "stock.csv",
      text: csv(
        "item,in_stock,sold_last_30_days,delivery_days",
        "Notebook A5,12,60,5",
        "Blue pen,200,90,3",
        "Desk lamp,4,9,14",
        "Water bottle,35,40,7",
        "Backpack,2,11,10",
        "Sticky notes,80,30,3",
      ),
    },
    makes: "reorder-list.csv",
    task: "Find the items that run out before a new delivery could come (daily use times delivery days, plus one week). Columns: item, days left, order now yes/no, how many for 30 days.",
  },
  {
    id: "product-texts",
    field: "shop",
    coworker: "product-listing-writer",
    sample: {
      name: "products.csv",
      text: csv(
        "product,facts",
        "Canvas backpack,20 litres; two outer pockets; dark green; washable",
        "Steel bottle,750 ml; keeps cold 12 hours; no plastic taste",
        "Desk lamp,three light levels; USB cable; folds flat",
      ),
    },
    makes: "product-texts.md",
    task: "Write for each product a title, a text of 50 words and three short points. Use only the facts given.",
  },
  {
    id: "best-sellers",
    field: "shop",
    coworker: "sales-performance-analyst",
    sample: {
      name: "sales.csv",
      text: csv(
        "month,product,units,amount",
        "January,Tea,120,2400",
        "January,Coffee,60,1800",
        "February,Tea,90,1800",
        "February,Coffee,85,2550",
        "March,Tea,70,1400",
        "March,Coffee,110,3300",
      ),
    },
    makes: "sales-summary.md",
    task: "Give a table with units and amount for each product and month, the totals, and three plain lines on what goes up and what goes down.",
  },
  {
    id: "expenses",
    field: "accounts",
    coworker: "expense-manager",
    sample: {
      name: "expenses.csv",
      text: csv(
        "date,description,amount",
        "2026-03-02,Train ticket to client,48.00",
        "2026-03-03,Printer paper,22.50",
        "2026-03-05,Team lunch,96.40",
        "2026-03-09,Hosting for the website,30.00",
        "2026-03-09,Hosting for the website,30.00",
        "2026-03-12,Taxi from station,17.80",
      ),
    },
    makes: "expenses-by-kind.csv",
    task: "Give each line a kind (travel, office, food, software, other), mark a line that looks entered twice, and add a total for each kind.",
  },
  {
    id: "bank-check",
    field: "accounts",
    coworker: "bank-reconciliation",
    sample: {
      name: "bank-and-book.csv",
      text: csv(
        "source,date,text,amount",
        "bank,2026-04-01,Payment Alpha Ltd,500.00",
        "bank,2026-04-03,Card shop supplies,-82.10",
        "bank,2026-04-05,Bank fee,-4.00",
        "book,2026-04-01,Invoice 101 Alpha Ltd,500.00",
        "book,2026-04-03,Shop supplies,-82.10",
        "book,2026-04-06,Invoice 102 Beta Ltd,240.00",
      ),
    },
    makes: "bank-check.csv",
    task: "Match the bank lines with the book lines. Columns: date, text, amount, result (matched, only in bank, only in book), what to do.",
  },
  {
    id: "reminders",
    field: "accounts",
    coworker: "payment-reminders",
    sample: {
      name: "open-invoices.csv",
      text: csv(
        "customer,invoice,amount,due,today",
        "Alpha Ltd,101,500.00,2026-04-10,2026-05-01",
        "Beta Ltd,102,240.00,2026-04-28,2026-05-01",
        "Gamma Ltd,103,75.00,2026-05-20,2026-05-01",
      ),
    },
    makes: "reminders.md",
    task: "Write one short, polite reminder for each invoice that is late; firmer when it is more than two weeks late. Drafts only. List what is not due yet at the end.",
  },
  {
    id: "job-post",
    field: "hiring",
    coworker: "job-description-writer",
    sample: { name: "role-notes.txt", text: ROLE },
    makes: "job-post.md",
    task: "Write a job post of about 150 words: what the work is, what the person needs, what is offered, how to apply. Fair to everyone, nothing invented.",
  },
  {
    id: "shortlist",
    field: "hiring",
    coworker: "recruitment-coordinator",
    sample: {
      name: "applicants.csv",
      text: csv(
        "applicant,years_in_shops,numbers_test,can_start,note",
        "Applicant A,3,82,now,evenings are fine",
        "Applicant B,0,91,in 4 weeks,first job",
        "Applicant C,5,58,now,led a team of three",
        "Applicant D,1,77,in 2 weeks,speaks two languages",
      ),
    },
    makes: "shortlist.csv",
    task: "The role needs someone good with numbers who can start soon; shop experience is a plus. Rank them by these points only. Columns: place, applicant, for, against, question to ask.",
  },
  {
    id: "interview",
    field: "hiring",
    coworker: "interview-kit-builder",
    sample: { name: "role-notes.txt", text: ROLE },
    makes: "interview-kit.md",
    task: "Make eight interview questions for this role, each with what a good answer shows, and a simple score sheet from 1 to 5.",
  },
  {
    id: "rank-leads",
    field: "sales",
    coworker: "lead-qualifier",
    sample: {
      name: "leads.csv",
      text: csv(
        "company,size,asked_for,budget,last_contact_days",
        "Alpha Ltd,40,price for 25 seats,yes,2",
        "Beta Ltd,4,general information,unknown,30",
        "Gamma Ltd,120,demo for two teams,yes,9",
        "Delta Ltd,15,price for 10 seats,no,5",
      ),
    },
    makes: "lead-ranking.csv",
    task: "Rank the leads by how likely they buy soon. Columns: place, company, score from 0 to 100, why, next step.",
  },
  {
    id: "quotation",
    field: "sales",
    coworker: "proposal-quotation-writer",
    sample: {
      name: "request.txt",
      text: csv(
        "Customer: Alpha Ltd",
        "Wants: 25 desk lamps and 25 backpacks, delivered in two weeks",
        "Price for one: lamp 18.00, backpack 32.00",
        "Discount: 5 percent from 20 pieces of one item",
        "Delivery: 40.00. Prices are without tax.",
      ),
    },
    makes: "quotation.md",
    task: "Write a clean quotation with a table (item, pieces, price, discount, sum), delivery, total without tax, and valid for 14 days. Check every sum twice.",
  },
  {
    id: "follow-ups",
    field: "sales",
    coworker: "follow-up-reminder",
    sample: {
      name: "talks.csv",
      text: csv(
        "person,company,talked_about,promised",
        "Contact A,Alpha Ltd,price for 25 seats,price list by Friday",
        "Contact B,Gamma Ltd,demo,two dates for next week",
        "Contact C,Delta Ltd,budget next quarter,call back in June",
      ),
    },
    makes: "follow-ups.md",
    task: "Write a short follow-up message for each person that keeps the promise that was made. Drafts only, with a date to send each.",
  },
  {
    id: "week-of-posts",
    field: "content",
    coworker: "social-media-manager",
    sample: {
      name: "about-us.txt",
      text: csv(
        "We are a small bakery. Fresh bread at 7, cakes to order.",
        "This week: new rye bread, baking class on Saturday, closed on Monday.",
        "Tone: warm, short, no big promises.",
      ),
    },
    makes: "posts-week.csv",
    task: "Plan seven posts, one for each day. Columns: day, idea, text (at most 40 words), picture to take.",
  },
  {
    id: "newsletter",
    field: "content",
    coworker: "email-marketing",
    sample: {
      name: "news.txt",
      text: csv(
        "New rye bread from Tuesday",
        "Baking class on Saturday at 10, eight places",
        "Closed on Monday",
        "Thank you for our second year",
      ),
    },
    makes: "newsletter.md",
    task: "Write a newsletter of about 150 words with three possible subject lines and one clear thing to do for the reader.",
  },
  {
    id: "article",
    field: "content",
    coworker: "content-writer",
    sample: {
      name: "topic.txt",
      text: csv(
        "Topic: how to keep bread fresh longer",
        "Facts: a cloth bag is better than plastic; never in the fridge; freeze in slices",
        "Reader: busy families",
      ),
    },
    makes: "article.md",
    task: "Write an article of about 350 words with a title, short sections and a list of tips. Use only the facts given.",
  },
  {
    id: "lesson-plan",
    field: "teaching",
    coworker: "lesson-plan-creator",
    sample: {
      name: "lesson.txt",
      text: csv(
        "Subject: science. Topic: why it rains",
        "Age: 10 to 11. Time: 45 minutes. Class: 24 children",
        "In the room: board, glass, warm water, ice",
      ),
    },
    makes: "lesson-plan.md",
    task: "Make a lesson plan with a goal, a table of the 45 minutes, one safe experiment with the things in the room, and three questions to check the learning.",
  },
  {
    id: "quiz",
    field: "teaching",
    coworker: "quiz-generator",
    sample: {
      name: "text.txt",
      text: csv(
        "The sun warms the sea. Water turns into vapour and rises.",
        "High up it is cold. The vapour turns into small drops: a cloud.",
        "When the drops are heavy enough, they fall as rain. Rivers carry the water back to the sea.",
      ),
    },
    makes: "quiz.md",
    task: "Make ten questions from this text only: six with four choices, four with a short answer. The answers stand on their own at the end.",
  },
  {
    id: "marks",
    field: "teaching",
    coworker: "spreadsheet-analyst",
    sample: {
      name: "marks.csv",
      text: csv(
        "student,test1,test2,test3",
        "Student 1,72,75,81",
        "Student 2,55,49,41",
        "Student 3,90,88,93",
        "Student 4,63,70,66",
        "Student 5,48,58,69",
      ),
    },
    makes: "class-report.md",
    task: "Give the average for each student and test, who goes up, who goes down and may need help, in one table and four plain lines.",
  },
  {
    id: "resume",
    field: "career",
    coworker: "resume-writer",
    sample: {
      name: "my-notes.txt",
      text: csv(
        "Name: Sample Person",
        "2023 to now: shop assistant, trained two new people, closed the till every day",
        "2021 to 2023: school, main subject business",
        "Can: spreadsheets, two languages, driving licence",
        "Looking for: office assistant",
      ),
    },
    makes: "resume.md",
    task: "Write a one-page resume for the job looked for: a short profile, work, school, skills. Use only these notes; mark with [add] what is missing.",
  },
  {
    id: "cover-letter",
    field: "career",
    coworker: "email-drafter",
    sample: {
      name: "job-and-me.txt",
      text: csv(
        "The job: office assistant at Alpha Ltd. Answers calls, keeps files in order, uses spreadsheets.",
        "Me: two years in a shop, closed the till every day, trained two new people.",
        "Good with spreadsheets, two languages. Can start next month.",
      ),
    },
    makes: "cover-letter.md",
    task: "Write a cover letter of at most 200 words that ties what I did to what the job needs. A draft only.",
  },
  {
    id: "study-plan",
    field: "career",
    coworker: "study-material-organizer",
    sample: {
      name: "exams.csv",
      text: csv(
        "subject,days_until_exam,chapters,how_hard_1_to_5",
        "Mathematics,14,6,5",
        "History,10,4,2",
        "Biology,17,5,3",
      ),
    },
    makes: "study-plan.csv",
    task: "Make a plan of two hours a day until the last exam, more time for hard subjects, one free day a week. Columns: day, subject, chapter, minutes.",
  },
  {
    id: "bug-order",
    field: "software",
    coworker: "eng-bug-investigator",
    sample: {
      name: "bugs.csv",
      text: csv(
        "id,title,users_hit,since",
        "11,Save button does nothing on small screens,340,version 2.1",
        "12,Typo on the help page,20,version 1.0",
        "13,App closes when a file has no name,55,version 2.1",
        "14,Export takes 40 seconds,120,version 2.0",
      ),
    },
    makes: "bug-order.csv",
    task: "Put the bugs in the order to fix them. Columns: place, id, how bad, likely cause to check first, a test that would catch it.",
  },
  {
    id: "web-page",
    field: "software",
    coworker: "eng-frontend-engineer",
    sample: {
      name: "page-notes.txt",
      text: csv(
        "A page for a small bakery",
        "Open Tuesday to Sunday, 7 to 15",
        "Fresh bread, cakes to order, baking class on Saturday",
        "Colours: warm, light background",
      ),
    },
    makes: "page.html",
    task: "Make one web page in one file, with its styles inside and nothing loaded from the internet. It must read well on a phone.",
  },
  {
    id: "log-report",
    field: "software",
    coworker: "eng-developer-support",
    sample: {
      name: "app-log.txt",
      text: csv(
        "10:00:01 INFO start version 2.1",
        "10:00:04 WARN settings file not found, using defaults",
        "10:02:10 ERROR save failed: folder is read-only",
        "10:02:11 ERROR save failed: folder is read-only",
        "10:05:30 INFO user changed folder",
        "10:05:33 INFO save done",
      ),
    },
    makes: "log-report.md",
    task: "Explain in plain words what happened, the cause, what fixed it, and two changes that would keep it from happening again.",
  },
];

/** Which ready job a message starts, and the language its file is written in. */
export interface PracticeJob {
  id: string;
  language: string;
}

export function readyJob(id: string): ReadyJob | undefined {
  return READY_JOBS.find((job) => job.id === id);
}

/** Commands that reach another computer; a practice run has no use for them. */
export const REACHES_OUT =
  /\b(?:curl|wget|iwr|irm|Invoke-WebRequest|Invoke-RestMethod|Send-MailMessage|ssh|scp|sftp|ftp|telnet|gh|start|explorer)\b|\bgit\s+(?:push|clone|fetch|pull)\b|https?:\/\//i;

/** The note only the coworker reads; the chat shows the job's title in the person's language. */
export function readyJobGuide(job: ReadyJob, language: string): string {
  const languageName =
    new Intl.DisplayNames(["en"], { type: "language" }).of(language) ?? "English";
  return [
    "[Note from Sahkarmi. This is not from the owner.]",
    `This is a practice run on made-up data in ${job.sample.name}.`,
    job.task,
    `Save the result as ${job.makes} in your work folder, open it once to check it, and give the file with your answer.`,
    "Do not send, post, buy or sign in anywhere, and use no website: everything you need is in the file. Do not ask questions first.",
    `Write the file and your answer in ${languageName}. End with two short lines on what stands out.`,
  ].join("\n");
}
