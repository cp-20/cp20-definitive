# cp20.dev — definitive edition

「しーぴーのスタンプ帳」（クローバー色の机に置いたルーズリーフ）をモチーフにした、Cloudflare Workers向けのポートフォリオ。SolidJS 2.0 のコンポーネントから全ページを静的HTMLに生成し、訪問者がページにシールを貼れるFirebase Realtime Databaseを組み合わせています。

## 開発

Node.js 24以上。

```sh
npm ci
npm run build
npm run dev:worker
```

`http://localhost:8787` はCloudflare Static Assetsの本番相当プレビュー。`npm run dev` で `http://localhost:4321` の編集用サーバーを起動できます。シールは開発中も専用Firebase DBへ接続し、閲覧者間で共有されます。テスト用に貼ったシールははがしてください。

```sh
npm run sync   # 記事・GitHub・サムネイルを取得
npm test       # 振る舞いのテスト（収集・OG解析・画像・シールの楽観的更新と保存・配置計算など）とビルド結果の検査
npm run cache:images # 画像キャッシュだけ更新（通常はsyncが実行）
npm run check  # 型検査（TypeScript 7 のネイティブ版 tsc）
npm run rules  # database.rules.json をページ一覧から再生成（--check で差分の検査のみ）
npm run build
```

初期データを同梱しているため、収集なしでもビルドできます。

## 一時的な公開先：ロリポップ！デプロイナウ

2026-11-27 から、`cp20.dev` はロリポップ！デプロイナウのプロジェクト `cp20`（`01M8E1135X6JQV83PQ395NTSN7`、フレームワーク `static`、`https://cp20.lolipop-now.app`）で配信しています（あとで Cloudflare に戻す予定）。`npm run deploy:lolipop` が `npm run verify` のあと `dist/client` を Git の外の一時ディレクトリにコピーして `lolipop deploy` します（`scripts/deploy/lolipop.ts`。`lolipop` CLI のログインが必要。push だけでは反映されない）。デプロイナウは HTML をブラウザに1日キャッシュさせるので、前のデプロイの HTML が古いスクリプトを読みに来ても困らないよう、これまでにデプロイした `/assets` のファイルを `node_modules/.cache/cp20/deployed-assets` に貯めて毎回一緒に上げます。

- DNS（Cloudflare）：`cp20.dev` は CNAME（DNS only、Cloudflare が apex で平らにする）で `35e3189cdd027b77.lolipop-now-dns.com` へ。ほかに `_cf-challenge`（所有確認）と ACM の検証用 CNAME。状態は `lolipop domain show cp20.dev --project 01M8E1135X6JQV83PQ395NTSN7`。
- 配信の違い：圧縮（Brotli）はデプロイナウが行います。`public/_headers`（CSP などのヘッダー）と Worker（`curl cp20.dev` の2026版、`/featured-*` のリダイレクト）は効きません。ページは `/about` → `/about/` へ 308 で移ります（ページ内の遷移には影響なし）。
- Cloudflare に戻すとき：`wrangler.jsonc` のコメントにある `routes` を戻して push（Workers Builds がカスタムドメインを付け直す）。その前に `cp20.dev` の CNAME を消し、`lolipop domain delete cp20.dev --project 01M8E1135X6JQV83PQ395NTSN7` で外します。

## 本番公開の初期設定

**公開はCloudflare Workers Builds（CloudflareのGit連携）で行います。`main` へのpushごとにCloudflare上でビルドしてデプロイします。GitHub Actionsは記事などの定期収集とスナップショットのコミット、PR・`main` の検証（`CI`）、Firebaseルールのデプロイ（専用DBのみ。下記「ルールの更新」）を担当します。Cloudflareの認証情報は持ちません。**

2026-10-06に `cp-20/cp20-definitive` の `main` とWorkerの接続を設定済みです。公開URLは [cp20.dev](https://cp20.dev/) だけで、workers.dev とプレビューURLは無効です（`wrangler.jsonc` の `workers_dev`・`preview_urls`）。ルートディレクトリは `/`、ビルド・デプロイコマンドは下記のとおりです。非本番ブランチの自動ビルドは無効です。

1. このフォルダをGitHubリポジトリの `main` に配置。
2. Actionsにスナップショットを書き戻す権限を許可。ブランチ保護を使う場合も更新経路を確保。
3. Cloudflareダッシュボードの **Workers & Pages → Create → Import a repository** で `cp-20/cp20-definitive` を接続し、次のように設定。
   - Worker名：`cp20-definitive`（`wrangler.jsonc` の `name` と一致させる。違うとビルドが失敗します）
   - Production branch：`main`
   - Build command：`npm run verify`（`npm run check`・`npm run build`・`npm test` を順に実行。テストはビルド結果も検査するためビルドの後。ViteのビルドはTypeScriptの型を検査しないため、`npm run build` だけだと型やテストが壊れた変更も公開されます。2026-10-06の接続時は `npm run build` で設定したため、ダッシュボードの Settings → Build で変更してください）
   - Deploy command：`npx wrangler deploy`
   - Node.js：`.node-version` の 24（Workers Buildsの既定も24）
   - 任意：Non-production branch builds を有効にすると、ブランチごとのプレビューURLで確認できます。
4. `cp20.dev` はCustom Domainとして `wrangler.jsonc` の `routes` に書いてあり、デプロイのたびにこのWorkerへ付きます（2026-11-26に2026版のWorker `2026-portfolio` から付け替え済み）。canonical / sitemap / robots / RSSは `https://cp20.dev` を指します。

### 2026版との互換

2026版は `2026.cp20.dev` で動き続けています。2026版がcp20.devで答えていたもののうち、次のものはWorker（`worker/index.ts`）が引き継ぎます。Workerが動くのは `run_worker_first` に書いたパスだけで、ほかは静的ファイルを直接返します。

- `curl cp20.dev` などコマンドラインからの `/`・`/articles`・`/works`・`/works/<id>`・`/featured-tracks`・`/featured-series`、およびどの道具からでも `?raw=true`・`?no-image=true`：サービスバインディング `LEGACY` で2026版のWorkerにそのまま渡す（ターミナル表示とJSON）。
- ブラウザで開いた `/featured-tracks`・`/featured-series`：`/about#music`・`/about#manga` へ301。

### traPブログ

traPの記事は公開の著者ページ `https://trap.jp/author/cp20/` から、各ページの `<link rel="next">` をたどって最後のページまで読み、タイトル・URL・公開日だけを取得します（1ページ12件、2026-11時点で3ページ・34件）。途中のページの取得失敗、記事のない・想定外の次ページ、取得中の新規投稿で同じ記事が2ページに出た場合は、一部だけの一覧を保存せずに失敗とし、次回の定期実行で取り直します。キーは不要です。公開時刻は著者RSS（最新15件）から補い、RSSにない古い記事は著者ページに出る日付（日本時間）を使います。カードの形式が変わった場合も失敗として前回のスナップショットを維持し、正常な全件取得後は一覧から消えた記事を除去します（作品の関連記事に指定した記事は保持）。

以前は Ghost Admin API を使っていましたが、管理APIは traP SSO の内側にあり（Ghostに届く前にHTTP 307でログインへ転送）、定期収集では一度も成功していなかったため廃止しました。

ローカルで収集する場合は `npm run sync`。GitHub APIの上限を増やしたいときだけ `.env.example` を `.env.sync` にコピーして `GITHUB_TOKEN` を設定します。

### 自動更新

6時間ごとにGitHub Actionsで取得し、公開はCloudflareのGit連携が行います。普段は元のサービスへ記事を投稿するだけです。

| 対象                             | 取得元 / 動作                                                                                                          |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Zenn・Qiita                      | 公開APIを全ページ取得                                                                                                  |
| note・sizu.me・blog.cp20.dev     | RSS。配信範囲から外れた過去記事を保持                                                                                  |
| traP                             | 公開の著者ページを全ページ取得（公開時刻は著者RSSで補完）                                                              |
| 公開コード                       | GitHub API。fork・archived以外の最近更新したリポジトリ                                                                 |
| 漫画のサムネイル                 | 公式掲載ページの `og:image`。失敗時は前回URLを保持                                                                     |
| 作品・記事のOG画像と作品アイコン | 元の公開ページから取得し、画像本体をダウンロード。実画像の寸法を記録。正常取得は週1回、新規・失敗分は6時間ごとに再取得 |
| YouTubeのサムネイル              | おすすめ曲の動画IDに対応したYouTube画像                                                                                |

ネットワークの部分障害では前回データを保持し、全記事ソース失敗時は処理を失敗させます。公開データに差分がある場合は型検査とビルドで確認してから `main` にコミットし、そのpushでCloudflareが再デプロイします。チェック日時だけの更新は `[skip ci]` を付けてコミットし、長期無活動でのActionsスケジュール停止を避けます。収集・テスト・ビルドは読み取り専用のジョブで行い（`npm ci --ignore-scripts`、認証情報を `.git/config` に残さない）、検証済みの生成物だけを書き込み権限のある別ジョブがコミットします。actions はコミットSHAで固定しています。traPの記事が前回の半分未満に減った取得は失敗扱いにして前回データを保持します。意図した削除なら手動実行で `allow_trap_shrink` を有効にしてください。RSSの不正な記事は1件だけ除外し、XMLで使えない制御文字はタイトルから除去します。OG解析は `<head>` 内を先頭1MBまでしか読みません。スケジュールの遅延・外部サービス障害まで保証するものではありません。

自動取得できない経歴や説明を推測して更新することはしません。学年は各経歴の発生時点の値を保存しています。曲・漫画の「好き」は本人が選んで `tracks.json` / `series.json` に書いたもので、定期処理はサムネイルだけを更新し、選定は変えません。視聴履歴を推測しません。

## フォルダ構成

- `src/site`：ページ一覧・ルーティング・ページ内遷移・タブ（`Shell.tsx`）。
- `src/content`：記事・作品・画像の整形（クライアントに渡す形）。
- `src/components` / `src/pages`：共有コンポーネントと各ページ。
- `src/stamps`：シール機能一式（UI・Firebaseクライアント・純粋なロジック・型・テスト）。
- `src/data`：JSONのデータと内容の定義（経歴・漫画の表紙）。
- `scripts/build`：ビルド後の静的HTML・RSS・sitemap・フォント・ライセンス表示。
- `scripts/sync`：定期収集（記事・trap.jp・リンクのプレビュー・画像キャッシュ・収集の健全性）。
- `scripts/firebase`：DBルールの生成とエミュレーターでの検証。
- `scripts/qa`：手元のブラウザ検証。

scripts はNodeの型除去でTypeScriptをそのまま実行します（tsx等は不要）。

## 内容の構成

- トップ：名乗りと事実の2行、Twitter と GitHub、実績3つの付箋（`editorial.ts` の `highlightIds`。各行が `/about#<id>` でその経歴のダイアログを開く。続いている経歴（`ongoing`）は始めた月を添える）→ 代表作3つ（作品一覧と同じカード）と「最近つくったもの」（代表作以外で、始めた日が新しい2つを1行ずつ）→ 最近の記事（その年のかいた日カードと新しい3本）と好きなもの（曲と漫画を1つずつ、`/about#music`・`#manga` へ。漫画は表紙を切らずに全体を貼り、スマホでは曲の切手が表紙の横の幅いっぱいに並んで、ほぼ同じ高さの1組になる）。iPhone 13 の最初の画面に、名乗りから実績までと「代表作」の見出しが入る。スマホではシールのボタンが下のタブの列の右端にあり、本文には重ならない。
- 代表作：ダイススペック v2、自作Cコンパイラ、みんなのものさし（`editorial.ts` の `featuredIds`）。カードの絵は作品の OG 画像（画面は作品のページで見せる）。カード全体は作品のページへのリンクで、題名の後ろのシェブロン（ホバーで 3px 進む）がその印。代表作のカードの下のボタンは外（作品そのもの）へ出るもので、行き先をそのアイコンと一緒に書く（サイトならホスト名「dicespec.app ↗」、リポジトリなら GitHub のアイコンと `cp-20/c-compiler`。長いホスト名は省略記号で切る）。ボタンにホバーしている間、カードの蛍光ペンとシェブロンは動かない。作品のアイコンは白い角丸の台紙（1px の鉛筆線）に載せ、透明・白地・色地のアイコンを同じ形に揃える。端まで描かれたアイコンは `works.json` の `iconInset` で余白を広げる（東工大講義リスト）。
- 残りは作品一覧から閲覧。作品一覧は代表作3つ、始めた年ごと（新しい順、年の見出しは消印）、主催したイベント、歴代の cp20.dev（毎年変えたフレームワークを添える）、GitHub の最近の動き（説明のあるリポジトリ6件まで）の順。
- 作品のページは名前・要約・事実（成果・役割・期間・公開の状態。成果には Lucide の Sparkles を朱で添える）・行き先で名前を変えるボタン（サイトを開く／GitHub で見る／VS Code Marketplace で見る／開催記を読む。公開を終えたものはボタンなし）・画像を最初に並べ、そのあと本人の制作メモ・関連記事・一覧で前後の作品。
- 作品：`src/data/works.json`。新作の説明はユーザー指定の公開サイトとREADMEを確認。任意の項目は値があるときだけ表示します：`summary`（作品ページの要約）、`role`（役割。1人でつくったものは「1人で企画・デザイン・実装」）、`outcome`（数字や賞のある成果。分かっている数字だけ）、`status`（`ended` 公開終了／`members-only` traP 部員向け）、`kind: "event"`（主催したイベント）、`links`（公開を終えた作品のボタンの代わりのページなど）、`screenshots`（公開サイトの画面）。`status: "members-only"` の作品は部外者にはログイン画面になるので、主ボタンは traP の記事（なければ公開リポジトリ）にし、サイトは「サイト（部員向け）」として添えます。使用技術（`techStack`）は表示しません（歴代の cp20.dev のフレームワークだけ `editorial.ts` の `editions` から添える）。
- プロフィール（/about）：名乗りとリンク → 「速くしてきたもの」（性能改善5件を「どこで・何を・前→後」の切手で。押すとその経歴のダイアログ）→ 所属（名札。PC では2列）→ 経歴 → 好きなもの（音楽・漫画。本棚の背表紙の頭の絵は、1冊ずつ表紙を見て決めた位置から切り出す：`manga-covers.ts` の `face`・`zoom`。主人公の顔が横に欠けずに入り、目が絵の真ん中より少し上、題字・吹き出し・手の切れ端が入らない所）。画面について来る要素（sticky）は置かない。スマートフォンでは切手が横にすべる帯、音楽は2列。
- 経歴：`src/data/editorial.ts`。月と学年を併記。1行（`text`）は成果を書き、数字は `**…**` で太字（ISUCON のチーム名 [object Object] は、ほかの名前と同じく本文の書体のまま括弧なしで書き、改行しないよう間の空白をノーブレークスペースにする）。種類（`kind`）はルートの点に置く Lucide のアイコンで示す：受賞は朱のトロフィー（Trophy）、インターン（仕事）は藍の鞄（BriefcaseBusiness）、学校・プログラムは墨の角帽（GraduationCap）。トップの実績の付箋も同じアイコン（`src/components/Icon.tsx` の `KindMark`）。`id` がダイアログの id で、`/about#<id>`（例 `/about#isucon2026`）で開く（トップの実績が使う）。閉じると URL の `#` は外れ、フォーカスはその項目に戻る。`work` は関連作品（ダイアログからリンク）、`speedup` は「速くしてきたもの」の切手。各項目の詳しい説明（`detail`）は参加記や主催の発表にあることだけを書き、1行と切手の数字は `detail` にあるものだけ（`npm test` が照合）。資格は非掲載。
- フッター：リンクは `src/data/profile.json` の `links`（プロフィールと同じ）と RSS。QR コードのボタンは置かない。
- QR コード：スマホのヘッダーの右端のボタンで、cp20.dev の QR コードと大きな「cp20.dev」のダイアログを開く（`https://cp20.dev/#qr` で直接開く。対面で相手のスマホに読ませる用）。QR は `public/images/qr-cp20.svg` の静的ファイルで、`node scripts/build/qr.ts` が生成（サイトは QR のライブラリを持たない）。符号にするのは `https://cp20.dev/#<数字153桁>`（アドレスはバイト、数字は数字モード。バージョン5・誤り訂正 M）。数字のビットは誤り訂正の符号語を含めて全モジュールに GF(2) で線形に効くので、マスクを固定して連立一次方程式を解き（Russ Cox の QArt と同じ方法）、まん中のモジュールそのものでクローバー（緑）と、そのまわりの白を描く（3桁ずつの組が 1000 以上になったら、その組の最上位ビットを 0 に固定して解き直す）。8つのマスクのうちクローバーがいちばん描けるものを使う。誤りに頼らない普通の符号なので、読みやすさは落ちない。機能模様（位置・タイミング・位置合わせ・形式情報）は uqr が描いたものをそのまま使い、数字のないアドレスで uqr と同じモジュールになることを `npm test` が確かめる。数字の `#` はページが無視し、開いたときにアドレスから外す（`src/site/navigation.ts`）。`npm test` が生成結果との一致、クローバーのモジュールが絵のとおりであること、264px・132px に描いた絵をデコーダ（jsQR）で同じアドレスと読めることを検査し、`scripts/qa/browser-check.ts` はダイアログに表示された QR を撮って読み、そのアドレスでトップがダイアログもスクロールもなく開くことを確かめます。ボタンをスマホのヘッダーに置くのは、見せた流れのまま同じスマホで出せるように。
- 404：1行の説明、代表作3つ、作品一覧・プロフィール・記事へのリンク。`/works/` で始まるアドレスなら全作品の名前を並べる（静的な1ページなので、ブラウザでアドレスを見て切り替える）。
- 手動追加・除外・上書き：`src/data/manual.json`。
- スナップショット：`src/data/generated.json`。
- OG画像・アイコン・寸法：`src/data/previews.json`。OGがない作品にはテキストの代替を表示し、別の画像を捏造しません。ログインが必要で読めないページ（traP 部員向けのサービス）は、`works.json` に書いた画像（`image`）とアイコン（`icon`）を使います。`icon` と `image` はサイト内のパス（`/images/icons/…`・`/images/works/…`、`public/` にコミット）でもよく、そのまま表示します（anke-to v3 は traPtitech/logo のロゴの「a」の部分、NEON OVERDRIVE はサイトの favicon）。自作Cコンパイラは OG 画像が白地に題名だけなので、カードの絵 `public/images/works/c-compiler.png`（1200×630。大きな C、名前、clang → 1cc → 2cc → 3cc の世代、`int main() { return 42; }` とその LLVM IR、C で 4,842行・テスト165件、セルフホストの印。数字はリポジトリの `src/` と `test.sh` から）を一度描いてコミットし、`works.json` の `image` で指しています。HEAD を断るサーバーのアイコンは GET で確かめます。
- 音楽・漫画：`tracks.json` / `series.json` を手で編集します（定期処理はサムネイルだけを更新）。漫画を足したら `manga-covers.ts` に第1巻の表紙と背表紙の色・絵の位置を書き、`node scripts/sync/images.ts --variants-only` でWebPを作ります。
- 画像：`public/images/`、自動取得分は `public/media/`。92個の元URLを89ファイルに集約。`src/data/image-cache.json` が元URLとローカルファイルを対応付けます。漫画・YouTubeも事前保存し、ページに出典と著者・制作者を掲載。

画像は収集時に形式と15MB上限を検査し、内容ハッシュをファイル名に使用。新規取得に失敗した場合（新しいOG画像がSVG・15MB超・一時的な取得失敗など）は、前回の画像URL・寸法・ファイルを維持します。画像を含めてActionsからコミットし、ブラウザは同一サイトのStatic Assetsを参照。`/media/*` は長期キャッシュし、画像が変わるとURLも変わります。OG画像と音楽・漫画のサムネイルには幅320/640/960pxのWebP（どれも同じ名前の `.avif` の AVIF も。品質50・effort 6で、WebPの約6割の大きさで細部はWebPより残る。配信するHTMLのページは `<picture>` の `<source type="image/avif">` で出し、AVIF を読めないブラウザは WebP を使う。アプリ内の遷移で組み立てるページは `<img>` だけでWebPを使う（Chromium がクライアントで作った `<picture>` を持つページを、はずした後もメモリに残したため。`src/components/Preview.tsx` の `Avif`）。`picture` は `display: contents` なので配置は `<img>` だけのときと同じで、シールの位置の名前（`placement.ts`）も `<picture>` を飛ばして数える。エンコードは並列で、`UV_THREADPOOL_SIZE=16 node scripts/sync/images.ts --variants-only` のようにスレッド数を増やすと速い）（元より2割以上狭いもののみ。縮小と再エンコードだけ）を、作品アイコンには幅96pxのWebPを `<元ファイル名>-<幅>w.webp` で作ります（元ファイルより小さくならないものは捨てる）。`public/images/covers` の表紙には幅240pxと原寸のWebPを、`public/images/works` の作品の絵にはスクリーンショットと同じ幅のWebPを作ります（それぞれ AVIF も。アイコンは `avatar.png` から、プロフィールの切手の `avatar-384` の AVIF と、40px のシール用の `avatar-128.webp` を作る）。いずれも `srcset`/`sizes`（アイコンは小さいWebPを直接）で配信します（`node scripts/sync/images.ts --variants-only` で取得なしに再生成。表紙や作品の絵を追加したら実行）。クライアントには `virtual:cp20-media`（`vite.config.ts`）としてローカルパスと寸法だけを渡します。SVGやHTMLを外部画像として保存しません。

**表示の速さ**：ビルド後に `scripts/build/prerender.ts` が、各ページに次のものを入れます。アプリのスタイルシート（約20kB gzip）は `<link>` ではなく `<style>` としてHTMLに入れ、最初の描画がスタイルシートの取得を待たないようにします（`scripts/build/html.ts`。以降のページはアプリ内の遷移なので読み直しません）。画像には、10pxに縮めたWebPをSVGのフィルタでぼかした仮の絵を `<img>` の背景として付け、画像が届くまでの空白をなくします（`scripts/build/placeholders.ts`。透過のある画像と幅64px未満のアイコンは対象外）。ページの最初の16枚分はそのページの `<style>` に、サイト全体の分は `/assets/placeholders-<hash>.css` にまとめて、最初の描画を止めずに後から読みます（アプリ内で開いた次のページにも効く）。生成した仮の絵は画像の内容のハッシュで `node_modules/.cache/cp20/` に保存し、次のビルドで使い回します。アプリ内のリンクにポインタが60ms止まる・押される・キーボードでフォーカスされると、そのページの最初に見える画像（最大6枚。ページごとの一覧はビルド時に `/assets/warm-<hash>.json` に書き、`<meta name="cp20-warm">` で名指し）を `srcset`/`sizes` ごと先に読み込み、ページが画像のそろった状態で開くようにします（`src/site/warm.ts`。データ節約モードでは読まない）。最初のページの入場の動きは、文字を透明から出すのをやめて位置だけを動かし、本文が最初の描画から見えるようにしています。シールのDBへの接続は `<link rel="preconnect">` で先に開き、シールの読み込み用のコードもページの表示と同時に読み始めます。Solid のネイティブコンパイラはSSRで日本語を `&#12375;` のような文字参照で書くため、prerender が文字に戻します（UTF-8で3バイト、参照は8バイト）。

`manual.json` の `articles` はURLで自動取得と合成、`overrides` はタイトル等を上書き、`exclude` は対象URLを非掲載、`projects` は作品を追加します。作品には `works.json` と同じフィールドを指定してください。

**作品のスクリーンショット**：`works.json` の `screenshots` に書いた画面（PC は1280×720、スマートフォンは iPhone 13 の2倍）を `npm run screenshots` が Playwright で撮り、`public/images/screenshots/<id>-<pc|mobile>.png` と WebP の縮小版（320〜960px と原寸）を書きます。どの画面を撮るかは `scripts/sync/screenshots.ts` にあります（フォームに入力して計算させるだけで、送信はしません）。定期処理では撮りません。画面は作品のページの上段に出します（カードは OG 画像）。PC の画面は作品の中身（ダイススペックの計算結果とグラフ、みんなのものさしのお題）の部分を 16:9 に切り抜いています。公開サイトのない自作Cコンパイラは、制作記事（trap.jp/post/2313）の見出し画像からエディタの部分を切り抜きます。それ以外の公開サイトのない作品は OG 画像のままです。

**共有したときの画像と説明**：`og:image` は `scripts/build/og.ts` がビルドのたびに描きます（アイコン、名前、Twitter と GitHub のアカウント、`cp20.dev` だけに絞り、所属や実績は各ページの説明に任せます。サイトと同じルーズリーフ（方眼・綴じ穴・余白線と、右端のアイコンだけのインデックスタブ。ホームのタブが引き出されて紙とつながる）に、目打ちのある丸い切手のアイコンを上辺を黄色のマスキングテープ1枚で留め、名前に蛍光ペン、アカウントはトップと同じボタンの形、シール帳のシール（クローバーときらきら）を2枚貼ります。文字はページと同じ Yusei Magicを HarfBuzz で輪郭にするので、ビルドする機械のフォントに左右されません）。説明（`description`）はページごとで、`src/site/route.ts` にあります。作品のページは作品の説明です。

**日本語の改行**：作品の説明・要約・成果・役割（`works.json`）と記事の題名は、ビルド時に BudouX（`word-break: auto-phrase` と同じ分かち書き）で文節の切れ目にゼロ幅スペースを入れ（`scripts/build/phrases.ts`、`vite.config.ts` から）、`word-break: keep-all` で折り返します。iPhone の Safari は auto-phrase を解釈しないため。ページに直接書いた文は `<wbr />` で区切ります。meta の説明などページの外に出す文は `plain()` で印を取ります。

**作品の追加方法**

1. `src/data/works.json`（または `manual.json` の `projects`）に作品を追加します。フィールドは既存の作品と同じです。`comments` の中のリンクは `[ラベル](https://…)` や `[ラベル](/works/<id>)` の形で書くとリンクになります（URLをそのまま書くと `npm test` が失敗します）。`id` はURL（`/works/<id>`）とシールの保存先（`pages/works--<id>`）になるため、英小文字・数字を1つずつのハイフンでつないだ形（例 `my-app-2`）にしてください。大文字・`.`・`--`・重複は `npm run build` と `npm run rules` がエラーで止めます。
2. `npm run rules` で `database.rules.json` を再生成し、作品の追加と一緒にコミットします。忘れると `npm test` とPRの `Firebase rules` ワークフローが失敗します（新しいページではシールを保存できないため）。
3. `main` にマージすると、サイトはCloudflareが、ルールは `Firebase rules` ワークフローが自動でデプロイします。

ページの一覧（固定ページの順番・タイトル・インデックスタブの順・URLの正規化・シールのページキー）は `src/site/pages.ts` にまとめてあり、ルーティング・ページ内遷移・タブ・プリレンダー・sitemap・DBルールはここから作られます。

## ページに貼れるシール

画面の右下にシール帳（絵のシール6種類と、mixi2 のリアクションに倣った文字のシール6種類を、mixi2 のリアクションの一覧のように絵と文字を交互に混ぜて6個ずつ2段に並べる）があります。閉じると右下の小さな「シール」タブになります（スマートフォンでは最初は閉じた状態）。シールを見るのは誰でもできますが、貼るには Google アカウントでのログインが必要です。

- 貼り方：シールをドラッグして好きな場所に落とす、またはクリック・タップで持ち上げてから貼りたい場所をクリック・タップ。シールにフォーカスしてEnter→矢印キー（Shiftを押しながらで大きく移動）→Enterでも貼れます。手に持ったシールはばねのように指・カーソルを追い、動く向きに傾き、離した位置からそのまま紙に貼り付きます。
- 自分のシール：クリック・タップで持ち上げ、もう一度クリック・タップした場所へ貼り直せます（ドラッグでも移動可）。持ち上げたままシール帳（閉じているときは右下のタブ）を押すか、シール帳へドラッグするとはがれます。マウスではホバーで出る×、キーボードでは×にフォーカスしてもはがせます。キーボードではシールにフォーカスしてEnter→矢印キー→Enterで動かせます（同じシールの位置だけを書き換えます）。Escapeで元の位置に戻ります。
- アイコン：貼ったシールにホバー（タッチではタップ）すると、貼った人のアイコンがシールの隅にのぞきます。アイコンは Cloud Storage の `avatars/<uid>` に置いた画像で、初めてログインしたとき（その人の画像がまだないとき）に Google アカウントのプロフィール画像を自動で入れます。ログイン中はシール帳の自分のアイコンから「画像を選ぶ」で自分の画像に替え、「Google のアイコンに戻す」で戻せます。画像はどれもブラウザで中央の正方形を切り抜き、いちばん大きく表示する40pxの2倍の80pxに縮めて WebP（エンコードできないブラウザでは JPEG）にし、48KB 以下にしてからアップロードします（`Cache-Control: public, max-age=300`、どこから来た画像かをメタデータ `source` に `google` / `upload` で記録）。誰でも読めますが、書き込み・削除は本人だけ（`storage.rules`）。Google の画像がないアカウントは、UIDから決まるドット模様（`src/stamps/avatar.ts` の `patternIcon`）で、自分の画像からは「模様に戻す」で戻ります。DBのシールのレコードにはシールと更新時刻だけを保存します。未ログイン時はシール帳に「ログインすると貼れます。貼ったシールはみんなに見えます。」の1行だけを表示します。不適切な画像を消すには `gcloud storage rm gs://cp20-platform.firebasestorage.app/avatars/<uid>`（消すと、その人が次にログインしたときに Google の画像が入り直します）。
- 位置：シールは貼った場所のいちばん内側の要素（見出し・画像・文の段落・カードなど）に対する割合で保存し（DBの `anchor` は `data-stamp-anchor` の名前と、そこからその要素までの道筋。例 `intro--0div-1h1`、`src/stamps/anchor-path.ts`）、スマホとPCで段組みが変わっても同じ要素の上に描きます。文字の上に貼ったシールはその下の一文字に対する割合で保存し（道筋の最後が `-0t-2c`：要素の中の0番目の文字の並びの2文字目）、折り返しが変わってもその文字と一緒に動きます。カードに重なった透明なボタンやリンクの下の文字にも貼れます。文字を持つ要素の文字のない所では、中身が占める範囲に対する割合です。要素のすき間（段と段のあいだなど）では、それを囲む要素に対する割合になります。データから描く項目 (記事・作品・受賞・インターン・経歴・音楽・漫画・リポジトリ・リンク・作品一覧の年・かいた日カードの日など) は、それぞれが並びの位置でなく項目そのものから決まる `data-stamp-anchor` を持ち (`award-isucon2026` のような id、URL や題名からは `track-1x2y3z` のようなハッシュ。`src/stamps/anchor-path.ts` の `keyedAnchor`)、項目が増えたり並びが変わったりしても、シールは同じ項目の上に残ります。データから描く並びを足すときは、その項目にも `keyedAnchor` で名前を付けます (同じページに同じ名前が2つあると `npm test` が検査)。道筋は必ずいちばん近い `data-stamp-anchor` の要素から始まり、ほかの `data-stamp-anchor` の要素を通る道筋 (並びの位置で数えた以前の形) はたどりません。新しく項目に名前を付けたときは、すでに貼られたシールの道筋を `node scripts/firebase/migrate-anchors.ts` (ビルドしたサイトを8787で配信し、Firebase CLI でログインした状態で。`--write` を付けると書き換え、付けなければ書き換えが要るとき失敗) でその項目から始まる形に直してから、そのサイトをデプロイします。項目の中身が変わって道筋の先の要素がなくなったシールは、その項目 (いちばん近い `data-stamp-anchor` の要素) に対する割合で描きます。`data-stamp-anchor` の名前には区切りの `--` を使えません（`npm test` が検査）。
- 他の人のシールはポインタを受け取らないので、上に重なっていてもその下のリンクやボタンへのクリック（Ctrl・中クリック、右クリックのメニュー、セレクトを含む）はそのまま届きます。誰が貼ったかはホバー（タッチではタップ）で表示。右のインデックスタブにかかる位置のシールはページ内側に寄せて描きます。
- 貼ったシールは紙に押さえられたあと一度だけ動きます（ハートと「すき」は脈打ち、目はまばたきし、きらきら・「おめでと」・「てんさい」は光を出して跳ね、いいね・「なるほど」・「わかる」はうなずき、ほかは跳ねる。整理した文字のシールも、動かしたときは元のとおり「エモ」「かわいい」は脈打ち、「まなび」はうなずく）。自分が貼った・動かしたときだけで、ほかの人のシールや読み込み時は動きません。動きを減らす設定では動きません。
- 文字のシール（`public/stamps/suki.svg` など）は mixi2 の日本語のリアクションに倣ったもので、ポップな丸文字の Cherry Bomb One（SIL OFL）の字形を、同じ色の細い線で角を丸めてアウトライン化して描いています（実行時にフォントは読み込みません）。Cherry Bomb One は仮名と欧文だけで漢字を持たないため、語は仮名で書き（mixi2 の「天才」は「てんさい」、「学び」は「まなび」）、ほかの書体を混ぜて描くことはしません。語は mixi2 のリアクションにある日本語の言葉から、紹介記事（ITmedia NEWS 2025-01-15、Appllio「mixi2の使い方」のリアクション一覧の画面）で確かめたポジティブなもの（「てんさい」は mixi2 の「天才」）だけを選び、シール帳には「すき」「なるほど」「ありがと」「てんさい」「わかる」「おめでと」の6語を並べます（以前の「エモ」「まなび」「えらい」「かわいい」「おつかれ」は整理）。絵のシールは Twemoji のクローバー・いいね・きらきら・見てる・ハートと本人のアイコン。mixi2 と同じく台紙や墨の線はなく、1語1色（すきはピンク、なるほどはコーラル、ありがとはティール、てんさいは青、わかるは若葉、おめでとは赤、整理したエモはラベンダー、まなびは空色、えらいは山吹、かわいいは藤色がかったピンク、おつかれは水色。上が少し明るいグラデーション）の文字を白い台紙で型抜きし、4文字の語は2文字ずつ2行、2文字の語は少し縦長に、3文字の語は縦長に詰めて1行で組みます（どれも縦横の比を保ったまま、40px の四角に収まる大きさで中央に置く）。シール帳では同じような色が上下左右に隣り合わないように並べます。mixi2 の画像・字形・商標は使っていません（言葉と配色の雰囲気だけ）。
- 種類の番号（DBの `kind`）は `src/stamps/sticker-kinds.ts` の並び順で、保存済みのシールが指すため詰めたり並べ替えたりしません。シール帳から外した種類（いまは「エモ」「まなび」「えらい」「かわいい」「おつかれ」）は `retired` として番号と絵を残し、すでに貼られたものは表示され、動かす・はがすこともできます（いいね・きらきら・見てる・ハートの絵のシールも一度外し、同じ番号のまま戻しました）。シール帳に並べる種類と順番は `SHEET_KINDS`。種類を足したら `npm run rules` で DB のルールを再生成します。
- 取り消し（最後に貼ったものをはがす）・非表示（初期状態は表示）・シール帳の開閉ができます。削除は保存待ちでも即時反映します。

- Firebaseプロジェクト：**general**（ID `cp20-platform`）。
- 専用Realtime Database：`cp20-platform-portfolio-stamps`（`asia-southeast1`）。
- URL：`https://cp20-platform-portfolio-stamps.asia-southeast1.firebasedatabase.app`。
- 専用Webアプリ：`cp20.dev definitive`。設定は `src/data/firebase.json`。ブラウザ用の公開設定であり、管理キーではありません。
- 既存の他のDBは変更していません。

**公開前に必要な設定（Firebase Console）**

1. Authentication → Sign-in method で **Google** を有効化。
2. Authentication → Settings → 承認済みドメインに `cp20.dev`（開発時は `localhost`）を追加。
3. Actionsの `Firebase rules` ワークフロー（`main` へのマージで自動、または Run workflow）で `database.rules.json` と `storage.rules` をデプロイ（Google ログインのみ書き込み可）。ファイルがページ一覧や `main` と食い違っている、またはエミュレーターでの検証に失敗したときはデプロイせずに止まります（手動の `npm run firebase:rules` も同じ。下記「ルールの更新」）。

Firebase Auth（Googleのポップアップログイン）でログインしたUIDの領域だけ書き込み・削除を許可します。ルールで `auth.token.firebase.sign_in_provider == 'google.com'` を必須にしているため、匿名認証などでは書き込めません。1ページ・1人あたり5つ、6つ目から古いものを置き換え（貼り直しは同じ枠の位置だけを書き換えるので、ほかのシールは消えません）。表示は更新が新しい100人分（最大500個）に制限し、絞り込みなしの公開読込は拒否します。座標・種類・角度・タイムスタンプ・項目をDBルールで検証し（アイコンの情報など、ほかの項目は拒否）、1秒未満の連続更新を拒否。間隔は削除しても残る `throttle/$uid` で数え、レコードの書込はその更新と同時（`updatedAt` も毎回サーバー時刻）でなければ拒否するため、子パスへの部分書込や削除→再作成でも回避できません。古いUIDのレコードは自動削除しません。

Web標準のEventSourceでFirebase RESTストリームへ直接接続。非表示タブでは購読を休止し、再表示時に最新データへ接続します。Auth SDKはシール帳に触れたとき（以前ログインした人はページ表示後）に遅延読込し、ログインのポップアップがクリック内で開けるようにしています。保存はレコードと `throttle/$uid`（最終書込時刻）を同時に更新するRESTのマルチパスPATCHで、`throttle` の前回値を照合（compare-and-swap）して同時編集を検出します。受信したストリームの描画は最大で毎秒4回にまとめ、シールの位置は基準要素ごとに1回だけ測ります。貼る・動かす・はがすはネットワーク応答を待たず即時反映し（楽観的更新、`src/stamps/optimistic.ts`）、保存は1件ずつ、前の保存の完了から1.1秒あけて送ります（DBの1秒間隔制限に合わせた直列のPromiseチェーン）。保存に失敗した操作はその場で取り消して「保存できませんでした」と表示し、再試行はしません。別タブと同時に書いた場合も、compare-and-swapで拒否された側が取り消されます。購読を休止しても保存は独立して完了し、各リクエストに15秒の通信タイムアウトを設けています。ネットワークの切断はブラウザ自身が再接続し、ブラウザが諦めたとき（HTTPエラーなど）だけ「シールに接続できません」と伝えて5秒後に開き直します。ページ遷移・記事の年の切り替え・作品切替はブラウザ内、定期収集はGitHub Actions、HTML/CSS/JSはStatic Assetsで完結し、サイト独自のWorker APIはありません。

ルールの更新：`database.rules.json` は手で編集せず、`npm run rules` で生成してコミットします（元は `scripts/firebase/rules.ts`・`src/site/pages.ts`・`src/stamps/limits.ts`。生成結果とのずれは `npm test` で検出）。`main` で `database.rules.json` が変わると、Actionsの `Firebase rules` がエミュレーターで検証してから専用DBへデプロイします（PRでは検証のみ）。リポジトリのSecretsに `FIREBASE_SERVICE_ACCOUNT`（サービスアカウント `firebase-rules-deploy` のJSONキー。プロジェクトに「Firebase Realtime Database 管理者」「Firebase ルール管理者」「Cloud Storage for Firebase 閲覧者」「Service Usage 閲覧者」、Storage のバケット `cp20-platform.firebasestorage.app` に「Storage バケット閲覧者」のロール。バケットを見る権限がないと、Firebase CLI は Storage が未設定だと誤って報告します）を登録しておきます。手元からは、Firebase CLIでログインして `npm run firebase:rules`。サイト（Cloudflare）とルールは別々にデプロイされるため、書込形式が変わる変更ではマージ直後の数分間、シールの保存が失敗することがあります。`.firebaserc` は専用DBだけを指します。レコードの管理・削除はFirebase Consoleの専用DBから行えます。

## UI / Web標準

SolidJS 2の `createSignal`、ドラフト形式の `createStore`、派生値の `createMemo`、Context、`For` / `Show`、2引数の `createEffect`、`onSettled` を使用。全UIをTSXで記述し、公式 `@solidjs/vite-plugin` のSSR出力をビルド時にHTML化します。配信対象は `dist/client` のみです。

Lucide公式のSVGノードをSolidで描画。CSS Grid、transitions / keyframes、`:has()`、`color-mix()`、`@layer`、`scrollbar-gutter`、History API、View Transition API、SVG、Intl、CSS mask、prefers-reduced-motionを使用しています。

記事は結果領域、スタンプは状態メッセージの領域を確保し、スクロールバー分の幅も保持します。書体は役割で3つ：見出し・名前・ラベル・ボタン・数字は手書きの Yusei Magic、文は Zen Maru Gothic、コード・リポジトリ名・行き先のアドレスは IBM Plex Mono SemiBold（下記の cp20 Mono）。記事画像の枠は16:9で統一し、元画像は切り抜かず収めます。画像は切手の白い余白と目打ちで囲み、元の色と比率を保持します。

内部リンクはドキュメントを再読込せずSolidのページを更新します。ヘッダーとナビは維持し、戻る・進むでスクロール位置と記事の年を復元。対応ブラウザでは本文だけ短いView Transitionを適用します。検索機能はありません。本棚は矢印キー・Home/End対応。記事の出席カードはスタンプ全体で1つのTab位置で、←→で前後の記事、↑↓で近い月のスタンプへ移動します。JS無効でもすべての記事・作品を読めます。狭い画面ではナビを画面下に移動（プロフィールのタブは「プロフ」と表示し、リンクの名前は「プロフィール」のまま）。スタンプは矢印キー・Enter・Escでも操作できます。

デザインのテーマは「しーぴーのスタンプ帳」。クローバー色の机に置いたルーズリーフ（方眼・綴じ穴・余白線）として全ページを描き、Webらしいカードの並びを避けています。紙の世界観に合わせてダークモードは用意していません。ホーム・作品・記事・プロフィールはそれぞれ緑・ピンク・青・黄の紙で、ページの右端にあるインデックスタブと対応します。今いるページのタブは紙と継ぎ目なくつながり、ほかのタブは紙の後ろからのぞきます（紙の縁の線がそのタブの上を通る）。ホバーしたタブはアイコンと名前ごと右へ 4px 引き出され、タブの根元（疑似要素）は紙の縁に残って、動いた分を同じ速さで埋めるので、紙との間に隙間は開きません（動くのは transform だけで、レイアウトは変わらない）。タブは紙の端に付いたまま紙と一緒にスクロールし（画面について来ない）、高さが 720px 以下の画面ではアイコンを外して短くし、右下のシールのボタンと重ならないようにします。タブを移動すると、ページが綴じ穴を軸にめくれて次の紙が現れます（前のタブへ戻るときは紙がめくれて戻ってきます。作品の詳細へ進む・戻るも同じ）。画像はすべて目打ちのある切手として貼り、作品一覧の年の見出しは消印です。アイコンは丸い切手、作品一覧の消印は1色のインクにかすれを付けて紙に押したように描く、トップの実績と好きなものは付箋、所属は名札、経歴はスタンプラリーの点です。経歴の種類と成果の印は自作の絵ではなく Lucide のアイコン（トロフィー・鞄・角帽・Sparkles）を、それぞれのインクの色の線で描きます。文字は役割で3つの書体に分けます。見出し・名前・ラベル・ボタン・大きな数字は、ノートにペンで書いたような Yusei Magic（手書き。仮名が初めから詰まった字幅で、欧文と数字も同じ線で描かれているので「ダイススペック v2」が1行の手書きとしてそろう）。文・説明・日付は Zen Maru Gothic 700 の1つの太さだけ（500 は紙の上で細く見えたため。文の中で強調する数字（`<strong>`）は太字ではなく Yusei Magic で書き込む）。文字の色は `--ink`（輪郭線の墨 `#2d2a33` を少し薄めた `#433d47`。紙で 10.2:1、いちばん濃いページ色の緑でも 4.7:1）で、黒すぎないように。輪郭線と硬い影（`--edge`・`--drop`）は元の墨のまま。等幅（IBM Plex Mono SemiBold 600。400 は Zen Maru Gothic 700 の隣で細く見えたため）はリポジトリ名・GitHub のパス・行き先のアドレスだけ。字間はどこも 0（Zen Maru Gothic には palt がなく、仮名は全角なので、字間を足すと仮名だけ間延びして欧文と数字との差が開く。縦書きのタブだけ 0.12em）。大きさは 12・13・15・17・20・28・36・48・72px の段だけ（`app.css` の `--fs-*`。本棚の背表紙の題名も、入る大きさをこの段に切り下げる）。ビルド時に `scripts/build/fonts.ts` が `fonts/zen-maru-gothic/`・`fonts/yusei-magic/`・`fonts/cp20-mono/`（どれも SIL OFL）をサブセット化します。Zen Maru Gothic 700 は全ページのHTMLとクライアントJSに含まれる文字、Yusei Magic は手書きの規則（`font-family: var(--hand)`）が当たる要素と見出しの文字だけ、cp20 Mono は等幅の規則（`font-family: var(--mono)`）が当たる要素の文字だけ（どれも疑似要素の `content` とスクリプトだけが出す文字と、印字可能な ASCII を含む）。cp20 Mono は IBM Plex Mono SemiBold（`@ibm/plex-mono` 2.5.0 の `fonts/complete/woff2/IBMPlexMono-SemiBold.woff2`）の名前（name ID 1, 3, 4, 6, 16）だけを変えたもの。IBM Plex は「Plex」を Reserved Font Name にしており、サブセットは OFL の Modified Version なのでその名前を使えないため（字形・著作権・ライセンスの表示はそのまま。変えるのは一度だけで、fontTools で name レコードを書き換えて WOFF2 に保存）。Zen Maru Gothic と Yusei Magic はトップの文字・プロフィールのほかの文字・残りの3つのWOFF2に分け（cp20 Mono は約11kBの1ファイル）、`unicode-range` を付けて宣言するので、ページは自分が表示する文字のファイルだけを読み込みます（トップは2ファイル約97kB）。トップとプロフィールは自分のファイルを `preload` し、最初の描画からこのフォントで表示します（遅い回線で文字の差し替えとそれによるずれが起きない）。ページの読み込み後に残りのファイルも読み込み、次のページの文字は待たずに出ます（`src/App.tsx`）。開発サーバーでは `@fontsource/zen-maru-gothic` を使用。動きは基本的にtransitionで連続させ、途中で操作しても滑らかに向きを変えます。ホバーはタイトルに蛍光ペン（ページの色）が引かれ、切手（画像）の影が少し深くなるだけで、動かしたり色を変えたりはしません（キーボードのフォーカスも同じ見た目）。漫画は背表紙を並べた本棚で、背表紙を選ぶとその1冊が引き出されて表紙が見えます（幅の変化だけで切り替わります）。最近更新したリポジトリは、名前・説明・言語・更新日の列がそろった台帳形式です。記事は1年に1枚のラジオ体操の出席カードで、記事を出した日のマスに掲載先のタイル（`public/images/brands/tiles/`。各メディアのロゴを同じ形・同じ大きさの角丸の四角に載せ、作品のアイコンと同じ鉛筆の線で縁取る。地の色は、それぞれの本物の favicon に合わせ、しぴろぐだけは自分の favicon と同じ黒の地に白い C、ほか（note の n、Qiita の緑の丸、Zenn の青、traP、sizu.me、M3 Tech Blog。どれも自分の favicon は白地か透明）は白の地に色のロゴで、どのページの紙の上でも見える。四角の中のロゴは、並べたときの重さがそろうよう大きさを掲載先ごとに変え（塗りの重い note の n は favicon と同じく小さく、細い線だけの sizu.me・M3 は大きく）、カードの1日に複数並ぶときの約 9px から、ホバーで拡大した 29px までで確かめた。カードの上のタイルは幅と高さを整数の px にそろえ、transform ではなくレイアウトで日のマスの中央に置くので、端がデバイスピクセルにそろい、日によって1px 横に広く描かれることがない。対応表は `src/components/source-tiles.ts`）が貼られ、記事の行・トップの最近の記事・作品の関連記事にも同じアイコンを1つだけ添えます。日付の数字は 1 日と 5 の倍数の日だけ（読める大きさで）。選んだ年の記事がカードの横に並びます。ほかの年のカードはインデックスタブをのぞかせて後ろに重なり、トップには最新の年のカードと最近の3本の題名だけを置きます。スタンプにホバー・フォーカスすると題名の紙片が出て、記事の行と対応するスタンプは互いに印が付きます。紙片へ斜めにマウスを動かす間は、途中のほかの日を通っても紙片が残り（safe triangle：いまの位置と紙片の近い辺の両端を結ぶ三角形の中を進む間、最長300ms）、横や逆へ動かすか止めると、その下のスタンプの紙片に替わります。記事の題名は、全角カッコの隣の空白を表示では詰め、題名の頭の開きカッコは半角ぶん左へぶら下げて、行頭をそろえます（`src/components/Title.tsx`。データとRSSは書かれたまま）。スマートフォンでは日のマスが指より小さいため、タップした位置にいちばん近いスタンプが選ばれて紙片が出て、もう一度タップすると開きます（`src/components/attendance.ts`）。カードは1年分だけを描き、罫線は背景なので、要素になるのはラベルと押した日だけです。年を切り替えると、記事の行はその場で入れ替わり（消える行と現れる行が短く重なって薄れる。`src/components/reflow.ts`）、下方の切手は対応ブラウザでスクロールに合わせて表示されます。入場の動きは訪問の最初のページだけで、以降のページはめくりだけで現れます。`prefers-reduced-motion` では動き（めくり・入場・ばね・スクロール出現）を止め、シート帳とタブの開閉だけを短いフェードで残します。

## 検証と素材

`npm test`（`vitest run`）は外から観測できる振る舞いだけを検査します。純粋なロジックは使う機能のフォルダ（`src/stamps` など）に置き、テストはその隣（`foo.ts` の隣に `foo.test.ts`）に置きます。DOM・Firebase・データファイルに触れるファイル（コンポーネントや `createXxx`）と触れないファイル（`layout.ts`・`record.ts`・`optimistic.ts`・`works.ts` など）を分け、後者を Node で直接テストします。`createXxx` はシグナルを作るため、それを持つコンポーネントの中で同期的に呼びます。fetch・時計・EventSource・ファイルの置き場所（`scripts/sync` の収集は `dirs` で一時ディレクトリを受け取る）は引数で渡す小さなテストダブルに差し替えるので、テストは速く決定的で、グローバルを書き換えません（そのためテストファイルはワーカーを共有します。`isolate: false`）。コミットされたデータ（収集したスナップショット、works.json、経歴、表紙など）の約束は `src/data/snapshot.test.ts` に、ビルド結果（`dist/client`）の約束は `scripts/build/dist.test.ts` にまとめ、どちらも1つの約束を1テストにして違反をすべて並べます。ソースコードの文字列を照合するテストや、ライブラリ自体を確かめるテストは置かず、見た目や操作は下記のブラウザ検証で確かめます。テスト名は仕様として読める日本語の文で、アサーションは `node:assert/strict` です。CSSの約束事（px指定のfont-sizeを使わない、印刷用スタイル、シールの層の解放）はレビューで見ます。`dist.test.ts` は `dist/client` がなければスキップするため、`npm run verify` の中で走らせてください。シールの保存失敗の取り消し（`store.ts` の配線）はブラウザ検証でだけ確かめており、`npm run verify` には含まれません。

`node scripts/qa/browser-check.ts` は8787（`CHECK_ORIGIN` で変更可）のサイトを検証し、`.qa/` に結果と画面を保存します。初回は `npx playwright install chromium`。Googleログインはヘッドレスブラウザでは行えないため、シールの操作は `scripts/qa/firebase-mock.ts`（ログイン済みユーザーを注入し、DBをメモリ上で同じ所有者ルールで再現）に対して検証し、実際のDBには書き込みません。`STORAGE_RULES_EMULATOR=127.0.0.1:9199 node scripts/firebase/storage-check.ts`（`firebase emulators:exec --only storage` の中で実行）は `storage.rules` を、サイトと同じ multipart のアップロードを含めて検証します。`STAMPS_RULES_EMULATOR=127.0.0.1:9000 node scripts/firebase/rules-check.ts` はローカルのRealtime Databaseエミュレーターにルールを読み込み、署名なしのGoogleトークンで書込の検証（連続更新・子パス書込・削除→再作成・同時編集の拒否を含む）を行います。`STAMPS_LIVE_TEST=1 node scripts/firebase/rules-check.ts` は実際のDBで公開読込の制限と、未ログイン・匿名アカウントの書き込み拒否を検証します。`STAMPS_GOOGLE_ID_TOKEN`（Googleログインしたブラウザで取得したIDトークン）を渡すと、項目の検証と自分の領域への書き込み・削除も確認します。

`RESEARCH.md` にリファレンスを記載。アイコンのキャラクターは空どうふさん、UIアイコンはLucide（ISC）、サービスのロゴは Simple Icons（CC0）と各サービス・所属先のファビコン（`public/images/brands/`。記事の掲載先のタイル `tiles/` は、その図柄を角丸の四角に載せたもの。地の色は本物の favicon に合わせ、しぴろぐだけ黒、ほかは白）、フォントはYusei Magic / Zen Maru Gothic / IBM Plex Mono（SIL OFL。IBM Plex Mono は上記のとおり cp20 Mono と名前を変えて使用）。スタンプの絵柄はTwemoji（© Twitter, Inc and other contributors、CC BY 4.0、`public/stamps/LICENSE-GRAPHICS.txt` に対象ファイルと出典）および本人のアイコン。文字のシールの字形は Cherry Bomb One（© The Cherry Bomb Project Authors、SIL OFL 1.1。同じファイルに著作権表示とライセンス全文）。ビルド時に `scripts/build/licenses.ts` が、クライアントJSとHTMLに入る npm パッケージ（Firebase・Solid・Lucide など）とフォント・シール素材のライセンス全文を `/third-party-licenses.txt` に書き出し、フッターから開くクレジットのダイアログからリンクします（LICENSE を同梱しないパッケージには `licenses/` の本文と各ソースの著作権表示を使用）。Zen Maru Gothic・Yusei Magic・cp20 Mono のサブセットはフォント内の著作権・ライセンス表示（name ID 0〜6, 8, 9, 11〜14）を残します。作品アイコンとOG画像は元の画像を保存して配信し、図柄や配色は変更しません。第三者画像の権利は各権利者に帰属し、クレジット表記によって新たな利用許諾を付与するものではありません。
