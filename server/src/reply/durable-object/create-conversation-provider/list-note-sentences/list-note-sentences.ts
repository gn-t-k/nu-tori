import type { PersonalNote } from "../../../../personal-note/domain/personal-note";

export type NoteSentence = { note: PersonalNote; position: number; text: string };

// text が undefined なら、その文を消す
export type SentenceEdit = { position: number; text: string | undefined };

// 長い文の全体を書き直させると、ほかのところを落としたり言い換えたりした。1文ずつに番号を付け、変わる文だけを答えさせる
export const listNoteSentences = (notes: readonly PersonalNote[]): NoteSentence[] =>
  notes.flatMap((note) =>
    splitIntoSentences(note.body).flatMap(({ text }, position) =>
      text === "" ? [] : [{ note, position, text }],
    ),
  );

export const editNoteSentences = (body: string, edits: readonly SentenceEdit[]): string =>
  splitIntoSentences(body)
    .map(({ marker, text, ending }, position, sentences) => {
      const edit = edits.find((candidate) => candidate.position === position);
      if (edit === undefined) {
        return `${marker}${text}${ending}`;
      }
      if (edit.text === undefined) {
        const startsLine = sentences[position - 1]?.ending.includes("\n") ?? true;
        return startsLine ? "" : ending.replace(/^[^\n]*/u, "");
      }
      const isPunctuated = /[。！？!?]/u.test(ending);
      return `${marker}${isPunctuated ? edit.text.replace(/[。！？!?\s]+$/u, "") : edit.text}${ending}`;
    })
    .join("")
    .trim();

type SentenceParts = { marker: string; text: string; ending: string };

const splitIntoSentences = (body: string): SentenceParts[] =>
  body.split(/(?<=[。！？!?\n])(?![。！？!?\n])/u).map((sentence) => {
    const marker = /^\s*(?:[-*]\s+|[・•]\s*|\d+[.．)）](?!\d)\s*)?/u.exec(sentence)?.[0] ?? "";
    const ending = /[。！？!?\s]*$/u.exec(sentence.slice(marker.length))?.[0] ?? "";
    return {
      marker,
      text: sentence.slice(marker.length, sentence.length - ending.length),
      ending,
    };
  });
