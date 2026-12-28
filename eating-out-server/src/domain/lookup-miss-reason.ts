export const lookupMissReasons = ["unknown_shop", "source_error"] as const;
export type LookupMissReason = (typeof lookupMissReasons)[number];
