import { NextRequest, NextResponse } from 'next/server';
import { getActiveTenant } from '@/lib/tenant/store';

/**
 * 導入企業のサイトに貼る1行のローダースクリプト。
 *
 *   <script src="https://www.zest2020.com/embed/<slug>/widget.js" async></script>
 *
 * これが iframe（/embed/<slug>）を右下に差し込む。
 * iframe にしている理由は、導入企業のCSSやJSと干渉しないため。
 * サイトがNext.jsである必要はなく、どんなサイトでも1行で入る。
 *
 * iframe は四角い領域なので、閉じているときは小さく、開いたら大きくする。
 * そのサイズ変更は iframe 内のウィジェットから postMessage で伝わってくる。
 */

const APP_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.zest2020.com';

function buildLoader(slug: string): string {
  return `(function () {
  var SLUG = ${JSON.stringify(slug)};
  var BASE = ${JSON.stringify(APP_URL)};
  var ID = 'zest-chat-frame-' + SLUG;
  if (document.getElementById(ID)) return; // 二重読み込み防止

  var SIZES = {
    open:   { w: 420, h: 650 },
    bubble: { w: 430, h: 220 },
    closed: { w: 190, h: 185 }
  };

  function apply(frame, size) {
    frame.style.width = size.w + 'px';
    frame.style.height = size.h + 'px';
  }

  function mount() {
    var frame = document.createElement('iframe');
    frame.id = ID;
    frame.title = 'チャットで問い合わせ';
    frame.setAttribute('allow', 'clipboard-write');
    frame.src = BASE + '/embed/' + encodeURIComponent(SLUG) +
      '?o=' + encodeURIComponent(window.location.origin);
    frame.style.cssText = [
      'position:fixed',
      'bottom:0',
      'right:0',
      'border:0',
      'z-index:2147483000',
      'background:transparent',
      'color-scheme:normal',
      'transition:width .2s ease, height .2s ease'
    ].join(';');
    apply(frame, SIZES.closed);
    document.body.appendChild(frame);

    window.addEventListener('message', function (event) {
      if (event.origin !== BASE) return;
      var data = event.data;
      if (!data || data.source !== 'zest-chat' || data.type !== 'state') return;
      apply(frame, data.open ? SIZES.open : data.bubble ? SIZES.bubble : SIZES.closed);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})();
`;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ tenant: string }> }
) {
  const { tenant: slug } = await params;
  const tenant = await getActiveTenant(slug, { fresh: true });

  if (!tenant) {
    // スクリプトとして読まれるため、404でもJSを返して何もしない
    return new NextResponse(
      `console.warn('[zest-chat] tenant not found or inactive: ${slug.replace(/[^a-z0-9-]/g, '')}');`,
      { status: 404, headers: { 'Content-Type': 'application/javascript; charset=utf-8' } }
    );
  }

  return new NextResponse(buildLoader(tenant.slug), {
    headers: {
      'Content-Type': 'application/javascript; charset=utf-8',
      // 設定変更をそれなりに早く反映させたいので短め
      'Cache-Control': 'public, max-age=300, s-maxage=300',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
