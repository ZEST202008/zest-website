/**
 * 構造化データ（JSON-LD）を出す。
 *
 * 各ページで JSON.stringify を直書きすると、値に `</script>` を含む文字列が
 * 入ったときにHTMLが壊れる。ブログのようにNotion由来の文字が混ざる場所があるので、
 * エスケープはこの1か所に閉じ込める。
 */
export default function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      // `<` を落としておけば `</script>` も `<!--` も成立しない。
      // JSON-LDとしての意味は変わらない（JSONの \u エスケープは正規）。
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}
