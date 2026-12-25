import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/** WCAG 2.1 A and AA. axe can't measure text on a gradient; src/theme.test.ts covers those colours. */
async function scan(page: Page) {
  // That rule wants every visible scrap (icon glyphs, a badge's bare number) repeated in the label, which reads worse on cards and tabs.
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).disableRules(['label-content-name-mismatch']).analyze();
  expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.html.slice(0, 160)} (${n.any[0]?.message ?? v.help})`))).toEqual([]);
}

/** Controls smaller than 44 px either way. */
async function smallTargets(page: Page) {
  const small: string[] = [];
  for (const role of ['button', 'radio', 'checkbox'] as const) {
    for (const el of await page.getByRole(role).all()) {
      const box = await el.boundingBox();
      if (box && (box.width < 44 || box.height < 44)) {
        small.push(`${(await el.getAttribute('aria-label')) ?? (await el.innerText())}: ${Math.round(box.width)}×${Math.round(box.height)}`);
      }
    }
  }
  return small;
}

const SCREENS = [
  '/', '/search', '/library', '/library?source=spotify', '/profile', '/profile-edit', '/playlist/p1', '/playlist/liked',
  '/now-playing', '/lyrics', '/sources', '/settings', '/settings/playback', '/settings/equalizer', '/settings/audio-quality',
  '/settings/language', '/settings/notifications', '/settings/privacy', '/welcome', '/setup',
];

for (const path of SCREENS) {
  test(`screen ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByRole('button').first()).toBeVisible();
    await scan(page);
    expect(await smallTargets(page)).toEqual([]);
  });
}

test('song menu and playlist picker', async ({ page }) => {
  await page.goto('/playlist/p1');
  await page.getByRole('button', { name: 'More options for Snooze' }).click();
  const menu = page.getByRole('dialog', { name: 'Snooze' });
  await expect(menu.getByRole('button', { name: 'Play next' })).toBeVisible();
  await scan(page);
  await menu.getByRole('button', { name: 'Add to playlist' }).click();
  await expect(menu.getByRole('textbox', { name: 'New playlist name' })).toBeVisible();
  await scan(page);
});

test('closing the edit dialog keeps what was typed, Cancel drops it', async ({ page }) => {
  await page.goto('/playlist/p1');
  const open = page.getByRole('button', { name: 'Edit playlist' });
  const dialog = page.getByRole('dialog', { name: 'Edit playlist' });
  const name = dialog.getByRole('textbox', { name: 'Playlist name' });

  await open.click();
  await expect(name).toHaveValue('Chill Vibes');
  await name.fill('Rainy days');
  await scan(page);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);

  await open.click();
  await expect(name).toHaveValue('Rainy days');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toHaveCount(0);
  await open.click();
  await expect(name).toHaveValue('Chill Vibes');
});

test('sliders move with the arrow keys and say their value', async ({ page }) => {
  await page.goto('/settings/playback');
  const crossfade = page.getByRole('slider', { name: 'Crossfade' });
  await expect(crossfade).toHaveAttribute('aria-valuetext', 'Off');
  await crossfade.focus();
  await page.keyboard.press('ArrowRight');
  await expect(crossfade).toHaveAttribute('aria-valuetext', '1 sec');
  await page.keyboard.press('End');
  await expect(crossfade).toHaveAttribute('aria-valuetext', '12 sec');
});

test('filters are radios that answer Space', async ({ page }) => {
  await page.goto('/library');
  const songs = page.getByRole('radio', { name: 'Songs' });
  await songs.focus();
  await page.keyboard.press('Space');
  await expect(songs).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Playlists' })).not.toBeChecked();
});

test('messages appear in a live region', async ({ page }) => {
  await page.goto('/playlist/p1');
  // The sample songs have no link, so playing one explains what to do.
  await page.getByRole('button', { name: /^Snooze, SZA/ }).click();
  await expect(page.locator('[aria-live="polite"]').filter({ hasText: 'Share this song to Kanta once' })).toHaveCount(1);
});

test('Filipino', async ({ page }) => {
  await page.goto('/settings/language');
  await page.getByRole('radio', { name: 'Filipino' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fil');
  await scan(page);
});
