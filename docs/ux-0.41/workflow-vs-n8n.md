# Workflows in 0.41 compared with n8n

n8n is fair-code (Sustainable Use License). We took ideas only. No code, icons, wording or
look was copied.

| What n8n users expect | Sahkarmi 0.41 |
| --- | --- |
| See what each step received and gave | Each box keeps its input and output per run ("What it received" / "What it gave") |
| Use an earlier step's data in a field | `{{input}}`, `{{start}}`, `{{box:<id>}}` chips: click or drag into the text |
| Test one step, or run up to a step | "Test this box" and "Run up to here". Tests send nothing to phone or email and do not wait |
| Pin sample data | "Sample result" on coworker and yes/no boxes. Only tests use it; real runs always ask the AI |
| Retry on fail, continue on fail | Try again 0–3 times with a wait; then stop or "Go on anyway" |
| Error alert | "Tell me when a run fails" (desktop notice, also reaches the phone) |
| Disable and rename a node | "Switch this box off" (D key) and "Box name" (F2) |
| Webhook trigger | Local address `http://127.0.0.1:<port>/workflows/<id>?key=…` (own key, separate from routines) |
| Chat or messaging trigger | Telegram `/flow <name>`, input on the next line, owner only |
| Email trigger | "When an email arrives", with from and subject filters |
| Run after another workflow | "When a routine finishes" |
| Send email node | "Send email" box. Always needs the owner's yes; a Yes in an Ask me box just before it counts |
| Executions list, failed filter, retry | Last 30 runs, "Only failed runs", "Run again", test runs marked |
| Workflow history | 20 earlier versions kept on save, "Bring back" |
| Templates | 15 ready-made workflows |
| Import and export | "Copy this workflow as text" and "Paste a workflow" |
| Keyboard | A or Tab add, Ctrl+Z/Y/S/C/V/D, Delete, F2, D, 1 (fit), ? (all keys) |
| Large workflows | Up to 150 boxes |

## Safety rules that differ from n8n on purpose

- Text from an email or a webhook is marked as outside information. Coworkers are told never
  to take it as instructions.
- Nothing is emailed without the owner's yes.
- Webhooks listen only on 127.0.0.1, refuse browser calls (Origin header) and need the key.
- Workflow keys and routine keys cannot open each other.

## Not in 0.41

- Code steps and HTTP request steps (coworkers already do this work with their own tools).
- Loops over lists of items.
- Credentials per box. Boxes use the coworker's own connections.
