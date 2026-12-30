# Followthrough

Followthrough helps a project manager chase overdue items. It loads the Excel list, finds what is late, and uses Claude to write one reminder email per person. Code checks every email against the list, and the manager approves each one.

It never sends an email. All people, projects and replies in this repository are made up.

## Start it

You need [Node.js](https://nodejs.org) 22.13 or newer and a Claude API key.

1. Install the packages:
   ```
   npm install
   ```
2. Copy `backend/.env.example` to `backend/.env`, and paste your key after `ANTHROPIC_API_KEY=`.
3. Start it:
   ```
   npm run dev
   ```
4. Open http://localhost:5173 and upload `backend/sample-data/project-1-sample-data.xlsx`.

Without a key, everything works except writing emails, reading replies and the Claude test.

## What it does

- **Dashboard:** when each late item was due, who to chase first (with their organization, what they owe and the stage), how many emails are approved, and what needs the manager.
- **Chase:** one conversation per person who is late, with their history, notes and items. Claude writes one email per person at the highest stage among their items. The manager can edit, approve or skip it, and compare two side by side.
- **Writing an email:** the email works like a mail app. Click and type, format it from the toolbar, and it saves by itself. **Copy email** keeps the formatting, ready to paste into Gmail or Outlook.
- **Suggestions while you type:** Claude underlines spelling and grammar, unclear wording and bad tone. Point at the words to accept or dismiss a better version, or open the badge to see them all and how the email sounds.
- **Ask Claude:** select some words, or none for the whole email, and ask for a change such as "make it shorter". You see the change marked in the text and choose whether to use it.
- **Paste a reply:** put a reply into the conversation. Claude suggests updates, and the manager accepts or ignores each one.
- **Late items:** everything late, grouped by project, person or organization, each row showing who owes it, when it was due and when it was last chased. Select several and mark them received together.
- **Contacts:** everyone involved, with their organization, email and escalation contact. Edit them or add new people; a new email flows through the whole app.
- **Notifications:** missed promises, missing or wrong details, people to phone, approved emails to send, items due soon, and who can be reminded again. The tool never guesses a missing detail. Desktop alerts are optional.
- **Test results:** shows how well Claude and the fact checker do, including what they miss.
- **Settings:** changes the reminder rules, picks a look (light or graphite), shows the activity history and resets the data.
- **Download Excel:** saves the changes into a copy of the original file.

## What the AI does, and what it does not

| Job | Done by |
|---|---|
| Finding overdue items, stages, senders and escalation contacts | Code |
| Writing the email, using the notes in the list | Claude |
| Checking the facts in the email | Code |
| Suggesting better spelling, grammar and tone | Claude |
| Dropping any suggestion that would break a fact | Code |
| Understanding a pasted reply | Claude |
| Checking dates and quotes in that reading | Code |
| Approving emails and accepting updates | The manager |

If an email fails the check, Claude gets the exact problem and one try to fix it. If it still fails, it cannot be approved. Every manual edit is checked again.

The check compares each date with its own item, so two real dates cannot be swapped. It also blocks missing items, invented deadlines, names, numbers, costs and promises, and emails that do not ask for a date. Wording it cannot confirm is pointed out to the manager.

## Tests

```
npm test
npx playwright install chromium
npm run test:e2e
```

These use a stand-in for the AI, so they are free and need no key. To test the real AI, open **Test results** and choose **Run the test**. The latest result is saved in `backend/results/ai-test.json`.

## Where things are

```
backend/src/model        The rules, the fact checker, Excel and the database
backend/src/ai           Claude's instructions and calls
backend/src/controllers  The API
backend/src/evaluation   The tests of Claude and the fact checker
frontend/src/components  The screens
frontend/src/compose     The email editor and suggestions
e2e                      The browser tests
```

To change how emails sound, edit `backend/src/ai/writer.prompt.ts`. To change what gets underlined, edit `backend/src/ai/reviewer.prompt.ts`.

## What does not work yet

- It does not connect to an inbox. The manager copies an approved email and sends it.
- The fact checker cannot judge tone, so a rude sentence in everyday words can pass it. Claude's suggestions catch most of that, and can miss some. The manager's read is the last check.
- It is built for one manager on one computer, with no sign-in.
- It reads the columns of the supplied Excel file only.

## Tools used

- **In the app:** Claude API (Anthropic) for the emails and replies
- **To build it:** Claude wrote code and drew the icons. ChatGPT and Gemini reviewed the design.
- **Open-source:** React, Vite, Tailwind CSS, Express, Helmet, express-rate-limit, Multer, Zod, ExcelJS, SQLite (built into Node.js), Vitest, Testing Library, Supertest and Playwright, and the Geist font.
