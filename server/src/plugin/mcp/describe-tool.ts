type ToolKind = "read" | "add" | "replace" | "delete";

const hints = {
  read: { readOnlyHint: true, destructiveHint: false },
  add: { readOnlyHint: false, destructiveHint: false },
  replace: { readOnlyHint: false, destructiveHint: true },
  delete: { readOnlyHint: false, destructiveHint: true },
} as const satisfies Record<ToolKind, unknown>;

export const describeTool = (title: string, kind: ToolKind) => ({
  title,
  annotations: { title, ...hints[kind], idempotentHint: true, openWorldHint: false },
});
