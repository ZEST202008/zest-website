/**
 * テナントのアイコン画像を登録する。
 *
 *   npx tsx scripts/avatar.mts --slug acme --file ./acme-logo.png
 *
 * BLOB_READ_WRITE_TOKEN があれば Vercel Blob に置く（デプロイ不要）。
 * 無ければ public/tenants/<slug>/ にコピーする（次のデプロイで反映）。
 *
 * 先方のサイトやCDNにある画像をそのまま使う場合は、アップロードせず
 *   node scripts/tenant.mjs set --slug acme --avatar https://...
 * でURLを入れるだけでよい。
 */
import { readFileSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { basename, extname, resolve } from 'node:path';
import {
  isBlobConfigured,
  uploadTenantAssetToBlob,
  imageContentType,
} from '../src/lib/tenant/asset-upload';
import { getTenant, saveTenant } from '../src/lib/tenant/store';

function loadEnv() {
  for (const file of ['.env.local', '.env']) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!m || process.env[m[1]]) continue;
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
}
loadEnv();

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const slug = arg('slug');
const file = arg('file');

if (!slug || !file) {
  console.error('使い方: npx tsx scripts/avatar.mts --slug <slug> --file <画像ファイル>');
  process.exit(1);
}

const tenant = await getTenant(slug);
if (!tenant) {
  console.error(`見つかりません: ${slug}`);
  process.exit(1);
}

const path = resolve(file);
const contentType = imageContentType(path);
const filename = `avatar${extname(path).toLowerCase()}`;

let url: string;
if (isBlobConfigured()) {
  const result = await uploadTenantAssetToBlob(slug, filename, readFileSync(path), contentType);
  url = result.url;
  console.log(`Vercel Blob にアップロードしました: ${url}`);
} else {
  const dir = resolve('public', 'tenants', slug);
  mkdirSync(dir, { recursive: true });
  copyFileSync(path, resolve(dir, filename));
  url = `/tenants/${slug}/${filename}`;
  console.log(`public${url} にコピーしました（${basename(path)}）`);
  console.log('※ この方式は反映にデプロイが必要です。');
  console.log('  BLOB_READ_WRITE_TOKEN を設定すると、デプロイなしで差し替えられます。');
}

tenant.avatarUrl = url;
await saveTenant(tenant);
console.log(`テナント設定を更新しました: ${slug} の avatarUrl = ${url}`);
