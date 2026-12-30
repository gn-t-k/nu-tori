import { weightKilograms } from "../../shared/accepted-ranges.json";
import { connectHost, isObject } from "./connect-host";
import { formatWeight, parseWeightInput, stepWeight } from "./parse-weight-input";

type Phase =
  | { type: "waiting" }
  | { type: "editing" }
  | { type: "recording"; weight: number }
  | { type: "recorded"; weight: number; status: "recorded" | "corrected" | "already_recorded" }
  | { type: "failed"; reason: "refused" | "unknown" | "unsupported" | "no_card" };

const reminderRequest = "毎朝、体重を聞いて nu-tori に記録する定期タスクを作って";

const findElement = <TElement extends HTMLElement>(
  id: string,
  elementType: new () => TElement,
): TElement => {
  const element = document.getElementById(id);
  if (!(element instanceof elementType)) {
    throw new Error(`カードに ${id} が無い`);
  }
  return element;
};

const weightInput = findElement("weight", HTMLInputElement);
const previousText = findElement("previous", HTMLParagraphElement);
const decreaseButton = findElement("decrease", HTMLButtonElement);
const increaseButton = findElement("increase", HTMLButtonElement);
const recordButton = findElement("record", HTMLButtonElement);
const statusText = findElement("status", HTMLParagraphElement);
const remindButton = findElement("remind", HTMLButtonElement);
const remindStatusText = findElement("remind-status", HTMLParagraphElement);

let phase: Phase = { type: "waiting" };
let cardRequestId: string | undefined;
// 記録できるたびに増やして requestId を使い切りにする。同じ値に戻して記録しなおしても、前の記録のやり直しと取られない
let recordedCount = 0;
// チャットを開き直すと、同じ結果でカードが描き直され、上の数え方が 0 に戻る。描くたびに変わる値を混ぜ、前に描いたカードの requestId と重ねない
const drawingId = crypto.getRandomValues(new Uint32Array(2)).join("-");
let recordedWeightId: string | undefined;
let hostCapabilities: Record<string, unknown> = {};

const describePhase = (): string => {
  if (phase.type === "recorded") {
    const { weight, status } = phase;
    const result = {
      recorded: "を記録しました",
      corrected: "に直しました",
      already_recorded: "は、もう記録してあります",
    }[status];
    return `${formatWeight(weight)} kg ${result}。直すときは、数字を変えてもう一度記録してください。`;
  }
  if (phase.type === "failed") {
    return {
      refused: "記録できませんでした。もう一度お試しください。",
      unknown:
        "記録できたか確かめられませんでした。同じ数字のままもう一度押しても、二重には記録されません。",
      unsupported: "この画面からは記録できません。チャットで体重を伝えてください。",
      no_card: "カードを用意できませんでした。もう一度、体重を記録したいと伝えてください。",
    }[phase.reason];
  }
  return phase.type === "editing" && parseWeightInput(weightInput.value) === undefined
    ? `${weightKilograms.minimum}〜${weightKilograms.maximum} kg の数字を入れてください。`
    : "";
};

const setText = (element: HTMLElement, text: string) => {
  // 同じ文を書き直すと、読み上げが繰り返される
  if (element.textContent !== text) {
    element.textContent = text;
  }
};

const render = () => {
  const weight = parseWeightInput(weightInput.value);
  const locked = cardRequestId === undefined || phase.type === "recording";
  weightInput.disabled = locked;
  decreaseButton.disabled = locked || weight === undefined;
  increaseButton.disabled = locked || weight === undefined;
  recordButton.disabled = locked || weight === undefined || phase.type === "recorded";
  recordButton.setAttribute("aria-busy", String(phase.type === "recording"));
  setText(statusText, describePhase());
  remindButton.hidden = recordedCount === 0 || !isObject(hostCapabilities["message"]);
};

const setPhase = (next: Phase) => {
  phase = next;
  render();
};

const receiveCard = (result: Record<string, unknown>) => {
  const { structuredContent } = result;
  if (!isObject(structuredContent) || typeof structuredContent["requestId"] !== "string") {
    setPhase({ type: "failed", reason: "no_card" });
    return;
  }
  // 同じ結果がもう一度届いても、打ちかけの数字を消さない
  if (cardRequestId !== undefined) {
    return;
  }
  cardRequestId = structuredContent["requestId"];
  const previous = structuredContent["previousWeight"];
  if (isObject(previous) && typeof previous["weightKilograms"] === "number") {
    weightInput.value = formatWeight(previous["weightKilograms"]);
    previousText.textContent = `前回 ${weightInput.value} kg${describeDay(previous["measuredAt"])}`;
  } else {
    previousText.textContent = "まだ記録がありません";
  }
  setPhase({ type: "editing" });
};

const describeDay = (localDateTime: unknown): string => {
  const matched =
    typeof localDateTime === "string" ? /^\d+-(\d+)-(\d+)T/u.exec(localDateTime) : null;
  return matched === null ? "" : `（${Number(matched[1])}月${Number(matched[2])}日）`;
};

const applyHostContext = ({ theme }: Record<string, unknown>) => {
  if (theme === "light" || theme === "dark") {
    document.documentElement.style.colorScheme = theme;
  }
};

const host = connectHost((method, params) => {
  if (method === "ui/notifications/tool-result") {
    receiveCard(params);
  } else if (method === "ui/notifications/tool-cancelled") {
    setPhase({ type: "failed", reason: "no_card" });
  } else if (method === "ui/notifications/host-context-changed") {
    applyHostContext(params);
  }
});

const record = async () => {
  const weight = parseWeightInput(weightInput.value);
  if (weight === undefined || cardRequestId === undefined || recordButton.disabled) {
    return;
  }
  if (!isObject(hostCapabilities["serverTools"])) {
    setPhase({ type: "failed", reason: "unsupported" });
    return;
  }
  weightInput.value = formatWeight(weight);
  setPhase({ type: "recording", weight });
  const result = await host
    .request("tools/call", {
      name: "record_weight",
      arguments: {
        requestId: `${cardRequestId}-${drawingId}-${recordedCount}`,
        weightKilograms: weight,
        ...(recordedWeightId === undefined ? {} : { correctsWeightId: recordedWeightId }),
      },
    })
    .catch((error: unknown) =>
      error instanceof Error && error.message === "timeout" ? "unknown" : "refused",
    );
  if (!isObject(result) || result["isError"] === true) {
    setPhase({ type: "failed", reason: result === "unknown" ? "unknown" : "refused" });
    return;
  }
  const structuredContent = isObject(result["structuredContent"])
    ? result["structuredContent"]
    : {};
  const corrects = recordedWeightId !== undefined;
  recordedCount += 1;
  if (typeof structuredContent["weightId"] === "string") {
    recordedWeightId = structuredContent["weightId"];
  }
  setPhase({
    type: "recorded",
    weight,
    status:
      structuredContent["status"] === "already_recorded"
        ? "already_recorded"
        : corrects
          ? "corrected"
          : "recorded",
  });
  if (isObject(hostCapabilities["updateModelContext"])) {
    const text = `使う人が、体重の入力カードで ${formatWeight(weight)} kg ${corrects ? "に直した" : "を記録した"}。（weightId: ${recordedWeightId ?? "不明"}）`;
    // 伝わらなくても記録は済んでいるので、画面には出さない
    host.request("ui/update-model-context", { content: [{ type: "text", text }] }).catch(() => {});
  }
};

const askForReminder = async () => {
  remindButton.disabled = true;
  const result = await host
    .request("ui/message", { role: "user", content: [{ type: "text", text: reminderRequest }] })
    .catch(() => ({ isError: true }));
  remindButton.disabled = false;
  setText(
    remindStatusText,
    isObject(result) && result["isError"] !== true
      ? "続きは、チャットで確かめてください。"
      : "チャットに送れたか確かめられませんでした。届いていなければ、もう一度お試しください。",
  );
};

const step = (steps: -1 | 1) => {
  const weight = parseWeightInput(weightInput.value);
  if (weight !== undefined) {
    weightInput.value = formatWeight(stepWeight(weight, steps));
    setPhase({ type: "editing" });
  }
};

const reportSizeChanges = () => {
  let reportedHeight = 0;
  new ResizeObserver(() => {
    const height = Math.ceil(document.body.getBoundingClientRect().height);
    if (height !== reportedHeight) {
      reportedHeight = height;
      host.notify("ui/notifications/size-changed", { width: window.innerWidth, height });
    }
  }).observe(document.body);
};

const connect = async () => {
  const initialized = await host.request("ui/initialize", {
    appInfo: { name: "nu-tori-weight-card", version: "1.0.0" },
    appCapabilities: { availableDisplayModes: ["inline"] },
    protocolVersion: "2026-01-26",
  });
  if (isObject(initialized)) {
    hostCapabilities = isObject(initialized["hostCapabilities"])
      ? initialized["hostCapabilities"]
      : {};
    applyHostContext(isObject(initialized["hostContext"]) ? initialized["hostContext"] : {});
  }
  host.notify("ui/notifications/initialized");
  reportSizeChanges();
  render();
};

decreaseButton.addEventListener("click", () => step(-1));
increaseButton.addEventListener("click", () => step(1));
weightInput.addEventListener("input", () => setPhase({ type: "editing" }));
// 枠の中ではフォームの送信が止められうるので、Enter を自分で受ける
weightInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.isComposing) {
    void record();
  }
});
recordButton.addEventListener("click", () => void record());
remindButton.addEventListener("click", () => void askForReminder());
render();
connect().catch(() => setPhase({ type: "failed", reason: "no_card" }));
