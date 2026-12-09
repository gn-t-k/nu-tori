export type CurrentRecord<TValue> =
  | { status: "value"; value: TValue }
  | { status: "deleted" }
  | { status: "absent" };

export type PresentRecord<TValue> = Exclude<CurrentRecord<TValue>, { status: "absent" }>;
