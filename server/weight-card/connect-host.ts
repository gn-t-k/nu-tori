export type HostConnection = {
  request: (method: string, params: Record<string, unknown>) => Promise<unknown>;
  notify: (method: string, params?: Record<string, unknown>) => void;
};

// MCP Apps（2026-01-26 の版）の、カードとホストの JSON-RPC。ホストは親のウィンドウで、答えと通知を postMessage で送ってくる
export const connectHost = (
  onNotification: (method: string, params: Record<string, unknown>) => void,
): HostConnection => {
  const pending = new Map<number, { resolve: (result: unknown) => void; reject: () => void }>();
  let lastRequestId = 0;

  window.addEventListener("message", ({ source, data }: MessageEvent<unknown>) => {
    if (source !== window.parent || !isObject(data) || data["jsonrpc"] !== "2.0") {
      return;
    }
    const { id, method, params } = data;
    if (typeof method !== "string") {
      const waiting = typeof id === "number" ? pending.get(id) : undefined;
      if (waiting === undefined) {
        return;
      }
      if ("result" in data) {
        waiting.resolve(data["result"]);
      } else {
        waiting.reject();
      }
      return;
    }
    if (id === undefined) {
      onNotification(method, isObject(params) ? params : {});
      return;
    }
    // ホストは、カードを片づける前に答えを待つ
    post(
      method === "ui/resource-teardown" || method === "ping"
        ? { id, result: {} }
        : { id, error: { code: -32601, message: "Method not found" } },
    );
  });

  return {
    request: (method, params) =>
      new Promise((resolve, reject) => {
        lastRequestId += 1;
        const id = lastRequestId;
        const timer = setTimeout(() => settle(() => reject(new Error("timeout"))), 30_000);
        const settle = (finish: () => void) => {
          clearTimeout(timer);
          pending.delete(id);
          finish();
        };
        pending.set(id, {
          resolve: (result) => settle(() => resolve(result)),
          reject: () => settle(() => reject(new Error("refused"))),
        });
        post({ id, method, params });
      }),
    notify: (method, params = {}) => post({ method, params }),
  };
};

const post = (message: Record<string, unknown>) => {
  window.parent.postMessage({ jsonrpc: "2.0", ...message }, "*");
};

export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;
