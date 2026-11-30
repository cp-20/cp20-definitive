import { For } from 'solid-js';
import type { JSX } from '@solidjs/web';
import Icon, { type IconName } from '../components/Icon.tsx';
import Brand from '../components/Brand.tsx';
import Credits from '../components/Credits.tsx';
import QrCode from '../components/QrCode.tsx';
import { openModal } from '../components/Modal.tsx';
import profile from '../data/profile.json';
import { TAB_PATHS, sectionName, tabIndex } from './pages.ts';
import { keyedAnchor } from '../stamps/anchor-path.ts';
// The index tabs, in TAB_PATHS order. `short` is the label a phone's row of tabs shows; the link
// keeps its full name for screen readers (the short one starts it, so a spoken "プロフ" finds it).
const tabs: Record<(typeof TAB_PATHS)[number], { label: string; short?: string; icon: IconName }> = {
  '/': { label: 'ホーム', icon: 'Grid2x2' },
  '/works': { label: '作品', icon: 'Folder' },
  '/articles': { label: '記事', icon: 'FileText' },
  '/about': { label: 'プロフィール', short: 'プロフ', icon: 'UserRound' },
};
// Every page ends with the same accounts as the profile, and the feed.
const footerLinks = [...profile.links, { name: 'RSS', url: '/feed.xml' }];
export default function Shell(props: { path: string; children: JSX.Element }) {
  return (
    <>
      <a class="skip-link" href="#main">
        本文へスキップ
      </a>
      <div class="site-body" data-stamp-anchor="page" data-section={sectionName(props.path)}>
        <aside class="rail">
          <nav aria-label="メインナビゲーション">
            <For each={TAB_PATHS}>
              {(href, i) => (
                <a
                  href={href}
                  data-tab={sectionName(href)}
                  aria-current={tabIndex(props.path) === i() ? 'page' : undefined}
                >
                  <Icon name={tabs[href].icon} size={18} />
                  <span class="tab-label">{tabs[href].label}</span>
                  {tabs[href].short && (
                    <span class="tab-short" aria-hidden="true">
                      {tabs[href].short}
                    </span>
                  )}
                </a>
              )}
            </For>
          </nav>
        </aside>
        <header class="site-header wrap" data-stamp-anchor="header">
          <a class="brand" href="/" title="ホームに戻る">
            <img src="/stamps/clover.svg" alt="" width="22" height="22" />
            cp20.dev
          </a>
          {/* On a phone, shown to someone across the table: the code that opens this site on theirs. */}
          <button
            type="button"
            class="header-qr"
            aria-label="このサイトの QR コードを表示"
            title="QR コードを表示"
            aria-haspopup="dialog"
            data-opens="qr"
            onClick={() => openModal('qr')}
          >
            <Icon name="QrCode" size={22} />
          </button>
        </header>
        <main id="main">{props.children}</main>
        <footer class="site-footer wrap" data-stamp-anchor="footer">
          <div class="footer-links">
            <For each={footerLinks}>
              {(l) => (
                <a
                  href={l.url}
                  data-stamp-anchor={keyedAnchor('footer', l.url)}
                  title={l.url === '/feed.xml' ? '記事の RSS フィード (XML)' : undefined}
                >
                  <Brand url={l.url} />
                  {l.name}
                </a>
              )}
            </For>
          </div>
          <div class="footer-bottom">
            <span>© 2026 cp20</span>
            <button
              type="button"
              class="footer-button credits-open"
              aria-haspopup="dialog"
              onClick={() => openModal('credits')}
            >
              クレジット・ライセンス
            </button>
          </div>
        </footer>
        <Credits />
        <QrCode />
      </div>
    </>
  );
}
