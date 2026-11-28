import { describe, test } from 'vitest';
import assert from 'node:assert/strict';
import { analyticsHead } from './analytics.ts';

// Runs the inline script against a stand-in window and document.
function run(hostname: string, readyState = 'loading') {
  const calls: unknown[][] = [];
  const appended: { src?: string }[] = [];
  const listeners: Record<string, () => void> = {};
  const win: Record<string, unknown> = {
    requestIdleCallback: (f: () => void) => f(),
    addEventListener: (type: string, f: () => void) => (listeners['window:' + type] = f),
  };
  const doc = {
    title: 'しーぴー',
    readyState,
    head: { append: (s: { src?: string }) => appended.push(s) },
    createElement: () => ({}),
    addEventListener: (type: string, f: () => void) => (listeners[type] = f),
  };
  const code = analyticsHead('G-TEST', 'cp20.dev').replace(/^<script>|<\/script>$/g, '');
  new Function('window', 'document', 'location', 'addEventListener', 'requestIdleCallback', code)(
    win,
    doc,
    { hostname, href: `https://${hostname}/` },
    win.addEventListener,
    win.requestIdleCallback,
  );
  for (const args of (win.dataLayer as IArguments[] | undefined) ?? []) calls.push([...args]);
  return { calls, appended, listeners, win, doc };
}

describe('analyticsHead', () => {
  test('cp20.dev では最初のページビューを送り、gtag.js は読み込み後に足す', () => {
    const { calls, appended, listeners } = run('cp20.dev');
    assert.deepEqual(
      [calls.map((c) => c[0]), calls[1], calls[2][2], appended.length, typeof listeners['window:load']],
      [
        ['js', 'config', 'event'],
        ['config', 'G-TEST', { send_page_view: false }],
        { page_location: 'https://cp20.dev/', page_title: 'しーぴー' },
        0,
        'function',
      ],
    );
    listeners['window:load']();
    assert.equal(appended[0].src, 'https://www.googletagmanager.com/gtag/js?id=G-TEST');
  });

  test('アプリ内の移動のたびにページビューを送る', () => {
    const { listeners, win } = run('cp20.dev', 'complete');
    listeners['cp20:navigation']();
    assert.equal((win.dataLayer as IArguments[]).filter((a) => a[0] === 'event').length, 2);
  });

  test('ほかのホスト（localhost やプレビュー）では何もしない', () => {
    const { calls, appended } = run('localhost', 'complete');
    assert.deepEqual([calls, appended], [[], []]);
  });
});
