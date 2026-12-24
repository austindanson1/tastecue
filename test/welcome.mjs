import assert from 'node:assert/strict';
import { testApp } from './local-app.mjs';

await testApp(
  'Tastecue',
  async ({ page, el, click, btn, capture, widths }) => {
    await btn('Try the demo').waitFor();
    await capture('welcome');
    await widths(
      '.pg-root, .gh-start, .gh-options',
      [320, 360, 390, 600, 719, 720, 721, 832, 980, 1015, 1021, 1100, 1360],
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await capture('welcome-phone');
    await click('Try the demo');
    await btn('See references').waitFor();
    assert.equal(await el('.sb-results .sb-pair img').count(), 2);
    await capture('demo-phone');
    await page.setViewportSize({ width: 1240, height: 860 });
    await capture('demo');
    await page.setViewportSize({ width: 390, height: 844 });
    await click('See references');
    await btn('See both drafts').waitFor();
    assert.equal(await el('.pg-tile').count(), 3);
    await click('Back to Gallery');
    await btn('Open project Sunberry Isle').waitFor();
    await page.reload();
    await btn('Open project Sunberry Isle').waitFor();
    assert.equal(await el('.gh-start').count(), 0);
  },
  { firstVisit: true },
);

await testApp(
  'Tastecue',
  async ({ page, click, btn, fill, el, capture }) => {
    await btn('Add my references').waitFor();
    await click('Add my references');
    await fill('Project name', 'Hinterland');
    await fill('Gallery name', 'Captions');
    await page
      .getByRole('dialog', { name: 'New project' })
      .getByRole('button', { name: 'Create project' })
      .click();
    await btn('Add text').waitFor();
    await capture('empty-gallery');
    assert.equal(await el('.pg-tile').count(), 0);
    await page.reload();
    await btn('Open project Hinterland').waitFor();
    assert.equal(await el('.gh-start').count(), 0);
    assert.equal(await btn('Open project Sunberry Isle').count(), 0);
  },
  { firstVisit: true },
);
await testApp(
  'Tastecue',
  async ({ page, click, btn, el }) => {
    await click('Browse galleries');
    await btn('Open sample High noon').waitFor();
    await page.reload();
    await btn('Open sample High noon').waitFor();
    assert.equal(await el('.gh-start').count(), 0);
    assert.equal(await el('.gh-card').count(), 3);
  },
  { firstVisit: true },
);
console.log('✓ New library starts on the two choices. Returning projects skip them.');
