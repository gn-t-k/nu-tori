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
// 改行などの制御文字、行の区切り、幅の無い文字、文字の向きを変える文字
const invisible = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]/u;
// 「Mr.テスト」のような点の入った店の名前は通すので、ドメインだけの形は後ろに / があるときだけ URL とみなす
const url = /:\/\/|www\.|[\p{L}\p{N}-]\.[a-z]{2,}\//iu;
