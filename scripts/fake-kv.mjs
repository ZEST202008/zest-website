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
const zsets = new Map(); // key -> Map(member -> score)

/** 並び順つき集合をスコアの小さい順に並べた配列にする */
function sorted(key) {
  const z = zsets.get(key);
  if (!z) return [];
  return [...z.entries()].sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1)).map(([m]) => m);
}

/** Redis と同じ負の添字（-1 = 末尾）を解く */
function resolveRange(len, start, stop) {
  const s = start < 0 ? Math.max(0, len + start) : start;
  const e = stop < 0 ? len + stop : Math.min(stop, len - 1);
  return [s, e];
}

function runCommand(cmd) {
  const [rawName, ...rest] = cmd;
  const name = String(rawName).toUpperCase();
  switch (name) {
    case 'GET':
      return store.has(rest[0]) ? store.get(rest[0]) : null;
    case 'GETDEL': {
      if (!store.has(rest[0])) return null;
      const v = store.get(rest[0]);
      store.delete(rest[0]);
      return v;
    }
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
        if (zsets.delete(k)) n++;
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
    case 'ZADD': {
      const z = zsets.get(rest[0]) ?? new Map();
      for (let i = 1; i < rest.length; i += 2) {
        z.set(String(rest[i + 1]), Number(rest[i]));
      }
      zsets.set(rest[0], z);
      return 1;
    }
    case 'ZRANGE': {
      const members = sorted(rest[0]);
      const rev = rest.slice(3).some((v) => String(v).toUpperCase() === 'REV');
      const ordered = rev ? [...members].reverse() : members;
      const [s0, e0] = resolveRange(ordered.length, Number(rest[1]), Number(rest[2]));
      return ordered.slice(s0, e0 + 1);
    }
    case 'ZREMRANGEBYRANK': {
      const z = zsets.get(rest[0]);
      if (!z) return 0;
      const members = sorted(rest[0]);
      const [s0, e0] = resolveRange(members.length, Number(rest[1]), Number(rest[2]));
      let n = 0;
      for (const m of members.slice(s0, e0 + 1)) if (z.delete(m)) n++;
      return n;
    }
    case 'ZCARD':
      return (zsets.get(rest[0]) ?? new Map()).size;
    case 'SCAN': {
      // 本物のUpstashと同じ形（[カーソル, キー配列]）を返す。
      // 件数が少ない前提なので、常に1回で全部返す（カーソルは "0"）。
      const matchIndex = rest.findIndex((v) => String(v).toUpperCase() === 'MATCH');
      const pattern = matchIndex >= 0 ? String(rest[matchIndex + 1]) : '*';
      const re = new RegExp(
        '^' + pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$'
      );
      const keys = [...store.keys(), ...sets.keys(), ...zsets.keys()].filter((k) => re.test(k));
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
