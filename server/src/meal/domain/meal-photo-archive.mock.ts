import { vi } from "vitest";
import type { MealPhotoArchive } from "./meal-photo-archive";

export const mockMealPhotoArchiveOk = () =>
  ({
    put: vi.fn<MealPhotoArchive["put"]>(() => Promise.resolve()),
    read: vi.fn<MealPhotoArchive["read"]>(() => Promise.resolve(new ArrayBuffer(8))),
    remove: vi.fn<MealPhotoArchive["remove"]>(() => Promise.resolve()),
  }) satisfies MealPhotoArchive;
