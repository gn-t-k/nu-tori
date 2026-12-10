import { z } from "zod";

// Xcode と LocalTesting は App Store が署名しないので、鎖を確かめる入口を通らない。
export const appStoreEnvironmentSchema = z.enum(["Production", "Sandbox", "Xcode", "LocalTesting"]);

export type AppStoreEnvironment = z.output<typeof appStoreEnvironmentSchema>;
