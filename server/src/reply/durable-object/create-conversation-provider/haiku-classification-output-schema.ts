import { z } from "zod";

export const haikuClassificationOutputSchema = z.object({
  label: z.enum(["meal", "conversation", "unsure"]),
});
