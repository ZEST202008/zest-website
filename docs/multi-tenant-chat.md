# AIチャットアシスタントのマルチテナント化

導入企業が増えても、コードの変更とデプロイをしないで提供できるようにするための仕組み。
1社増やす作業は「テナントを1件作る → 会社情報を入れる → 1行のタグを渡す」の3つだけ。

---

## 1社増やす手順

```bash
# 1) テナントを作る（返信リンクの署名鍵は自動生成される）
node scripts/tenant.mjs create \
  --slug acme \
  --company "株式会社ACME" \
  --display "ACMEサポート" \
  --origin https://www.acme.co.jp \
  --color "#0055aa" \
  --header-color "#102a43" \
  --support-email "info@acme.co.jp"

# 2) 会社・サービス情報を入れる
#    先に先方のサイトを読ませると下地ができる（ここが一番時間を食う作業）
node scripts/tenant.mjs add-source --slug acme --type site --url https://www.acme.co.jp
node scripts/tenant.mjs sync --slug acme
#    そのうえで、要点を手で整えたものを profile に入れる
node scripts/tenant.mjs set-profile --slug acme --file ./acme-profile.md

# 3) 通知先を決める（Slack / Teams / メール / Webhook から必要なだけ）
node scripts/tenant.mjs add-channel --slug acme --type teams \
  --webhook "https://prod-00.japaneast.logic.azure.com/..." --label "営業チーム"

# 4) 設定の確認（足りない項目が表示される）
node scripts/tenant.mjs show --slug acme
```

最後に出る1行を導入企業のサイトの `</body>` 直前に貼ってもらう。

```html
<script src="https://www.zest2020.com/embed/acme/widget.js" async></script>
```

サイトがNext.jsである必要はない。iframeで読み込むので、先方のCSSやJSとぶつからない。

その他のコマンド:

| コマンド | 用途 |
|---|---|
| `list` | 全テナントの一覧（未設定項目の件数つき） |
| `show --slug x` | 1社の設定と埋め込みタグを表示 |
| `set --slug x --color ...` | 設定の変更（色・アイコン・吹き出し文言など） |
| `channels --slug x` | 通知先の一覧と直近の到達状況 |
| `sources --slug x` | 知識の取り込み元の一覧 |
| `add-source` / `remove-source` | 取り込み元の追加・削除 |
| `sync --slug x` | 取り込み元をいますぐ読み直す |
| `add-channel` / `remove-channel` | 通知先の追加・削除 |
| `disable --slug x` / `enable --slug x` | 停止・再開（解約時は disable） |

---

## 見た目をクライアントごとに変える

| 項目 | 指定 | 未設定のとき |
|---|---|---|
| アクセントカラー | `--color "#0055aa"` | ZESTのオレンジ |
| ヘッダー背景色 | `--header-color "#102a43"` | 既定の紺 |
| アイコン画像 | `--avatar <URL>` / `npx tsx scripts/avatar.mts --slug x --file ./logo.png` | **アクセントカラーの丸ボタン**（キャラクターは出ない） |
| 配色 | `--scheme light｜dark｜auto` | light。`auto` は閲覧者の端末設定に従う |
| 吹き出しの文言 | `--bubble-title` / `--bubble-subtitle` | 既定の文言 |
| 表示名・挨拶 | `--display` / `--greeting` | 会社名から自動生成 |

アイコンを設定しない導入企業には、キャラクターではなくアクセントカラーの丸ボタンが出る。
**ZESTのイラストが他社のサイトに出ることはない**（自社サイトだけが
`(site)/layout.tsx` で明示的に `avatarUrl` を渡している）。

**画像の入れ方**は3通り。

```bash
# 1) 先方のサイトやCDNにある画像をそのまま使う（一番早い）
node scripts/tenant.mjs set --slug acme --avatar https://www.acme.co.jp/logo.png

# 2) 手元のファイルを登録する
#    BLOB_READ_WRITE_TOKEN があれば Vercel Blob へ（デプロイ不要）
#    無ければ public/tenants/<slug>/ にコピー（次のデプロイで反映）
npx tsx scripts/avatar.mts --slug acme --file ./acme-logo.png
```

**配色**は先方のサイトに合わせて選ぶ。ダーク基調のサイトに白いチャットが
乗ると浮くため。`auto` にすると閲覧者の端末設定に従う。

---

## 管理コンソール（/admin）

社数が増えると「どのテナントの様子がおかしいか」をCLIで見て回るのが辛くなるので、
一覧できる画面を用意した。環境変数 `ADMIN_PASSWORD` を設定すると有効になる
（未設定なら画面ごと閉じている）。

- 一覧：稼働状態・会社情報の有無・取り込み元の失敗と更新遅れ・通知の失敗
- 詳細：設定一式、直近の通知結果、取り込み元ごとの取得日時と失敗理由、埋め込みタグ
- 操作：**知識を取り直す / 停止する / 再開する** の3つだけ

設定の書き換え（色・通知先・会社情報・取り込み元の追加）と完全削除は、
意図せず押せてしまうと影響が大きいので画面には出していない。CLIから行う。

ログインは共通パスワード1つ。パスワードそのものはCookieに置かず、
有効期限つき（12時間）の署名をHttpOnly Cookieに入れる。
ログインの試行はIPごとに5分5回まで。

---

## 停止したときの挙動

`suspend` すると、埋め込みページもローダーも即座に404になる。

反映を遅らせないため、埋め込みの入口だけはテナント設定のキャッシュを使わず
毎回KVから読んでいる。middleware と通常のリクエスト処理は別の実行環境で動き、
片方で設定を書き換えてももう片方のメモリには伝わらないため。

---

## 保存されているもの

テナント設定はKV（Upstash Redis）の `tenant:{slug}` に入る。一覧は `tenants`（Set）。

| 項目 | 役割 |
|---|---|
| `profile` | 会社・サービス情報。**これが未設定だとAIは何も答えられない** |
| `persona` / `scopeNote` / `escalationPolicy` | 口調・対応範囲・引き継ぎ条件の上書き（任意） |
| `notifications` | 通知先の配列（Slack / Teams / メール / Webhook） |
| `brandColor` / `headerColor` / `avatarUrl` / `bubbleTitle` / `bubbleSubtitle` | 見た目 |
| `allowedOrigins` | 埋め込みを許可するサイト |
| `replySecret` | 担当者返信リンクの署名鍵。**テナントごとに別の値**（自動生成） |
| `notionBlogDbId` | 知識を自動同期する場合のNotion DB（任意） |

会話などのデータは全部テナント名前空間に入る。

```
t:{slug}:session:{sessionId}    会話1本（TTL 7日）
t:{slug}:knowledge              自動同期した知識
t:{slug}:chatlog:{YYYY-MM-DD}   その日のセッションID一覧（TTL 2日）
t:{slug}:rl:chat:{ip}           レート制限のカウンタ
```

---

## 知識の渡し方

AIが答えられる内容は2つで決まる。

| | 中身 | 更新 |
|---|---|---|
| `profile` | 会社・サービスの芯。料金や方針など、間違えてはいけない部分 | ZESTが `set-profile` で差し替え。即時 |
| 取り込み元 | サイト・Googleドキュメント・Notionから自動で集めた内容 | Cronで日次。既定は7日ごとに取り直す |

`profile` は手で整えた正本、取り込み元は自動で集まる補足、という分担。
取り込み元が古くなっても `profile` は変わらないので、料金などが勝手に書き換わることはない。

### 取り込み元の種類

| 種類 | 追加のしかた | 用途 |
|---|---|---|
| `site` | `--type site --url https://... [--max-pages 15]` | 先方のサイトを読む。**導入初日にこれを回すと下地ができる** |
| `gdoc` | `--type gdoc --url https://docs.google.com/document/d/.../edit` | 先方が書いたドキュメントを読む。更新は先方が書き換えるだけ |
| `notion` | `--type notion --url <データベースID>` | ZESTのブログ用スキーマ専用 |
| `text` | `--type text --file ./note.md` | 手で足す補足 |

```bash
node scripts/tenant.mjs add-source --slug acme --type site --url https://www.acme.co.jp
node scripts/tenant.mjs sync --slug acme
node scripts/tenant.mjs sources --slug acme   # 取得日時・文字数・失敗理由が出る
```

**サイトの読み方**：robots.txt の Disallow を見て、同じホストの中だけを、
指定ページ数まで、1ページずつ（0.5秒あけて）読む。スクリプト・ナビ・フッターは
落として本文だけ残す。PDFや画像は読まない。

**Googleドキュメント**：先方に「リンクを知っている全員が閲覧可」にしてもらい、
公開エクスポート（`?format=txt`）を読む。OAuthを挟まないので、先方の作業は
共有設定1回だけ。以降は普段どおり書き換えるだけで反映される。
非公開のままだとログイン画面が返るので、その場合は理由を出して失敗にする。

**取り込みに失敗したとき**：前回の本文は残したまま `lastError` に理由を記録する。
空にしてしまうとAIが何も答えられなくなるため。`sources` コマンドで確認できる。

---

## 通知先（Slack以外にも出せる）

「どの出来事を、どのツールへ送るか」をテナント設定の配列で持つ。
送信側は `src/lib/notify/` にまとまっていて、呼び出し側（チャットAPI・日次バッチ）は
チャンネルの種類を知らない。**新しいツールを足すときは変換を1つ書くだけ**で、
呼び出し側もテナント設定の形も変えなくてよい。

| 種類 | 追加のしかた | 備考 |
|---|---|---|
| Slack | `--type slack --webhook <URL> [--group-id S123]` | Incoming Webhook |
| Teams | `--type teams --webhook <URL> [--format adaptive\|messagecard]` | 既定は `adaptive`（Power Automateのワークフロー用）。旧来のOffice 365コネクタは `messagecard` |
| メール | `--type email --to "a@x.co.jp,b@x.co.jp"` | Resendで送信。宛先ごとに個別送信（他の担当者のアドレスが見えないように） |
| 任意のWebhook | `--type webhook --url <URL> [--secret <鍵>]` | kintone・HubSpot・社内システム等。鍵を設定すると `X-Zest-Signature`（HMAC-SHA256）が付く |

流す出来事は `--events` で指定する（既定は `escalation` のみ）。

```bash
# 引き継ぎはTeamsへ、日次ログはメールへ
node scripts/tenant.mjs add-channel --slug acme --type teams --webhook "https://..."
node scripts/tenant.mjs add-channel --slug acme --type email --to "sales@acme.co.jp" --events digest
```

| 出来事 | 内容 |
|---|---|
| `escalation` | 担当者への引き継ぎ（即時） |
| `digest` | 前日分の会話ログ（1日1回） |

1つのチャンネルが失敗しても他には送る。通知の失敗で会話そのものを止めないため、
送信結果は例外ではなく配列で返している（`notifyEscalation` の戻り値）。

**届いたかどうかの確認**：Webhookは先方の都合で失効することがあり、そうなると
通知は黙って止まる。最後の送信結果を記録しているので、`show` または `channels` で
確認できる（失敗したままの宛先には警告が出る）。

**旧形式との互換**：`notifications` が無いテナントは、旧 `slack` 設定から
自動で組み立てる（webhookUrl→escalation、logWebhookUrl→digest）。
`add-channel` を初めて実行したときに新形式へ移し替えるので、通知が消えることはない。

---

## 担当者の返信リンクについて

以前は `STAFF_REPLY_TOKEN` という共有の固定トークンをURLに載せていた。これはURLの
sessionId を書き換えれば別の会話にも返信できる状態で、導入企業が複数になると
「A社の担当者がB社のチャットに返信できる」ことになる。

いまは **テナントの鍵で「テナント＋セッションID＋失効時刻」に署名したトークン**を使う。
形式は `<失効時刻のUNIX秒>.<署名>`。そのセッション専用なので sessionId を
書き換えても通らず、期限だけ書き換えても署名が合わない。

期限は既定で7日（会話の保持期間と同じ）。マジックリンクの一般的な作法は
5〜15分だが、この用途は会話1本に閉じたリンクを担当者が数日かけて何度も
開き直すため、短すぎると使えない。会話そのものが消えるタイミングに合わせている。

期限切れのリンクを開くと、会話は見せずに「有効期限が切れています」とだけ出る
（APIは401ではなく410を返す）。

移行期の例外として、自社（既定テナント）に限り旧トークンも受け付けている
（Slackに投稿済みの返信リンクを生かすため）。セッションのTTLは7日なので、
**切り替えから7日経ったら `src/lib/tenant/staff-auth.ts` の例外を削除してよい**。

---

## 自社（ZEST）の扱い

自社も `zest` という1テナントとして動く。ただし移行を安全にするため、
KVにテナントレコードが無い場合は環境変数から組み立てた既定値で動く
（`src/lib/tenant/store.ts` の `builtinDefaultTenant`）。
つまりこの変更を入れただけでは、自社サイトの挙動は何も変わらない。

- 会社・サービス情報は `src/lib/agent/zest-profile.ts`（変更前の文面をそのまま移しただけ）
- 自社のテナントレコードを作って `profile` を入れると、そちらが優先される
- 旧キー（`session:xxx` / `ai:knowledge` / `chatlog:xxx`）は既定テナントのみ読み込みのフォールバックがある

---

## ローカルでの確認

本番KVには導入先の会話が入っているので、検証には使わない。付属のダミーKVを使う。

```bash
node scripts/fake-kv.mjs    # 別ターミナルで起動したまま
```

```bash
KV_REST_API_URL=http://localhost:7788 KV_REST_API_TOKEN=dummy NEXT_PUBLIC_SITE_URL=http://localhost:3100 npm run dev -- --port 3100
```

プロンプトの組み立てと通知の振り分けは、単体で確認できる。

```bash
npx tsx scripts/check-prompt.mts
```

```bash
node scripts/sink.mjs    # 通知の受け取り先。別ターミナルで起動したまま
```

```bash
npx tsx scripts/check-notify.mts
```

---

## 埋め込み元の制限

2段構えにしている。

1. **ページ側**：ローダーが伝えてくる設置元（`?o=`）を `allowedOrigins` と照合する。
   ただしこれは自己申告なので書き換えられる
2. **HTTPヘッダ**：`middleware.ts` が `Content-Security-Policy: frame-ancestors` を返す。
   こちらはブラウザが強制するので、許可していないサイトのiframeでは表示されない

許可するのは「自社ドメイン＋テナントの `allowedOrigins`」だけ。
`allowedOrigins` が未設定のテナントは自社ドメインでしか開けない。

---

## 環境変数

テナントごとの設定はKVに移したため、環境変数は全社共通のものだけになる。

| 変数 | 用途 |
|---|---|
| `ANTHROPIC_API_KEY` | Claude API（全社共通） |
| `KV_REST_API_URL` / `KV_REST_API_TOKEN` | Upstash Redis |
| `NEXT_PUBLIC_SITE_URL` | このアプリ自身のURL（埋め込みタグ・返信リンクの基点） |
| `RESEND_API_KEY` / `EMAIL_FROM_ADDRESS` | 訪問者への通知メール。差出人の表示名はテナント設定から |
| `CRON_SECRET` | 知識同期・日次ダイジェストの認証 |
| `DEFAULT_TENANT_SLUG` | 既定テナント（未設定なら `zest`） |
| `SLACK_WEBHOOK_URL` ほか | 自社のテナントレコードを作るまでの後方互換 |

---

## まだやっていないこと

- **送信ドメイン**：通知メールはZESTのドメインから送り、表示名だけ変えている。
  導入企業のドメインから送るには先方のDNS認証が必要。
- **Googleドキュメント取り込みの実地確認**：URLの解析と失敗時の扱いは確認済みだが、
  実際に共有されたドキュメントからの取得はまだ試していない（手元に対象が無いため）。
  1社目で使う前に、共有設定済みのドキュメントで1度確かめること。
