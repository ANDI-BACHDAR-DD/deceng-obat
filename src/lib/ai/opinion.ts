import { z } from "zod";

const name = z.string().trim().min(1).max(120);
/** Names and ingredients. The endpoint never hears who takes them. */
export const Question = z.strictObject({ medicines: z.array(z.strictObject({ name, ingredient: name })).min(2).max(12) });
export type Question = z.infer<typeof Question>;

export const Opinion = z.object({
  notes: z
    .array(
      z.object({
        a: z.string().describe("Name of the first medicine, exactly as given"),
        b: z.string().describe("Name of the second medicine, exactly as given"),
        level: z.enum(["SEVERE", "MODERATE"]),
        effect: z.string().max(300).describe("What can happen, in plain Indonesian"),
        advice: z.string().max(300).describe("What to do, in plain Indonesian"),
      }),
    )
    .max(8),
});
export type Opinion = z.infer<typeof Opinion>;
