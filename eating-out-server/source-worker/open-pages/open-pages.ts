import { maximumPagesToOpen } from "../maximum-pages-to-open";
import type { OpenedPage, PagesToOpen } from "../opened-page";
import type { PageRenderer } from "../page-renderer";
import { mapConcurrently } from "../../src/domain/map-concurrently";
import { openPage } from "./open-page";

export const openPages = async (
  request: PagesToOpen,
  launchRenderer: () => Promise<PageRenderer>,
): Promise<OpenedPage[]> => {
  if (request.urls.length > maximumPagesToOpen) throw new Error("一度に開くページが多すぎる");
  let launching: Promise<PageRenderer> | undefined;
  const render: PageRenderer["render"] = async (page) => {
    launching ??= launchRenderer();
    return (await launching).render(page);
  };
  let remainingImageBytes = maximumImageBytes;
  const reserveImageBytes = (byteLength: number): boolean => {
    if (byteLength > remainingImageBytes) return false;
    remainingImageBytes -= byteLength;
    return true;
  };
  try {
    return await mapConcurrently(request.urls, {
      limit: maximumConcurrentPages,
      map: (url) => openPage(url, { ...request, render, reserveImageBytes }),
    });
  } finally {
    await launching?.then((renderer) => renderer.close());
  }
};

const maximumConcurrentPages = 4;
// RPC で1回に返せるのは32MiBまで
const maximumImageBytes = 24 * 1024 * 1024;
