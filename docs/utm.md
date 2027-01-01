# UTMの付け方

どの施策からの訪問・診断・申込かを、GA4で分けるための決まり。
表記が1文字でも違うと別の施策として集計されるので、ここからコピーして使う。

## 広告（Meta）

広告の「ウェブサイトのURL」に、下のURLをそのまま入れる。
「URLパラメータ」の欄は空のままにする（両方に入れると二重に付く）。

| 広告 | URL |
|---|---|
| 売上版 | `https://www.zest2020.com/is/sales?utm_source=facebook&utm_medium=paid_social&utm_campaign=is-hiroshima&utm_content=sales` |
| 費用版 | `https://www.zest2020.com/is/cost?utm_source=facebook&utm_medium=paid_social&utm_campaign=is-hiroshima&utm_content=cost` |
| リターゲティング | `https://www.zest2020.com/is/sales?utm_source=facebook&utm_medium=paid_social&utm_campaign=is-hiroshima&utm_content=retargeting#compare` |

- `#compare` は必ず最後に置く。途中に入れると、後ろのUTMが読まれない
- Instagramに出た分も `facebook` にまとまる。配置ごとの内訳は広告マネージャで見る
- 画像違いなどを足すときは `utm_content` だけを変える（例: `sales-b`）

## 営業メール・問い合わせフォーム

UTM付きの長いURLは貼らず、自社ドメインの短いリンクを使う。転送するときにUTMが付く。

| リンク | 行き先 |
|---|---|
| `https://www.zest2020.com/r/is/<コード>` | `/is` |
| `https://www.zest2020.com/r/is-doc/<コード>` | `/is/download` |

コードは経路と通数。`e1`＝メール1通目、`e2`＝メール2通目、`f1`＝フォーム1通目。
GA4では `utm_source=outbound`、`utm_medium=email`（または `form`）、`utm_content=<コード>` になる。

行き先の追加は `src/app/(site)/r/[campaign]/destinations.ts`。

## GA4での見方

レポート → 集客 → トラフィック獲得 → ディメンションを「セッションの手動広告コンテンツ」にすると、
`sales`・`cost`・`retargeting`・`e1`・`f1` が並ぶ。
診断の完了は、イベント `is_diagnosis_complete` で見る。
