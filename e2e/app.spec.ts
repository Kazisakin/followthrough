import { expect, test, type Page } from "@playwright/test";

const goTo = (page: Page, name: string) => page.getByRole("navigation", { name: "Screens" }).getByRole("button", { name, exact: true }).click();
const choose = (page: Page, person: string) => page.getByRole("navigation", { name: "People" }).getByRole("button", { name: person }).click();

test("the four demo steps, and a mistake that is caught", async ({ page }) => {
  // 1. Load the Excel file.
  await page.goto("/");
  await page.getByLabel("Choose your Excel file").setInputFiles("backend/sample-data/project-1-sample-data.xlsx");

  // 2. See what is overdue, by project and by person.
  await expect(page.getByRole("heading", { name: "24 items overdue" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Who to chase first" }).getByRole("button", { name: /Omar Haddad/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Write 13 emails" })).toBeVisible();
  await goTo(page, "Late items");
  await expect(page.getByRole("heading", { name: "24 items are late" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Project Alder" })).toContainText("11 late items");
  await page.getByRole("button", { name: "By person" }).click();
  await expect(page.getByRole("region", { name: "Avery Stone" })).toContainText("4 late items");
  await page.getByRole("button", { name: "By project" }).click();

  // 3. Write the emails, and put a friendly one next to a firm one.
  await goTo(page, "Chase");
  await page.getByRole("button", { name: "Write 13 emails" }).click();
  await expect(page.getByText("13 emails written")).toBeVisible();
  await page.getByRole("button", { name: "Compare two" }).click();
  await expect(page.getByRole("region", { name: "First email" }).getByText("Friendly email")).toBeVisible();
  await expect(page.getByRole("region", { name: "Second email" }).getByText("Firm email")).toBeVisible();
  await page.getByRole("button", { name: "Stop comparing" }).click();
  await choose(page, "Felix Arsenault");
  await expect(page.getByRole("heading", { name: "Phone Felix Arsenault" })).toBeVisible();

  // A wrong date is caught, and the email cannot be approved until it is right.
  await choose(page, "Sofia Marchetti");
  const sofia = page.getByRole("article", { name: "Conversation with Sofia Marchetti" });
  const plans = sofia.locator('[data-part="OI-007"]');
  await plans.fill((await plans.innerText()).replace("December 18", "December 28"));
  await expect(sofia.getByRole("button", { name: /^Blocked/ })).toBeVisible();
  await expect(sofia.getByRole("button", { name: "Approve" })).toBeDisabled();
  await sofia.getByRole("button", { name: /^Blocked/ }).click();
  await expect(page.getByText("OI-007 mentions December 28", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Fix it" }).click();
  await sofia.getByRole("button", { name: "Use this version" }).click();
  await expect(sofia.getByText("Every fact matches your Excel file")).toBeVisible();

  // 4. Approve, then mark the item received so it leaves the list.
  await sofia.getByRole("button", { name: "Approve" }).click();
  await expect(sofia.getByText("Approved. Demo, not sent.")).toBeVisible();
  await goTo(page, "Late items");
  const receive = async (id: string) => {
    await page.getByRole("checkbox", { name: `Select ${id}` }).check();
    await page.getByRole("button", { name: "Mark received" }).click();
  };
  await receive("OI-007");
  await expect(page.getByRole("heading", { name: "23 items are late" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Select OI-007" })).toHaveCount(0);

  // A whole selection can be undone at once.
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("heading", { name: "24 items are late" })).toBeVisible();
  await receive("OI-007");
  await expect(page.getByRole("heading", { name: "23 items are late" })).toBeVisible();

  // The work is still there after a refresh, and can be reset.
  await page.reload();
  await goTo(page, "Late items");
  await expect(page.getByRole("heading", { name: "23 items are late" })).toBeVisible();
  await goTo(page, "Settings");
  await page.getByRole("button", { name: "Reset to the uploaded file" }).click();
  await page.getByRole("button", { name: "Yes, reset" }).click();
  await goTo(page, "Late items");
  await expect(page.getByRole("heading", { name: "24 items are late" })).toBeVisible();
});

test("change a rule, read a reply, record a reminder, see the test results", async ({ page }) => {
  await page.goto("/");

  // The live change from the brief: 10 days between reminders in place of 7.
  await goTo(page, "Settings");
  await expect(page.getByText("13 emails and 1 call")).toBeVisible();
  await page.getByLabel("Days between reminders").fill("10");
  await page.getByRole("button", { name: "Save rules" }).click();
  await expect(page.getByText("9 emails and 1 call")).toBeVisible();
  await page.getByLabel("Days between reminders").fill("7");
  await page.getByRole("button", { name: "Save rules" }).click();
  await expect(page.getByText("13 emails and 1 call")).toBeVisible();

  await goTo(page, "Chase");
  await choose(page, "Daniel Cho");
  await page.getByRole("button", { name: "Paste a reply" }).click();
  await page.getByLabel("Their reply").fill("Hi, the schedule is attached.");
  await page.getByRole("button", { name: "Read reply" }).click();
  await page.getByRole("listitem", { name: "Suggestion for OI-009" }).getByRole("button", { name: "Accept" }).click();
  await expect(page.getByRole("heading", { name: "16 people are late" })).toBeVisible();

  await choose(page, "Yusuf Demir");
  const yusuf = page.getByRole("article", { name: "Conversation with Yusuf Demir" });
  await yusuf.getByRole("button", { name: "Write email" }).click();
  await yusuf.getByRole("button", { name: "Approve" }).click();
  await yusuf.getByRole("button", { name: "I sent it" }).click();
  await expect(yusuf.getByText("Wait until January 5")).toBeVisible();

  await goTo(page, "Test results");
  await expect(page.getByText("17 of 20 mistakes blocked, 2 pointed out, 1 missed")).toBeVisible();
  await expect(page.getByText("Not tested yet")).toBeVisible();
});

test("notifications lead to the right place, and clear once dealt with", async ({ page }) => {
  await page.goto("/");
  await goTo(page, "Settings");
  await page.getByRole("button", { name: "Reset to the uploaded file" }).click();
  await page.getByRole("button", { name: "Yes, reset" }).click();

  await goTo(page, "Notifications");
  await expect(page.getByRole("heading", { name: "6 things need you" })).toBeVisible();
  await expect(page.getByLabel("12 unread")).toBeVisible();
  await page.getByRole("button", { name: /^Open Avery Stone/ }).click();
  await expect(page.getByRole("article", { name: "Conversation with Avery Stone" })).toBeVisible();
  await expect(page.getByLabel("11 unread")).toBeVisible();

  // Correcting a wrong date puts the item into the next email.
  await goTo(page, "Notifications");
  await page.getByRole("button", { name: /^Fix: Transformer/ }).click();
  await page.getByLabel("Due date for OI-032").fill("2026-12-20");
  await page.getByRole("listitem").filter({ hasText: "Transformer location approval has a wrong due date" }).getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "5 things need you" })).toBeVisible();
});

test("Claude helps with the writing, and the fact check still decides", async ({ page }) => {
  await page.goto("/");
  await goTo(page, "Chase");
  await choose(page, "Margot Leclerc");
  const margot = page.getByRole("article", { name: "Conversation with Margot Leclerc" });
  await margot.getByRole("button", { name: "Write email" }).click();

  // A rude sentence passes the fact check, so the writing check underlines it as it is typed.
  const message = margot.getByRole("textbox", { name: "Message" });
  const opening = message.locator('[data-part="opening"]');
  const RUDE = "Honestly, this is getting ridiculous.";
  await opening.fill(RUDE);
  await expect(margot.getByText("Saved")).toBeVisible();
  await expect(margot.getByRole("button", { name: "1 suggestion" })).toBeVisible();
  expect(await page.evaluate(() => CSS.highlights.get("tone")?.size)).toBe(1);
  await opening.hover({ position: { x: 40, y: 10 } });
  await page.getByRole("dialog", { name: "Tone suggestion" }).getByRole("button", { name: "Accept" }).click();
  await expect(opening).toHaveText("I hope you are well.");
  await expect(margot.getByRole("button", { name: "No suggestions" })).toBeVisible();

  // Undo brings the words back, and the panel lists the same suggestion.
  await message.press("ControlOrMeta+z");
  await expect(opening).toHaveText(RUDE);
  await margot.getByRole("button", { name: "1 suggestion" }).click();
  const panel = page.getByRole("complementary", { name: "Details" });
  await expect(panel.getByRole("region", { name: "Tone", exact: true }).first()).toContainText("rude");
  await panel.getByRole("button", { name: "Dismiss" }).click();
  await expect(panel.getByText("No suggestions left")).toBeVisible();

  // If a save fails, the words are kept and saved a moment later.
  await page.route("**/api/drafts", (route) => route.abort(), { times: 1 });
  await opening.fill("I hope you are doing well.");
  await expect(margot.getByText("Not saved")).toBeVisible();
  await expect(margot.getByText("Saved", { exact: true })).toBeVisible();
  await opening.fill(RUDE);
  await expect(margot.getByText("Saved", { exact: true })).toBeVisible();

  // A request that would invent a deadline cannot be used. A safe one can.
  const ask = async (request: string) => {
    await margot.getByRole("button", { name: "Ask", exact: true }).click();
    await margot.getByLabel("What should change?").fill(request);
    await margot.getByRole("button", { name: "Ask", exact: true }).click();
  };
  await ask("Say we need it by Friday");
  await expect(margot.getByRole("button", { name: "Use this version" })).toBeDisabled();
  await margot.getByRole("button", { name: "Keep mine" }).click();
  await ask("Make it shorter");
  await margot.getByRole("button", { name: "Use this version" }).click();
  await expect(opening).toHaveText("A short note about what we are waiting for.");
});

test("works on a phone, with the details hidden until asked for", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await goTo(page, "Chase");
  await choose(page, "Avery Stone");
  await expect(page.getByRole("complementary", { name: "Details" })).toHaveCount(0);
  await page.getByRole("button", { name: "4 items" }).click();
  await expect(page.getByRole("complementary", { name: "Details" })).toBeVisible();
  await page.getByRole("button", { name: "Hide details" }).click();
  await page.getByRole("button", { name: "Back to the list" }).click();
  await expect(page.getByRole("navigation", { name: "People" })).toBeVisible();
  for (const name of ["Dashboard", "Late items", "Notifications", "Test results", "Settings"]) {
    await goTo(page, name);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});

test("formats an email like a mail app, and keeps it", async ({ page }) => {
  await page.goto("/");
  await goTo(page, "Chase");
  await choose(page, "Colette Baird");
  const colette = page.getByRole("article", { name: "Conversation with Colette Baird" });
  await colette.getByRole("button", { name: /Write one email about all/ }).click();
  const message = colette.getByRole("textbox", { name: "Message" });
  const part = (id: string) => message.locator(`[data-part="${id}"]`);
  const tool = (name: string) => colette.getByRole("toolbar", { name: "Formatting" }).getByRole("button", { name, exact: true }).click();
  const all = ["opening", "OI-024", "OI-025", "closing"];
  const intact = async () => {
    for (const id of all) await expect(part(id)).toHaveCount(1);
    await expect(colette.getByText("Every fact matches your Excel file")).toBeVisible();
  };
  await part("opening").selectText();
  for (const name of ["Bold", "Italic", "Underline", "Strikethrough"]) await tool(name);
  await expect(part("opening").locator("b")).toHaveCount(1);
  await tool("Remove formatting");
  await expect(part("opening").locator("b, i, u, strike, s")).toHaveCount(0);
  await tool("Bold");
  await colette.getByLabel("Size").selectOption("Large");
  await colette.getByLabel("Font", { exact: true }).selectOption("Serif");
  await tool("Text colour");
  await colette.getByRole("group", { name: "Choose a colour" }).getByRole("button", { name: "blue" }).click();
  for (const name of ["Align centre", "Align left", "Indent more", "Indent less", "Quote"]) { await tool(name); await intact(); }

  await part("OI-024").selectText();
  await tool("Numbered list");
  await expect(message.locator("ol")).not.toHaveCount(0);
  await intact();
  await part("closing").selectText();
  await tool("Insert link");
  await colette.getByLabel("Link address").fill("example.com/plans");
  await colette.getByRole("button", { name: "Add" }).click();
  await expect(part("closing").locator('a[href="https://example.com/plans"]')).toHaveText("Could you please confirm your delivery date?");
  await tool("Undo");
  await expect(message.locator("a")).toHaveCount(0);
  await tool("Redo");
  await expect(message.locator("a")).toHaveCount(1);
  await intact();

  // Pasting keeps the words and simple formatting. Pictures and scripts are left out.
  await part("closing").click();
  await page.keyboard.press("End");
  await message.evaluate((el) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/html", '<b onclick="alert(1)"> Pasted</b><img src="x" onerror="document.title=1"><style>p { color: red }</style><script>document.title = 1</script>');
    el.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
  });
  await expect(message).toContainText("Pasted");
  await expect(message.locator("img, script, [onclick]")).toHaveCount(0);
  await expect(message).not.toContainText("document.title");
  await expect(message).not.toContainText("color: red");

  // A new line is typed, everything is saved, and it is all there after a refresh.
  await part("closing").click();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Thank you for your help.");
  await expect(colette.getByText("Saved")).toBeVisible();
  await page.reload();
  await goTo(page, "Chase");
  await choose(page, "Colette Baird");
  await expect(message.locator('font[color="#3b82d6"]').first()).toBeVisible();
  await expect(message).toContainText("Thank you for your help.");
  await expect(message.locator("ol")).not.toHaveCount(0);

  // Approving locks it, with the formatting still there.
  await colette.getByRole("button", { name: "Approve" }).click();
  await expect(message).toHaveCount(0);
  await expect(colette.locator('font[color="#3b82d6"]').first()).toBeVisible();
});

test("the contacts screen lists, edits and adds people", async ({ page }) => {
  await page.goto("/");
  await goTo(page, "Contacts");
  await expect(page.getByRole("heading", { name: /contacts/ })).toBeVisible();

  // Felix has no email, so he is phoned. Give him one on the contacts screen.
  await page.getByRole("searchbox", { name: "Search contacts" }).fill("Felix");
  const felix = page.getByRole("listitem").filter({ hasText: "Felix Arsenault" });
  await felix.getByRole("button", { name: "Edit" }).click();
  await felix.getByLabel("Email", { exact: true }).fill("felix@delta.example");
  await felix.getByRole("button", { name: "Save" }).click();
  await expect(felix.getByText("felix@delta.example")).toBeVisible();

  // He now gets an email instead of a phone call.
  await goTo(page, "Chase");
  await choose(page, "Felix Arsenault");
  await expect(page.getByRole("button", { name: "Write email" })).toBeVisible();

  // Add a brand-new contact.
  await goTo(page, "Contacts");
  await page.getByRole("button", { name: "Add contact" }).click();
  await page.getByLabel("New contact name").fill("Grace Lin");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search contacts" }).fill("Grace");
  await expect(page.getByText("Grace Lin")).toBeVisible();
});

test("late items can be grouped by organization", async ({ page }) => {
  await page.goto("/");
  await goTo(page, "Late items");
  await page.getByRole("button", { name: "By organization" }).click();
  await expect(page.getByRole("region", { name: "Velloway Traffic Engineering" })).toBeVisible();
  // Select all shown and clear works.
  await page.getByRole("checkbox", { name: "Select all shown" }).check();
  await expect(page.getByText(/items selected/)).toBeVisible();
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page.getByText(/items selected/)).toHaveCount(0);
});
