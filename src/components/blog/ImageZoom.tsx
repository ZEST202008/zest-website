'use client';

import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

type Zoomed = { src: string; caption: string; width: number; scrolls: boolean };

/**
 * 記事の画像を、押したら大きく見せる。
 *
 * 画像は画像ファイルへのリンクとして出してある（notion-markdown.ts）ので、
 * JSが動かない環境でも画像そのものは開ける。ここではそのリンクを横取りする。
 */
export default function ImageZoom() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [image, setImage] = useState<Zoomed | null>(null);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      // 新しいタブで開く操作などは、そのまま通す
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a.blog-zoom');
      const img = link?.querySelector('img');
      if (!link || !img || !dialog.current?.showModal) return;
      e.preventDefault();
      setImage({ src: link.href, caption: img.alt, width: img.naturalWidth, scrolls: img.naturalWidth / 2 > window.innerWidth });
      dialog.current.showModal();
    }
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  // 画面の幅に合わせるだけだと、スマホでは元の大きさと変わらない。
  // 横長の画像は半分の大きさまで広げ、はみ出した分は指で動かして見る。
  const width = image?.width ? `min(${image.width}px, max(100%, ${image.width / 2}px))` : '100%';

  return (
    <dialog
      ref={dialog}
      className="blog-lightbox"
      aria-label="画像の拡大表示"
      onClose={() => setImage(null)}
      onClick={(e) => {
        if (!(e.target as Element).closest('img, figcaption')) dialog.current?.close();
      }}
    >
      <button type="button" className="blog-lightbox-close" aria-label="閉じる">
        <X size={22} aria-hidden />
      </button>
      {image && (
        <figure>
          {/* 横に動かす範囲。キーボードでも動かせるようにフォーカスを受ける */}
          <div className="blog-lightbox-scroll" tabIndex={0} role="group" aria-label="拡大した画像">
            <img src={image.src} alt={image.caption} style={{ width }} />
          </div>
          {image.scrolls && <p className="blog-lightbox-hint">横に動かすと、続きが見られます</p>}
          {image.caption && <figcaption>{image.caption}</figcaption>}
        </figure>
      )}
    </dialog>
  );
}
