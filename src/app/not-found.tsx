/**
 * サイトの枠を持たないルート（/embed/... など）用の404。
 *
 * 自社サイトの404は (site)/not-found.tsx のほうが使われる。
 * 埋め込みチャットが存在しないテナントを指した場合は何も見せたくないため、
 * ここは極小の表示にしている。
 */
export default function RootNotFound() {
  return (
    <div style={{ padding: 24, fontSize: 14, color: '#64748b' }}>
      <p style={{ margin: 0 }}>ページが見つかりませんでした。</p>
    </div>
  );
}
