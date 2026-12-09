import type { Browser, Page } from "playwright";

export const withIsolatedPage = async <T>(
  {
    browser,
    width,
    height,
    deviceScaleFactor,
  }: { browser: Browser; width: number; height: number; deviceScaleFactor: number },
  use: (page: Page) => Promise<T>,
): Promise<T> => {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor,
    colorScheme: "light",
  });
  try {
    await context.route("**/*", (route) => route.abort());
    return await use(await context.newPage());
  } finally {
    await context.close();
  }
};
