export const breakAtPhrases = (text: string) =>
  text.split("|").flatMap((phrase, index) => (index === 0 ? [phrase] : [<wbr />, phrase]));

export const removePhraseMarks = (text: string) => text.replaceAll("|", "");
