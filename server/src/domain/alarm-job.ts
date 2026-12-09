export type AlarmJob<Stores, Deps, Report> = {
  advance: (stores: Stores, deps: Deps) => Promise<AlarmJobOutcome<Report>>;
  computeNextAt: (stores: Stores, now: Date) => Date | undefined;
};

type AlarmJobOutcome<Report> = { report: Report } & (
  | { result: "advanced" }
  | { result: "stopped"; error: unknown }
  // 失敗した。この仕事の時刻には張り直さず、Cloudflare のアラームのやり直しに任せる
  | { result: "left_to_alarm_retry"; error: unknown }
);
