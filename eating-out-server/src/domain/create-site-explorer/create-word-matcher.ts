// 正規表現にすると、AI の書いた式によっては照らすのが終わらない。語が無ければ、どの文にも合う
export const createWordMatcher = (words: string): ((text: string) => boolean) => {
  const wanted = words
    .split("|")
    .map(toComparable)
    .filter((word) => word !== "");
  return (text) => {
    const written = [text, decode(text)].map(toComparable);
    return (
      wanted.length === 0 || wanted.some((word) => written.some((form) => form.includes(word)))
    );
  };
};

const toComparable = (text: string): string => text.normalize("NFKC").toLowerCase().trim();

// 日本語の URL は、文字を % の付いた符号に直して書かれている
const decode = (text: string): string => {
  try {
    return decodeURI(text);
  } catch {
    return text;
  }
};
