// How a sticker names the element it lies on.
import { describe, test } from 'vitest';
import assert from 'node:assert/strict';
import { anchorSteps, articleAnchor, joinAnchor, keyedAnchor, markedName } from './anchor-path.ts';

describe('anchor-path', () => {
  test('印の付いた名前から要素までの道筋を名前にし、読み戻せる', () => {
    const steps = [
      { index: 1, tag: 'div' },
      { index: 0, tag: 'h1' },
    ];
    const anchor = joinAnchor('intro', steps)!;
    assert.equal(anchor, 'intro--1div-0h1');
    assert.deepEqual(anchorSteps(anchor), steps);
    assert.equal(markedName(anchor), 'intro');
  });

  test('印の付いた要素そのものは名前だけ (以前からのシールと同じ形)', () => {
    assert.equal(joinAnchor('work-dice-spec-v2', []), 'work-dice-spec-v2');
    assert.deepEqual(anchorSteps('work-dice-spec-v2'), []);
    assert.equal(markedName('work-dice-spec-v2'), 'work-dice-spec-v2');
  });

  test('保存できない名前は作らない', () => {
    // 長すぎる (ANCHOR_PATTERN は96文字まで)
    assert.equal(
      joinAnchor(
        'intro',
        Array.from({ length: 20 }, () => ({ index: 12, tag: 'div' })),
      ),
      null,
    );
    // カスタム要素の名前や大きすぎる番号は手順に書けない
    assert.equal(joinAnchor('intro', [{ index: 0, tag: 'my-card' }]), null);
    assert.equal(joinAnchor('intro', [{ index: 1000, tag: 'div' }]), null);
  });

  test('最後の手順は文字の並びと、その中の一文字を指せる', () => {
    const steps = [
      { index: 0, tag: 'div' },
      { index: 1, tag: 'h1' },
      { index: 0, tag: 't' },
      { index: 2, tag: 'c' },
    ];
    const anchor = joinAnchor('intro', steps)!;
    assert.equal(anchor, 'intro--0div-1h1-0t-2c');
    assert.deepEqual(anchorSteps(anchor), steps);
    assert.deepEqual(anchorSteps('intro--0div-1h1-0t'), steps.slice(0, 3));
    // 文字の並びの中に要素はなく、一文字は文字の並びの中にしかない
    assert.equal(
      joinAnchor('intro', [
        { index: 0, tag: 't' },
        { index: 0, tag: 'span' },
      ]),
      null,
    );
    assert.equal(
      joinAnchor('intro', [
        { index: 0, tag: 'h1' },
        { index: 0, tag: 'c' },
      ]),
      null,
    );
    assert.equal(anchorSteps('intro--0t-0span'), null);
    assert.equal(anchorSteps('intro--0t-1c-2c'), null);
    assert.equal(anchorSteps('intro--0t-0t'), null);
  });

  test('壊れた道筋は読めない', () => {
    assert.equal(anchorSteps('intro--div'), null);
    assert.equal(anchorSteps('intro--1div-'), null);
  });

  test('データから描く項目の名前は、並びの位置でなくその項目そのものから決まる', () => {
    // 名前に使える id はそのまま、URL や日本語の題名は同じ値なら同じ短い名前になる
    assert.equal(keyedAnchor('award', 'isucon2026'), 'award-isucon2026');
    const track = keyedAnchor('track', 'https://youtu.be/rDLgXHt4yE8');
    assert.equal(track, keyedAnchor('track', 'https://youtu.be/rDLgXHt4yE8'));
    assert.notEqual(track, keyedAnchor('track', 'https://youtu.be/TDghyOhfy68'));
    for (const name of [track, keyedAnchor('book', '放課後帰宅びより'), keyedAnchor('repo', 'a--b')])
      assert.equal(joinAnchor(name, []), name);
    // 記事の名前は以前の形のまま (保存済みのシールが指している)
    assert.equal(
      articleAnchor('https://zenn.dev/cp20/articles/x'),
      keyedAnchor('article', 'https://zenn.dev/cp20/articles/x'),
    );
  });
});
