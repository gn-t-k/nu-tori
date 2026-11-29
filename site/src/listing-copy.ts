// 掲載情報の文言の1欄。draft は仮の文で、残っているあいだは scripts/app-store-connect-listing が App Store Connect に写さない（仕様 #853「文言の扱い」）
export type ListingCopy = { status: "draft" | "final"; text: string };
