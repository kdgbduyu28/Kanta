import { expect, test as base } from '@playwright/test';

export const test = base.extend<{ guard: void }>({
  // Runs for every test: nothing leaves this machine, and no screen may throw.
  guard: [
    async ({ page, context, baseURL }, run) => {
      const outside: string[] = [];
      const crashes: string[] = [];
      const local = new URL(baseURL!).origin;
      await context.route(
        (url) => /^https?:$/.test(url.protocol) && url.origin !== local,
        (route) => {
          outside.push(route.request().url());
          return route.abort();
        },
      );
      page.on('pageerror', (e) => crashes.push(e.message));

      await run();

      expect(crashes, 'errors thrown in the page').toEqual([]);
      expect(outside, 'requests to other hosts').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
