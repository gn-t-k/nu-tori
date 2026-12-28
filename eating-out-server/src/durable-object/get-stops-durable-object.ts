// 場所のヒントが効くのは、その Durable Object を最初に得るときだけ
export const getStopsDurableObject = (env: Pick<Env, "STOPS">) =>
  env.STOPS.get(env.STOPS.idFromName("stops"), { locationHint: "apac-ne" });
