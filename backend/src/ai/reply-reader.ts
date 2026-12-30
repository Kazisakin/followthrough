import { z } from "zod";
import type { Item } from "../model/types.js";
import type { AskClaude } from "./claude.js";
import { REPLY_INSTRUCTIONS } from "./reply-reader.prompt.js";

const schema = z.strictObject({
  updates: z.array(z.strictObject({
    itemId: z.string(),
    kind: z.enum(["received", "promise", "delay"]),
    date: z.string().nullable(),
    quote: z.string(),
  })),
});
export type ReplyUpdate = z.infer<typeof schema>["updates"][number];

/** Tests use a stand-in for this, so they never call Claude. */
export type ReplyReader = (today: string, items: Item[], reply: string) => Promise<ReplyUpdate[]>;

export function claudeReplyReader(ask: AskClaude): ReplyReader {
  return async (today, items, reply) => {
    const weekday = new Date(`${today}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
    const content = JSON.stringify({
      today: `${weekday}, ${today}`,
      items: items.map((i) => ({ itemId: i.id, item: i.item, project: i.project, type: i.type })),
      reply,
    });
    return (await ask(schema, REPLY_INSTRUCTIONS, [{ role: "user", content }])).updates;
  };
}
