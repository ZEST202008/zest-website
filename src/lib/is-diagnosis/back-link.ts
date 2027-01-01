/**
 * 診断・資料・予約ページの「戻る」先を決める。
 *
 * これらのページは元々、営業メールの着地ページ `/is` の下にぶら下がる前提で作った。
 * そのため「戻る」は `/is` 固定だった。
 *
 * いまは同じ診断をサービスページ（/services/inside-sales）にも埋め込んでいる。
 * プレスリリースや検索から来た人がそこで診断を受けて予約ページへ進むと、
 * 「戻る」が営業メール用の `/is` に連れていってしまう。
 * `/is` は企業名を差し込んで出し分ける前提のページなので、公開の導線には出さない。
 *
 * そこで、どこから来たかを `from` で持ち回る。既定は従来どおり `/is`。
 *
 * 広告LP（/is/sales・/is/cost）も同じ仕組みで、見ていたLPへ返す。
 */
export function backLinkHref(params: URLSearchParams): string {
  switch (params.get('from')) {
    case 'service': return '/services/inside-sales';
    case 'sales': return '/is/sales';
    case 'cost': return '/is/cost';
  }
  const query = params.toString();
  return query ? `/is?${query}` : '/is';
}
