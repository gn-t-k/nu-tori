import type Anthropic from "@anthropic-ai/sdk";
import { R } from "@praha/byethrow";
import { match } from "ts-pattern";
import { parseJson } from "../../../durable-object/anthropic/parse-json";
import { LlmCallError } from "../../../domain/llm-call-error";
import type { PersonalNote } from "../../../personal-note/domain/personal-note";
import type {
  PersonalNoteChangesResult,
  ReadPersonalNoteChange,
} from "../../domain/conversation-provider";
import { haikuPersonalNoteChangesOutputSchema } from "./haiku-personal-note-changes-output-schema";

export const readHaikuPersonalNoteChanges = (
  message: Anthropic.Message,
  notes: readonly PersonalNote[],
): R.Result<PersonalNoteChangesResult, LlmCallError> => {
  if (message.stop_reason === "max_tokens" || message.stop_reason === "refusal") {
    return R.fail(new LlmCallError({ errorType: "invalid_response" }));
  }
  const text = message.content.map((block) => (block.type === "text" ? block.text : "")).join("");
  const parsed = haikuPersonalNoteChangesOutputSchema.safeParse(parseJson(text));
  return parsed.success
    ? R.succeed({
        changes: parsed.data.changes
          .filter(({ who, certainty }) => who === "本人" && certainty === "言い切っている")
          .flatMap((change) => toReadChange(change, notes[change.number - 1])),
        usage: {
          type: "uncached",
          inputTokens: message.usage.input_tokens,
          outputTokens: message.usage.output_tokens,
        },
      })
    : R.fail(new LlmCallError({ errorType: "invalid_response" }));
};

const toReadChange = (
  { kind, text }: { kind: "add" | "replace" | "remove" | "ask"; text: string },
  note: PersonalNote | undefined,
): ReadPersonalNoteChange[] =>
  match(kind)
    .returnType<ReadPersonalNoteChange[]>()
    .with("add", "ask", (type) => [{ type, body: text }])
    .with("replace", (type) => (note === undefined ? [] : [{ type, noteId: note.id, body: text }]))
    .with("remove", (type) => (note === undefined ? [] : [{ type, noteId: note.id }]))
    .exhaustive();
