// Better Auth はメールを必須にするので、Apple のメールの代わりに sub と関係ない仮の値を入れる
export const createPlaceholderUser = () => ({
  name: "",
  // oxlint-disable-next-line nu-tori/no-random-uuid -- 仮のメールの名前で、ID として比べない
  email: `${crypto.randomUUID()}@nu-tori.invalid`,
  emailVerified: false,
});
