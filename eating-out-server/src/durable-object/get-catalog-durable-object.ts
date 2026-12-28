// 場所のヒントが効くのは、その Durable Object を最初に得るときだけ
export const getCatalogDurableObject = (env: Pick<Env, "CATALOG">) =>
  env.CATALOG.get(env.CATALOG.idFromName("catalog"), { locationHint: "apac-ne" });
