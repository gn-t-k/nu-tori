import type Anthropic from "@anthropic-ai/sdk";
import { R } from "@praha/byethrow";
import type { z } from "zod";
import { parseJson } from "../../../durable-object/anthropic/parse-json";
import { LlmCallError } from "../../../domain/llm-call-error";
import type { PersonalNote } from "../../../personal-note/domain/personal-note";
import type {
  PersonalNoteChangesResult,
  ReadPersonalNoteChange,
} from "../../domain/conversation-provider";
import { haikuPersonalNoteChangesOutputSchema } from "./haiku-personal-note-changes-output-schema";
import { editNoteSentences, listNoteSentences, type NoteSentence } from "./list-note-sentences";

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
        changes: toReadChanges(
          parsed.data.changes.filter(
            ({ who, certainty }) => who === "本人" && certainty === "言い切っている",
          ),
          listNoteSentences(notes),
        ),
        usage: {
          type: "uncached",
          inputTokens: message.usage.input_tokens,
          outputTokens: message.usage.output_tokens,
        },
      })
    : R.fail(new LlmCallError({ errorType: "invalid_response" }));
};

type HaikuChange = z.infer<typeof haikuPersonalNoteChangesOutputSchema>["changes"][number];

const toReadChanges = (
  changes: readonly HaikuChange[],
  sentences: readonly NoteSentence[],
): ReadPersonalNoteChange[] => {
  // 同じ文に両方が付いたら、残る中身の多い replace を採る
  const edits = [
    ...changes.filter(({ kind, text }) => kind === "replace" && text.trim() !== ""),
    ...changes.filter(({ kind }) => kind === "remove"),
  ].flatMap(({ kind, number, text }) => {
    const sentence = sentences[number - 1];
    return sentence === undefined
      ? []
      : [{ ...sentence, text: kind === "replace" ? text : undefined }];
  });
  return [
    // 合計の上限は順に確かめるので、先に空ける
    ...[...Map.groupBy(edits, ({ note }) => note)]
      .map(([note, noteEdits]) => ({ note, body: editNoteSentences(note.body, noteEdits) }))
      .toSorted((a, b) => computeGrowth(a) - computeGrowth(b))
      .map(toNoteChange),
    ...changes.flatMap(({ kind, text }) =>
      kind === "add" || kind === "ask" ? [{ type: kind, body: text }] : [],
    ),
  ];
};

type EditedNote = { note: PersonalNote; body: string };

const computeGrowth = ({ note, body }: EditedNote): number =>
  Array.from(body).length - Array.from(note.body).length;

const toNoteChange = ({ note: { id: noteId }, body }: EditedNote): ReadPersonalNoteChange =>
  body === "" ? { type: "remove", noteId } : { type: "replace", noteId, body };
