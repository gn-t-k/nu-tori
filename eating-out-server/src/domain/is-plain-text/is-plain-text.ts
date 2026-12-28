export const isPlainText = (text: string, maximumLength: number): boolean => {
  const readable = text.normalize("NFKC");
  return (
    readable.trim() !== "" &&
    Array.from(text).length <= maximumLength &&
    !invisible.test(text) &&
    !url.test(readable)
  );
};

const invisible = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]/u;
const url =
  /:\/\/|www\.|[\p{L}\p{N}-]\.(?:[a-z]{2,}\/|(?:com|net|org|jp|info|biz|xyz|dev|app|io|example)(?![a-z]))/iu;
