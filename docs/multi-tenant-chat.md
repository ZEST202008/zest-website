# AIチャットアシスタントのマルチテナント化

導入企業が増えても、コードの変更とデプロイをしないで提供できるようにするための仕組み。
1社増やす作業は「テナントを1件作る → 会社情報を入れる → 1行のタグを渡す」の3つだけ。

---

## 1社増やす手順

**画面からできます。** CLIは残してありますが、本番KVの認証情報を手元に落とす必要が
あるので、日常の運用は `/admin` から行ってください。

1. `/admin` → **導入先を追加する**（会社名・識別子・サイトURL）
2. 作成後の詳細画面で、上から順に埋める
   - **設定**：表示名・挨拶・色・アイコン・連絡先、AIの振る舞い、許可サイト
   - **会社情報**：AIが答える土台。先に取り込み元でサイトを読ませると下地ができる
   - **通知先**：Slack / Teams / メール / Webhook を必要なだけ
   - **知識の取り込み元**：サイトやGoogleドキュメント。追加すると即座に1度読む
   - **担当者**：先方のうち `/client` に入る人
3. 画面上部の埋め込みタグを先方に渡す

```html
<script src="https://www.zest2020.com/embed/acme/widget.js" async></script>
```

サイトがNext.jsである必要はない。iframeで読み込むので、先方のCSSやJSとぶつからない。

### CLIから行う場合

手元に `.env.local`（`vercel env pull`）が要ります。

```bash
node scripts/tenant.mjs create --slug acme --company "株式会社ACME" \
  --display "ACMEサポート" --origin https://www.acme.co.jp
node scripts/tenant.mjs add-member --slug acme --email tanaka@acme.co.jp --name 田中
node scripts/tenant.mjs show --slug acme
```

| コマンド | 用途 |
|---|---|
| `list` / `show --slug x` | 一覧・詳細 |
| `set --slug x --color ...` | 設定の変更 |
| `channels` / `add-channel` / `remove-channel` | 通知先 |
| `sources` / `add-source` / `remove-source` / `sync` | 取り込み元 |
| `members` / `add-member` / `remove-member` / `disable-member` | 担当者 |
| `history --slug x` | 事実の編集履歴 |
| `disable` / `enable` | 停止・再開 |
| `purge` | 完全削除（**画面には無い**。slugの再入力が必要） |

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

- 一覧：稼働状態・会社情報の有無・取り込み元の失敗と更新遅れ・通知の失敗、**導入先の追加**
- 詳細：**設定一式の編集**、会社情報と訂正、通知先、取り込み元、担当者、編集履歴、停止・再開

完全削除（purge）だけは画面に出していない。取り違えたときに戻せないため、
CLIで slug の再入力を求める形のままにしている。

自社（既定テナント）はレコードを持たず環境変数で動いているが、一覧には必ず出す。
そうしないと導入先を1社作った瞬間に、索引に載っていない自社が一覧から消える。

ログインは共通パスワード1つ。パスワードそのものはCookieに置かず、
有効期限つき（12時間）の署名をHttpOnly Cookieに入れる。
ログインの試行はIPごとに5分5回まで。

---

## クライアント画面（/client）

先方の担当者が入る画面。`/admin` はZEST社内用（共通パスワード・全社見える）で、
こちらは**会社ごとに分かれた、先方のための画面**。別物。

### 置いているもの

順番にそのまま意味がある。先方がまず見たいのは会話であって、知識の編集ではない。

1. **会話の一覧** — 直近の問い合わせ。担当者対応がついたものに印
2. **会話1件** — やり取り全文と、**その場で訂正を足す欄**
3. **AIが見ている情報** — 会社情報・訂正・補足の編集、取り込み元の状態
4. **いまAIに渡している内容** — 組み上がった事実をそのまま表示（動作のプロンプトは出さない）
5. **編集の記録** — 誰がいつ何を変えたか。1クリックで戻せる
6. **設定** — 表示名・見た目・通知先・取り込み元・ログインできる人

会話から訂正を足せることがこの画面の中心。Googleドキュメントでは
「どの回答が間違っていたか」という文脈とセットで直すことができない。

### ログイン（パスワードを使わない）

| | |
|---|---|
| 入り方 | `/client` でメールアドレスを入れる → リンクがメールで届く |
| リンク | 15分・1回限り（使い捨ての印をKVに置き、使った瞬間に消す） |
| セッション | 12時間。Cookieは HttpOnly、テナントは焼き込まない |
| 権限の確認 | 画面を開くたびに担当者一覧を引き直す（**外した瞬間に入れなくなる**） |
| 無効化 | `remove-member` か `disable-member` |

パスワードを持たせていない理由は3つ。保存するものが無いので漏れない。
誰が編集したかがアドレスで必ず分かる（履歴の価値はここにある）。
退職時の権限剥奪が一覧から消すだけで済む。

登録の有無で応答を変えない（未登録のアドレスでも「送りました」と返す）。
どの会社が導入しているかを外から調べられないようにするため。

```bash
node scripts/tenant.mjs add-member --slug acme --email tanaka@acme.co.jp --name 田中 --role editor
node scripts/tenant.mjs add-member --slug acme --email bucho@acme.co.jp --role viewer   # 閲覧のみ
node scripts/tenant.mjs members --slug acme
node scripts/tenant.mjs disable-member --slug acme --email tanaka@acme.co.jp
node scripts/tenant.mjs remove-member --slug acme --email tanaka@acme.co.jp
```

### 誰が何を変えられるか

**判断は `src/lib/tenant/fields.ts` の1か所にある。** 画面が2つあるので、
それぞれに権限を書くと必ず食い違う。画面もAPIもこの表から組み立てている。

| 項目 | ZEST | 先方 | 理由 |
|---|:--:|:--:|---|
| 会社名 | ✓ | | 契約の名義 |
| 表示名・挨拶 | ✓ | ✓ | |
| 色・ヘッダー色・アイコン・吹き出し・配色 | ✓ | ✓ | 先方のブランド |
| サイトURL・問い合わせ先・差出人名・メール表記 | ✓ | ✓ | 先方の持ち物 |
| 口調・対応しないこと・引き継ぐ条件 | ✓ | | **AIの振る舞い＝ZESTの責任** |
| 許可サイト | ✓ | | セキュリティ |
| 運用プラン・編集可否・保持日数・プラン名 | ✓ | | 契約条件 |
| 通知先 | ✓ | ✓ | 自社のどこへ届けるかは先方が決める |
| 取り込み元 | ✓ | ✓※ | AIの答えが変わるので事実と同じ扱い |
| 担当者 | ✓ | ✓† | 自社の誰に見せるかは先方が決める |
| 会社情報・訂正 | ✓ | ✓※ | 事実＝先方の責任 |
| 停止・再開・完全削除 | ✓ | | |

※ `clientCanEdit: false` のテナントでは不可　† 管理者（admin）の権限を持つ人のみ

権限の無い項目が送られてきたら、黙って無視せずエラーを返す。
画面の不具合や改ざんを、気づかないまま通さないため。

**担当者の権限は3段階。**

| | できること |
|---|---|
| `admin` | 編集に加えて、担当者の追加・削除 |
| `editor` | 会社情報・訂正・見た目・通知先・取り込み元の変更 |
| `viewer` | 会話ログと現状の閲覧のみ |

先方の管理者が最後の1人になったとき、自分を外すことはできない
（先方の画面だけで詰むのを避けるため。ZEST側からは外せる）。

```bash
node scripts/tenant.mjs set --slug acme --service-plan self --client-edit on
```

`servicePlan` は請求と役割の区分で、権限ではない。

| | 事実の更新 | ZESTの役割 |
|---|---|---|
| `managed`（既定） | ZESTが代行もできる | 会話を定期的に見て改善提案 |
| `self` | 先方が自分で | 動作の設計と障害対応のみ |

### 変更履歴とロールバック

編集を禁じるのではなく、戻せるようにしている。禁じると情報の更新が全部ZESTの
作業になり、社数ぶん人手が必要になる（AppSheetで1社ずつ作っていたのと同じ構造）。

- 記録するのは**人の編集だけ**。自動取り込みは毎回差分が出るので混ぜない
  （取り込みの状況は `sources` の `syncedAt` / `lastError` で見る）
- 最大30件。変更前の本文が4万文字を超えるものは「戻せない」印をつける
  （戻せると表示して実際は戻せない、を避けるため）
- 戻す操作も1件の変更として記録する

```bash
node scripts/tenant.mjs history --slug acme
```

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
t:{slug}:sessions:index         新しい順のセッションID（クライアント画面の一覧用・最大500件）
t:{slug}:knowledge:history      事実の変更履歴（最大30件・ロールバック用）
t:{slug}:members                クライアント画面に入れる担当者
t:{slug}:rl:chat:{ip}           レート制限のカウンタ
member:{email}                  そのアドレスが入れるテナントの逆引き（t:{slug}:* の外）
client:login:{nonce}            ログインリンクの使い捨ての印（TTL 15分）
```

`member:{email}` だけ `t:{slug}:` の外にあるので、`purge` では SCAN とは別に片付けている。

---

## 知識の渡し方

### 誰が何に責任を持つか

分けているのは権限ではなく、**責任の種類**。

| | 中身 | 持ち主 | 理由 |
|---|---|---|---|
| **動作** | 口調・スコープ外の断り方・担当者へ繋ぐ条件（`persona` / `scopeNote` / `escalationPolicy`） | **ZEST** | AIの振る舞いの設計。先方が判断できる領域ではない |
| **事実** | 料金・商品・営業時間・FAQ（`profile` / 取り込み元） | **クライアント** | 先方しか知らない。正しいか確かめられるのも先方だけ |

事実の正確性をZESTが保証するのは、構造的に守れない約束になる（先方の料金表が
正しいかをZESTは検証できない）。先方が自分で直せる形にしたうえで、
**変更をZESTに通知し、いつでも戻せる**ようにして担保している。

クライアント画面（`/client`）からは事実だけが編集できる。動作はCLIからのみ。

### 中身の構成

| | 中身 | 更新 |
|---|---|---|
| `profile` | 会社・サービスの芯。料金や方針 | 先方が画面から、またはZESTが `set-profile` で。即時 |
| 訂正・補足（`text-correction`） | 会話を見て気づいたずれの追記 | 先方が画面から。会話ログからも足せる |
| 取り込み元 | サイト・Googleドキュメント・Notionから自動で集めた内容 | Cronで日次。既定は7日ごとに取り直す |

訂正・補足を `profile` と分けているのは、追記なら既にある記述を壊さないため。
取り込み元が古くなっても `profile` は変わらないので、料金などが勝手に書き換わることはない。

### 正本は `profile` ひとつ

`profile` と Googleドキュメントは同じ役割の入れ物になりうる。同じ事実が2か所に
書けると食い違うので、**正本は `profile` に固定**し、取り込み元は参考に落とす。
プロンプトに優先順を明記している（書かないと矛盾時の答えが揺れる）。

```
訂正・補足            ← あとからの言い直し。最も強い
会社・サービス情報     ← 正本。人が整えたもの
参考情報（取り込み元） ← 自動取得。古いことがある
```

Googleドキュメントを正本にしない理由：

| | `profile`（画面） | Googleドキュメント |
|---|---|---|
| 誰がいつ変えたか | 履歴に残る | 残らない |
| 巻き戻し | できる | できない |
| 変更の通知 | 飛ぶ | 飛ばない |
| 反映 | 即時 | 最大7日（取り直し間隔） |
| ZESTが直せるか | 直せる | 読むだけ |

履歴・通知は `lib/knowledge/edit.ts` を通った人の編集だけが対象で、取り込み
（`lib/knowledge/sync.ts`）は記録も通知もしない。ドキュメントを正本にすると、
先方が書き換えても誰も気づかないまま数日後に答えが変わる。責任分界の担保
（記録する・通知する・戻せる）がそろって効かなくなる。

先方が「料金はドキュメントで管理したい」と言う場合は、ドキュメントは参考として
繋いだうえで「正本は画面」と伝える。画面なら即時に反映され、履歴も残る。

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

**出来事（`--events`）は3種類**。

| 出来事 | いつ | 既定で送るか |
|---|---|---|
| `escalation` | 担当者への引き継ぎが起きたとき | ○（`--events` 未指定ならこれだけ） |
| `digest` | 日次のまとめ | |
| `knowledge_changed` | 事実が編集されたとき | |

`knowledge_changed` は宛先が2系統ある。そのテナント自身の宛先に加えて、
**先方が編集したときは既定テナント（ZEST）の宛先にも送る**。
先方が自分で直せるようにした代わりに、黙って変わらないことを担保する部分なので、
ZEST側に1つ受け口を作っておく。

```bash
node scripts/tenant.mjs add-channel --slug zest --type slack \
  --webhook https://hooks.slack.com/services/xxx --events knowledge_changed
```

ただし自社はKVにレコードを持たず環境変数だけで動いているため、上のコマンドを
打つ前の状態では受け口がどこにも無い。そこで**既定テナントに限り**、旧形式の
Slack設定（`SLACK_WEBHOOK_URL`）が `knowledge_changed` も受け取るようにしてある。
導入先の旧設定は巻き込まない。自社のテナントレコードを作って `notifications` を
設定した時点で、この経路は使われなくなる。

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
KV_REST_API_URL=http://localhost:7788 KV_REST_API_TOKEN=dummy \
NEXT_PUBLIC_SITE_URL=http://localhost:3100 ADMIN_PASSWORD=testadmin \
CLIENT_AUTH_SECRET=testclient npm run dev -- --port 3100
```

`RESEND_API_KEY` が無い開発環境では、ログインリンクをメールの代わりに
サーバーのログへ出す（`[client-auth] dev login link for ...`）。
本番では出さない。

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

項目ごとの権限（どちらの画面で何を触れるか）はKV不要で確認できる。

```bash
npx tsx scripts/check-fields.mts
```

クライアント画面のログイン・権限・履歴・ロールバックはダミーKVで確認できる。

```bash
KV_REST_API_URL=http://localhost:7788 KV_REST_API_TOKEN=dummy \
CLIENT_AUTH_SECRET=test-secret npx tsx scripts/check-client.mts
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
| `NEXT_PUBLIC_SITE_URL` | 会社サイトのURL（SEOのメタデータ、自社サイトからの埋め込み許可） |
| `NEXT_PUBLIC_APP_URL` | プロダクトのURL（埋め込みタグ・管理画面・返信リンクの基点）。未設定なら上と同じ |
| `RESEND_API_KEY` / `EMAIL_FROM_ADDRESS` | 訪問者への通知メール。差出人の表示名はテナント設定から |
| `CRON_SECRET` | 知識同期・日次ダイジェストの認証 |
| `CLIENT_AUTH_SECRET` | クライアント画面のログイン署名鍵。**未設定なら `/client` は閉じる** |
| `DEFAULT_TENANT_SLUG` | 既定テナント（未設定なら `zest`） |
| `SLACK_WEBHOOK_URL` ほか | 自社のテナントレコードを作るまでの後方互換 |

---

## まだやっていないこと

- **送信ドメイン**：通知メールはZESTのドメインから送り、表示名だけ変えている。
  導入企業のドメインから送るには先方のDNS認証が必要。
- **Googleドキュメント取り込みの実地確認**：URLの解析と失敗時の扱いは確認済みだが、
  実際に共有されたドキュメントからの取得はまだ試していない（手元に対象が無いため）。
  1社目で使う前に、共有設定済みのドキュメントで1度確かめること。
- **ログインメールの実地確認**：リンクの発行・使い捨て・期限は検証済みだが、
  Resend経由の実際の着信はまだ試していない（テストでは開発用のログ出力を使った）。
  1社目に渡す前に、実アドレス1件で届くことを確かめること。
- **先方の編集をZESTが承認する流れ**：いまは「先に直してもらって、あとから通知」。
  事故が起きたら承認を挟む形に変えられるよう、`clientCanEdit` で止められるようにしてある。

---

## プロダクトを別ホストへ出す

管理画面・クライアント画面・埋め込みスクリプトは、会社サイトと同じホスト
（`www.zest2020.com`）から配っている。導入先が増える前に、プロダクトだけを
別ホスト（`app.zest2020.com` など）へ移せるようにしてある。

**先に移すほど安い。** 埋め込みタグは先方のサイトのHTMLに貼られるので、
配ったあとにホストを変えると、貼った会社すべてに差し替えを頼むことになる。

### 分け方

| | 使うところ |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | 会社サイト。SEOのメタデータ、「自社サイトからの埋め込みは常に許可」の判定 |
| `NEXT_PUBLIC_APP_URL` | プロダクト。埋め込みスクリプトの配布元、管理画面・クライアント画面・担当者返信ページ、メールに入れるリンク |

`NEXT_PUBLIC_APP_URL` が未設定なら `NEXT_PUBLIC_SITE_URL` と同じになる。
**環境変数を足すまで動きは変わらない。**

### 移す手順

1. Vercelのプロジェクトにドメイン `app.zest2020.com` を追加
2. Cloudflareで `app` の CNAME を Vercel が指示する先に向ける
3. Vercelの環境変数に `NEXT_PUBLIC_APP_URL=https://app.zest2020.com` を追加して再デプロイ
4. 既存の導入先には新しい埋め込みタグを渡す（`www` 側も当面は動く）

### 気をつけること

埋め込みのiframeはプロダクト側から配信されるので、チャットAPIへのリクエストには
**プロダクトのオリジン**が付く。許可判定でここを落とすと全テナントのチャットが403に
なる。`builtinOrigins()`（`src/lib/app-url.ts`）が APP と SITE の両方を返すのは
このため。`scripts/check-app-url.mts` で確認している。

次の段階としてVercelプロジェクトを分けるときは、**URLが変わらないので先方への
依頼が要らない**。そのための準備でもある。
