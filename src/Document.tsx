import type { JSX } from '@solidjs/web';
import { HydrationScript } from '@solidjs/web';
import { pageInfo } from './site/route.ts';
import { FEED, OG_IMAGE, canonicalUrl } from './site/pages.ts';
import firebase from './data/firebase.json';
export default function Document(props: { children: JSX.Element }) {
  const info = pageInfo();
  return (
    <html lang="ja">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <title>{info.title}</title>
        <meta name="description" content={info.description} />
        <meta name="theme-color" content="#cfe7c4" />
        {/* The page's stickers stream from the database once the app runs: its connection is
            opened meanwhile (anonymous, as the EventSource's request is). */}
        <link rel="preconnect" href={firebase.databaseURL} crossorigin="" />
        {info.indexing.map(({ element, attributes }) =>
          element === 'link' ? (
            <link {...attributes} data-indexing="" />
          ) : (
            <meta {...attributes} data-indexing="" />
          ),
        )}
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="alternate" type="application/rss+xml" title={FEED.title} href={FEED.path} />
        <meta property="og:title" content={info.title} />
        <meta property="og:description" content={info.description} />
        <meta property="og:type" content="website" />
        <meta property="og:image" content={canonicalUrl(OG_IMAGE.path)} />
        <meta property="og:image:width" content={String(OG_IMAGE.width)} />
        <meta property="og:image:height" content={String(OG_IMAGE.height)} />
        <meta property="og:image:alt" content="しーぴー (cp20) のアイコンと名前、Twitter と GitHub のアカウント" />
        <meta name="twitter:card" content="summary_large_image" />
        <HydrationScript />
      </head>
      <body>{props.children}</body>
    </html>
  );
}
