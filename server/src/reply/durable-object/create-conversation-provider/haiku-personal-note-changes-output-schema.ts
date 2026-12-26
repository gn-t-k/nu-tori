import { z } from "zod";

export const haikuPersonalNoteChangesOutputSchema = z.object({
  changes: z.array(
    z.object({
      who: z.enum(["本人", "ほかの人"]),
      certainty: z.enum(["言い切っている", "かもしれない"]),
      kind: z.enum(["add", "replace", "remove", "ask"]),
      number: z.int(),
      text: z.string(),
    }),
  ),
});
