# テナントごとの画像置き場

チャットのアイコン画像をZEST側でホストする場合はここに置く。

```
public/tenants/<slug>/avatar.png
```

```bash
node scripts/tenant.mjs set --slug acme --avatar /tenants/acme/avatar.png
```

`/` で始まるパスは Next.js の画像最適化を通る。
先方のCDNやサイトにある画像を使う場合は絶対URLを渡す（この場合は最適化を通さず素の img で出す。
外部ドメインを最適化に通すには許可リストの設定が要るため）。

この方式は画像を足すたびにデプロイが必要。社数が増えて面倒になったら
Vercel Blob などの外部ストレージに移す。
