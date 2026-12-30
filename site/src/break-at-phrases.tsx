export const breakAtPhrases = (text: string) =>
  text
    .split("|")
    .flatMap((phrase, index) =>
      index === 0 ? keepAppName(phrase) : [<wbr />, ...keepAppName(phrase)],
    );

export const removePhraseMarks = (text: string) => text.replaceAll("|", "");

const appName = "nu-tori";

const keepAppName = (phrase: string) =>
  phrase
    .split(appName)
    .flatMap((part, index) =>
      index === 0 ? [part] : [<span class="lp-nowrap">{appName}</span>, part],
    );
