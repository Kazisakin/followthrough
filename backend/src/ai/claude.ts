import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";

/** A problem with calling Claude. The message is shown to the user. */
export class ClaudeError extends Error {}

function explain(err: unknown, model: string): string {
  if (err instanceof Anthropic.AuthenticationError) return "The AI service did not accept the key. Check backend/.env.";
  if (err instanceof Anthropic.NotFoundError) return `The model "${model}" was not found. Check CLAUDE_MODEL in backend/.env.`;
  if (err instanceof Anthropic.RateLimitError) return "The AI service is getting too many requests. Wait a minute and try again.";
  if (err instanceof Anthropic.APIConnectionError) return "The AI service could not be reached. Check the internet connection.";
  if (err instanceof Anthropic.APIError && /credit/i.test(err.message)) return "The AI account is out of credit.";
  return "The AI could not finish this. Try again.";
}

export type AskClaude = <T>(schema: z.ZodType<T>, system: string, messages: Anthropic.MessageParam[]) => Promise<T>;

/** Asks Claude for an answer in a fixed format. */
export function claude(apiKey: string, model: string): AskClaude {
  const client = apiKey ? new Anthropic({ apiKey, timeout: 60_000, maxRetries: 2 }) : null;
  return async (schema, system, messages) => {
    if (!client) throw new ClaudeError("No AI key yet. Add it to backend/.env, then restart npm run dev.");
    try {
      const reply = await client.messages.parse({
        model, max_tokens: 4000, system, messages,
        output_config: { effort: "low", format: zodOutputFormat(schema) },
      });
      if (reply.parsed_output) return reply.parsed_output;
    } catch (err) {
      console.error("AI call failed:", err instanceof Error ? err.message : "unknown error");
      throw new ClaudeError(explain(err, model));
    }
    throw new ClaudeError("The AI did not return a complete answer. Try again.");
  };
}
