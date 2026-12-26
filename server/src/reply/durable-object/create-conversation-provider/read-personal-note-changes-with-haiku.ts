import type Anthropic from "@anthropic-ai/sdk";
import { R } from "@praha/byethrow";
import type { LlmCallError } from "../../../domain/llm-call-error";
import { catchAnthropicFailure } from "../../../durable-object/anthropic/catch-anthropic-failure";
import type { PersonalNote } from "../../../personal-note/domain/personal-note";
import type { PersonalNoteChangesResult } from "../../domain/conversation-provider";
import { createHaikuPersonalNoteChangesRequest } from "./create-haiku-personal-note-changes-request";
import { readHaikuPersonalNoteChanges } from "./read-haiku-personal-note-changes";
import { toLlmCallError } from "./to-llm-call-error";

// 次に届いた文章の読み分けを待たせるので、読み分けより短く切る
const personalNoteReadingTimeLimitMs = 10_000;

export const readPersonalNoteChangesWithHaiku = (
  client: Anthropic,
  userId: string,
  request: { body: string; notes: readonly PersonalNote[] },
): R.ResultAsync<PersonalNoteChangesResult, LlmCallError> =>
  R.pipe(
    catchAnthropicFailure(
      client.messages.create(
        { ...createHaikuPersonalNoteChangesRequest(request), metadata: { user_id: userId } },
        { timeout: personalNoteReadingTimeLimitMs },
      ),
    ),
    R.mapError(toLlmCallError),
    R.andThen((message) => readHaikuPersonalNoteChanges(message, request.notes)),
  );
