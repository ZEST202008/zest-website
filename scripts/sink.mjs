#!/usr/bin/env node
/**
 * 通知の受け取り確認用のダミーサーバー（検証専用）。
 *
 * Slack / Teams / Webhook の送信先をこのサーバーに向けて、
 * 実際にどんなJSONが飛ぶのかを目で確かめるためのもの。
 *
 *   node scripts/sink.mjs        # 別ターミナルで起動したまま
 *   npx tsx scripts/check-notify.mts
 */
import { createServer } from 'node:http';
createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    console.log(`\n===== ${req.method} ${req.url} =====`);
    const sig = req.headers['x-zest-signature'];
    if (sig) console.log(`X-Zest-Signature: ${sig}`);
    try {
      console.log(JSON.stringify(JSON.parse(body), null, 2).slice(0, 1800));
    } catch {
      console.log(body.slice(0, 800));
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end('{"ok":true}');
  });
}).listen(7799, () => console.log('sink on 7799'));
