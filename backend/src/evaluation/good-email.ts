import type { EmailContent, EmailFacts } from "../model/draft-types.js";

const spoken = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });

/** A correct email made without Claude. The tests start from it and then break it. */
export function goodEmail(facts: EmailFacts): EmailContent {
  return {
    subject: "Outstanding items",
    opening: "I am following up on what is still outstanding.",
    items: facts.items.map((i) => ({
      itemId: i.id,
      text: `We are still waiting for the ${i.item} for ${i.project}, due on ${spoken(i.dateDue!)}.${i.blocking ? ` It is holding up the ${i.blocking}.` : ""}`,
    })),
    closing: "Could you please confirm your delivery date?",
  };
}
