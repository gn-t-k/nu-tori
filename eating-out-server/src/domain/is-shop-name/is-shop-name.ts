export const isShopName = (name: string): boolean => {
  const readable = name.normalize("NFKC");
  return (
    readable.trim() !== "" &&
    Array.from(name).length <= maximumLength &&
    !invisible.test(name) &&
    !url.test(readable)
  );
};

const maximumLength = 40;
const invisible = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]/u;
const url = /:\/\/|www\.|[\p{L}\p{N}-]\.[a-z]{2,}\//iu;
