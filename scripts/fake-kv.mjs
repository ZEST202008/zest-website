#!/usr/bin/env node
/**
 * ローカル検証用の Upstash REST API 互換サーバー（メモリのみ・永続化なし）。
 *
 * マルチテナントの動作確認を、本番KV（お客様の会話が入っている）に触れずに行うためのもの。
 *
 *   node scripts/fake-kv.mjs            # 別ターミナルで起動したまま
 *   KV_REST_API_URL=http://localhost:7788 KV_REST_API_TOKEN=dummy npm run dev
 *
 * TTL（EXPIRE）は受け取るだけで無視する。期限切れの検証には使えない。
 */
import { createServer } from 'node:http';

const store = new Map(); // key -> string
const sets = new Map();  // key -> Set

function runCommand(cmd) {
  const [rawName, ...rest] = cmd;
  const name = String(rawName).toUpperCase();
  switch (name) {
    case 'GET':
      return store.has(rest[0]) ? store.get(rest[0]) : null;
    case 'SET':
      store.set(rest[0], rest[1]);
      return 'OK';
    case 'SADD': {
      const s = sets.get(rest[0]) ?? new Set();
      rest.slice(1).forEach((v) => s.add(String(v)));
      sets.set(rest[0], s);
      return 1;
    }
    case 'SMEMBERS':
      return [...(sets.get(rest[0]) ?? [])];
    case 'INCR': {
      const n = Number(store.get(rest[0]) ?? 0) + 1;
      store.set(rest[0], String(n));
      return n;
    }
    case 'EXPIRE':
      return 1;
    case 'DEL': {
      let n = 0;
      for (const k of rest) {
        if (store.delete(k)) n++;
        if (sets.delete(k)) n++;
      }
      return n;
    }
    case 'SREM': {
      const s = sets.get(rest[0]);
      if (!s) return 0;
      let n = 0;
      for (const v of rest.slice(1)) if (s.delete(String(v))) n++;
      return n;
    }
    case 'SCAN': {
      // 本物のUpstashと同じ形（[カーソル, キー配列]）を返す。
      // 件数が少ない前提なので、常に1回で全部返す（カーソルは "0"）。
      const matchIndex = rest.findIndex((v) => String(v).toUpperCase() === 'MATCH');
      const pattern = matchIndex >= 0 ? String(rest[matchIndex + 1]) : '*';
      const re = new RegExp(
        '^' + pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$'
      );
      const keys = [...store.keys(), ...sets.keys()].filter((k) => re.test(k));
      return ['0', keys];
    }
    default:
      return null;
  }
}

createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const url = new URL(req.url, 'http://localhost');
    const parts = url.pathname.split('/').filter(Boolean);
    res.setHeader('Content-Type', 'application/json');

    if (parts[0] === 'pipeline') {
      const commands = JSON.parse(body || '[]');
      res.end(JSON.stringify(commands.map((c) => ({ result: runCommand(c) }))));
      return;
    }
    if (parts[0] === 'get' || parts[0] === 'smembers') {
      const key = decodeURIComponent(parts.slice(1).join('/'));
      res.end(JSON.stringify({ result: runCommand([parts[0], key]) }));
      return;
    }
    res.statusCode = 404;
    res.end(JSON.stringify({ error: 'unsupported' }));
  });
}).listen(7788, () => console.log('fake upstash on 7788'));
