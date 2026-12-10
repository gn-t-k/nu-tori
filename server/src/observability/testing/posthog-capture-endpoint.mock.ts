import { vi } from "vitest";

export const mockPostHogCaptureEndpointOk = (overrides?: Partial<{ status: number }>) => {
  return vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(Response.json({ status: 1, ...overrides }));
};

export const mockPostHogCaptureEndpointPendingOk = (response: Promise<Response>) => {
  return vi.spyOn(globalThis, "fetch").mockReturnValue(response);
};

export const mockPostHogCaptureEndpointError = (error: TypeError | number) => {
  const spy = vi.spyOn(globalThis, "fetch");
  return typeof error === "number"
    ? spy.mockResolvedValue(new Response(null, { status: error }))
    : spy.mockRejectedValue(error);
};

export const mockPostHogCaptureEndpointNoResponseError = () => {
  return vi.spyOn(globalThis, "fetch").mockReturnValue(new Promise<Response>(() => {}));
};
