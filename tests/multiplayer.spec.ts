import { expect } from '@playwright/test';
import { multiplayer } from './multiplayer.ts';

for (const slug of ['test-grid', 'test-rally']) {
  multiplayer({
    slug,
    acceptInvite: guest => guest.getByRole('button', { name: 'Join party' }).click(),
    read: page => page.evaluate(() => window.rally),
    action: (page, action) => page.keyboard.press({ rematch: 'r', forfeit: 'f', leave: 'Escape' }[action]),
    async play(p1, p2) {
      await Promise.all([p1.keyboard.down('ArrowUp'), p2.keyboard.down('ArrowDown')]);
      await Promise.all([p1, p2].map(page => expect.poll(() => page.evaluate(() => window.rally.state))
        .toMatchObject({ left: 100, right: 300 })));
      await Promise.all([p1.keyboard.up('ArrowUp'), p2.keyboard.up('ArrowDown')]);
      return 'p1';
    },
  });
}
