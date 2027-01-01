'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import Image from 'next/image';
import { trackEvent, AnalyticsEvent } from '@/lib/analytics';

// ────────────────────────────────────────────────────────────────
// Types
// ────────────────────────────────────────────────────────────────
interface Message {
  role: 'user' | 'assistant' | 'staff';
  content: string;
}

/**
 * ウィジェットの見た目・接続先はすべて props で渡す。
 *
 * 画像（avatarUrl）だけは既定値を持たせていない。既定でZESTのキャラクターが
 * 出てしまうと、画像を設定していない導入企業のサイトに他社のイラストが
 * 表示されてしまうため。自社サイトは (site)/layout.tsx で明示的に渡している。
 */
export interface ChatWidgetProps {
  /** 導入企業の識別子。APIへ渡してプロンプト・通知先・保存先を切り替える */
  tenant?: string;
  /** ヘッダーの表示名 */
  displayName?: string;
  /** 最初に表示する挨拶 */
  greeting?: string;
  /** ボタン・送信者バブルの色 */
  accentColor?: string;
  /** ヘッダーの背景色 */
  headerColor?: string;
  /** アバター画像のURL */
  avatarUrl?: string;
  /** 吹き出しの1行目 */
  bubbleTitle?: string;
  /** 吹き出しの2行目 */
  bubbleSubtitle?: string;
  /**
   * 閉じているときの見た目。
   * 'character' = キャラクター画像（自社サイトの既定）
   * 'button'    = アクセントカラーの丸ボタン（画像を用意しない導入企業向け）
   */
  launcherStyle?: 'character' | 'button';
  /** 読み込みの3秒後に吹き出しを自動で出すか。既定は true */
  autoBubble?: boolean;
  /** 埋め込み（iframe）で動かす場合 true。開閉を親ページへ通知する */
  embedded?: boolean;
  /** ブラウザに会話を残しておく日数。サーバー側の保持期間に合わせる */
  historyMaxAgeDays?: number;
  /**
   * 配色。'auto' は閲覧者の端末設定（prefers-color-scheme）に従う。
   * 既定は 'light'（これまでの見た目）。
   */
  colorScheme?: 'light' | 'dark' | 'auto';
}

/**
 * 明暗2つの配色。
 * ヘッダーとアクセントはテナント設定の色をそのまま使うので、ここには入れない。
 */
interface Theme {
  surface: string;
  surfaceBorder: string;
  textPrimary: string;
  textMuted: string;
  botBubble: string;
  botBubbleText: string;
  inputBg: string;
  inputBorder: string;
  noticeBg: string;
  noticeBorder: string;
  noticeText: string;
  tooltipText: string;
}

const THEMES: Record<'light' | 'dark', Theme> = {
  light: {
    surface: '#ffffff',
    surfaceBorder: '#e2e8f0',
    textPrimary: '#1e293b',
    textMuted: '#94a3b8',
    botBubble: '#f1f5f9',
    botBubbleText: '#1e293b',
    inputBg: '#ffffff',
    inputBorder: '#cbd5e1',
    noticeBg: '#fffbeb',
    noticeBorder: '#fde68a',
    noticeText: '#64748b',
    tooltipText: '#334155',
  },
  dark: {
    surface: '#1b2430',
    surfaceBorder: '#334155',
    textPrimary: '#e9eef5',
    textMuted: '#8ea0b5',
    botBubble: '#273445',
    botBubbleText: '#e9eef5',
    inputBg: '#111a24',
    inputBorder: '#3b4a5e',
    noticeBg: '#2b2616',
    noticeBorder: '#56451a',
    noticeText: '#c2b48a',
    tooltipText: '#e9eef5',
  },
};

const DEFAULTS = {
  tenant: process.env.NEXT_PUBLIC_DEFAULT_TENANT ?? 'zest',
  displayName: 'ZEST AIアシスタント',
  greeting:
    'こんにちは！株式会社ZESTのAIアシスタントです。サービスや料金、導入事例など、お気軽にご質問ください。',
  accentColor: '#e04102',
  headerColor: '#1a2744',
  bubbleTitle: 'お気軽にお問い合わせください',
  bubbleSubtitle: 'AIが24時間対応します',
  launcherStyle: 'character' as const,
  colorScheme: 'light' as const,
};

// ────────────────────────────────────────────────────────────────
// Icons
// ────────────────────────────────────────────────────────────────
function IconClose({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function IconChat({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
    </svg>
  );
}

function IconSend() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  );
}

// ────────────────────────────────────────────────────────────────
// Session ID
// ────────────────────────────────────────────────────────────────
function generateSessionId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `sess_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

/** URLの ?chat=<sessionId> パラメータを取得する */
function getSessionIdFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search).get('chat');
}

// ────────────────────────────────────────────────────────────────
// 会話履歴のローカル保存（ブラウザを閉じて再訪問しても続きから話せるように）
// ────────────────────────────────────────────────────────────────
const DEFAULT_HISTORY_MAX_AGE_DAYS = 7; // サーバー側のセッションTTLの既定値に合わせる

/**
 * 会話履歴の保存キー。テナントごとに分ける。
 * 自社だけは従来の 'zest-chat-history' を使い続ける（既存訪問者の履歴を失わないため）。
 */
function storageKeyFor(tenant: string): string {
  return tenant === 'zest' ? 'zest-chat-history' : `chat-history:${tenant}`;
}

interface StoredSession {
  sessionId: string;
  messages: Message[];
  updatedAt: number;
}

function loadStoredSession(storageKey: string, maxAgeDays: number): StoredSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed?.sessionId || !Array.isArray(parsed.messages) || parsed.messages.length === 0) return null;
    if (Date.now() - parsed.updatedAt > maxAgeDays * 86400_000) return null;
    return parsed;
  } catch {
    return null;
  }
}

// ────────────────────────────────────────────────────────────────
// Small avatar for chat header / message bubbles
// background-image で顔エリアにズームイン表示
// backgroundSize で倍率、backgroundPosition で位置を調整
// ────────────────────────────────────────────────────────────────
function AssistantAvatarSmall({
  avatarUrl,
  accentColor,
}: {
  avatarUrl?: string;
  accentColor: string;
}) {
  // 画像が未設定の導入企業では、キャラクターの代わりにアクセントカラーの丸を出す
  if (!avatarUrl) {
    return (
      <div
        className="flex-shrink-0 flex items-center justify-center text-white"
        style={{ width: 32, height: 32, borderRadius: '50%', backgroundColor: accentColor }}
        role="img"
        aria-label="アシスタント"
      >
        <IconChat size={16} />
      </div>
    );
  }

  return (
    <div
      className="flex-shrink-0"
      style={{
        width: 32,
        height: 32,
        borderRadius: '50%',
        backgroundColor: '#f8f4f0',
        backgroundImage: `url(${avatarUrl})`,
        backgroundSize: '280%',        // 拡大率：大きいほど顔にズームイン
        backgroundPosition: '50% 20%', // 横:中央 縦:上から25%（顔の位置に合わせて調整）
        backgroundRepeat: 'no-repeat',
        flexShrink: 0,
      }}
      role="img"
      aria-label="アシスタント"
    />
  );
}

/**
 * ヘッダー・ランチャー用の画像。
 * このアプリ内のパス（/ 始まり）は next/image で最適化し、
 * 外部URL（導入企業のCDN等）は通常の img で出す。
 * 外部ドメインを next/image に通すには設定の許可リストが要るため。
 */
function AvatarImage({
  src,
  size,
  className,
  priority,
}: {
  src: string;
  size: number;
  className?: string;
  priority?: boolean;
}) {
  const isLocal = src.startsWith('/');
  if (!isLocal) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="アシスタント" width={size} height={size} className={className} />;
  }
  return (
    <Image
      src={src}
      alt="アシスタント"
      width={size}
      height={size}
      {...(priority ? { priority: true } : {})}
      className={className}
    />
  );
}

// ────────────────────────────────────────────────────────────────
// Message bubble
// ────────────────────────────────────────────────────────────────
function MessageBubble({
  message,
  accentColor,
  headerColor,
  avatarUrl,
  theme,
}: {
  message: Message;
  accentColor: string;
  headerColor: string;
  avatarUrl?: string;
  theme: Theme;
}) {
  const isUser = message.role === 'user';
  const isStaff = message.role === 'staff';

  if (isUser) {
    return (
      <div className="flex flex-row-reverse gap-2">
        <div
          className="max-w-[80%] rounded-2xl rounded-tr-sm px-4 py-2.5 text-sm leading-7 text-white whitespace-pre-wrap break-words"
          style={{ backgroundColor: accentColor }}
        >
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-row gap-2 items-end">
      <AssistantAvatarSmall avatarUrl={avatarUrl} accentColor={accentColor} />
      <div
        className="max-w-[80%] rounded-2xl rounded-tl-sm px-4 py-2.5 text-sm leading-7 whitespace-pre-wrap break-words"
        style={
          isStaff
            ? { backgroundColor: headerColor, color: '#ffffff' }
            : { backgroundColor: theme.botBubble, color: theme.botBubbleText }
        }
      >
        {isStaff && <p className="text-xs font-bold mb-1" style={{ color: accentColor }}>担当者</p>}
        {message.content}
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────
// Typing indicator
// ────────────────────────────────────────────────────────────────
function TypingIndicator({
  avatarUrl,
  accentColor,
  theme,
}: {
  avatarUrl?: string;
  accentColor: string;
  theme: Theme;
}) {
  return (
    <div className="flex flex-row gap-2 items-end">
      <AssistantAvatarSmall avatarUrl={avatarUrl} accentColor={accentColor} />
      <div
        className="rounded-2xl rounded-tl-sm px-4 py-3 flex gap-1 items-center"
        style={{ backgroundColor: theme.botBubble }}
      >
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="w-1.5 h-1.5 rounded-full inline-block"
            style={{
              backgroundColor: theme.textMuted,
              animation: 'chat-bounce 1.2s ease-in-out infinite',
              animationDelay: `${i * 0.2}s`,
            }}
          />
        ))}
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────
// Main Widget
// ────────────────────────────────────────────────────────────────
export default function ChatWidget(props: ChatWidgetProps = {}) {
  const tenant = props.tenant ?? DEFAULTS.tenant;
  const displayName = props.displayName ?? DEFAULTS.displayName;
  const accentColor = props.accentColor ?? DEFAULTS.accentColor;
  const headerColor = props.headerColor ?? DEFAULTS.headerColor;
  // 画像は明示的に渡されたときだけ使う。渡されない埋め込みでは
  // ZESTのキャラクターが出ないよう、画像なしの表示に倒す。
  const avatarUrl = props.avatarUrl;
  const launcherStyle = props.launcherStyle ?? DEFAULTS.launcherStyle;
  const bubbleTitle = props.bubbleTitle ?? DEFAULTS.bubbleTitle;
  const bubbleSubtitle = props.bubbleSubtitle ?? DEFAULTS.bubbleSubtitle;
  const autoBubble = props.autoBubble ?? true;
  const embedded = props.embedded ?? false;
  const storageKey = storageKeyFor(tenant);
  const historyMaxAgeDays = props.historyMaxAgeDays ?? DEFAULT_HISTORY_MAX_AGE_DAYS;
  const colorScheme = props.colorScheme ?? DEFAULTS.colorScheme;
  const initialMessage: Message = {
    role: 'assistant',
    content: props.greeting ?? DEFAULTS.greeting,
  };

  // 'auto' のときだけ端末設定を見る。サーバー描画では判定できないので light から入り、
  // 表示後に切り替える（閲覧者には一瞬で、ちらつきは実質見えない）
  const [prefersDark, setPrefersDark] = useState(false);
  useEffect(() => {
    if (colorScheme !== 'auto' || typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    setPrefersDark(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [colorScheme]);

  const theme: Theme =
    colorScheme === 'dark' || (colorScheme === 'auto' && prefersDark) ? THEMES.dark : THEMES.light;

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>(() => {
    if (getSessionIdFromUrl()) return [initialMessage]; // メールリンク復帰時は下のuseEffectで復元
    return loadStoredSession(storageKey, historyMaxAgeDays)?.messages ?? [initialMessage];
  });
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [escalated, setEscalated] = useState(false);
  // GA4イベントの二重送信を防ぐフラグ
  const hasTrackedFirstMessage = useRef(false);
  const hasTrackedLead = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [showBubble, setShowBubble] = useState(false);
  const [sessionId] = useState(
    () =>
      getSessionIdFromUrl() ??
      loadStoredSession(storageKey, historyMaxAgeDays)?.sessionId ??
      generateSessionId()
  );
  const [isRestoredSession] = useState(() => !!getSessionIdFromUrl());

  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // useRef で最新の「最終取得時刻」を管理（stale closure を防ぐ）
  const lastStaffAtRef = useRef<string | null>(null);

  // メールリンクからの復帰: URLに ?chat=<sessionId> がある場合にセッションを復元
  useEffect(() => {
    if (!isRestoredSession) return;

    async function restoreSession() {
      try {
        const res = await fetch(
          `/api/chat/poll?sessionId=${sessionId}&tenant=${encodeURIComponent(tenant)}`,
          { cache: 'no-store' }
        );
        const data = await res.json();

        if (data.escalated) {
          setEscalated(true);
          setOpen(true);

          const restored: Message[] = [
            {
              role: 'assistant',
              content: 'チャットを再開しました。引き続き担当者とやり取りできます。',
            },
            ...(data.messages ?? []).map((m: { content: string }) => ({
              role: 'staff' as const,
              content: m.content,
            })),
          ];
          setMessages(restored);

          // 最新メッセージの送信日時をポーリング基準に設定
          if (data.messages?.length > 0) {
            lastStaffAtRef.current = data.messages[data.messages.length - 1].sentAt;
          }
        }
      } catch {
        // ignore — 通常の新規セッションにフォールバック
      }
    }

    restoreSession();
  }, [isRestoredSession, sessionId, tenant]);

  // 吹き出しを3秒後に表示、12秒後に自動非表示
  useEffect(() => {
    // セッション復元時は吹き出しを表示しない
    if (isRestoredSession || !autoBubble) return;
    const show = setTimeout(() => setShowBubble(true), 3000);
    const hide = setTimeout(() => setShowBubble(false), 15000);
    return () => { clearTimeout(show); clearTimeout(hide); };
  }, [isRestoredSession, autoBubble]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  // 会話履歴をlocalStorageに保存し、再訪問時に続きから話せるようにする
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({ sessionId, messages, updatedAt: Date.now() })
      );
    } catch {
      // プライベートブラウズ等でlocalStorageが使えない場合は無視
    }
  }, [sessionId, messages, storageKey]);

  useEffect(() => {
    if (open) {
      setShowBubble(false);
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [open]);

  // 埋め込み（iframe）のとき、親ページに状態を伝えて枠をリサイズさせる。
  // iframeは四角い領域なので、閉じているときは小さくしないと
  // 導入企業のページのクリックを透明な部分で奪ってしまう。
  useEffect(() => {
    if (!embedded || typeof window === 'undefined' || window.parent === window) return;
    window.parent.postMessage(
      { source: 'zest-chat', type: 'state', open, bubble: showBubble },
      '*'
    );
  }, [embedded, open, showBubble]);

  // エスカレーション後: スタッフ返信ポーリング（5秒ごと）
  // lastStaffAtRef を使うことで stale closure を回避し、無限ループを防止
  useEffect(() => {
    if (!escalated) return;

    async function poll() {
      const since = lastStaffAtRef.current;
      const url = `/api/chat/poll?sessionId=${sessionId}&tenant=${encodeURIComponent(tenant)}${
        since ? `&since=${encodeURIComponent(since)}` : ''
      }`;
      try {
        const res = await fetch(url, { cache: 'no-store' });
        const data = await res.json();
        if (data.messages?.length > 0) {
          const newMsgs: Message[] = data.messages.map((m: { content: string; sentAt: string }) => ({
            role: 'staff' as const,
            content: m.content,
          }));
          setMessages((prev) => [...prev, ...newMsgs]);
          // ref を直接更新（再レンダリング不要 & 次のポーリングに即反映）
          lastStaffAtRef.current = data.messages[data.messages.length - 1].sentAt;
        }
      } catch { /* ignore */ }
    }

    poll();
    pollRef.current = setInterval(poll, 5000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [escalated, sessionId, tenant]);

  /** ランチャーからチャットを開く（GA4: chat_open） */
  const openChat = useCallback(() => {
    setOpen(true);
    trackEvent(AnalyticsEvent.ChatOpen, { page_path: window.location.pathname });
  }, []);

  // ページの中のボタンからも開けるようにする（広告LPの「AIに質問する」）
  useEffect(() => {
    window.addEventListener('zest-chat:open', openChat);
    return () => window.removeEventListener('zest-chat:open', openChat);
  }, [openChat]);

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || loading) return;

    // 会話開始（最初の訪問者メッセージ）を1回だけ計測
    if (!hasTrackedFirstMessage.current) {
      hasTrackedFirstMessage.current = true;
      trackEvent(AnalyticsEvent.ChatFirstMessage, { page_path: window.location.pathname });
    }

    const userMsg: Message = { role: 'user', content: text };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);
    setError(null);

    // エスカレーション後は担当者へのメッセージとしてKVに保存
    if (escalated) {
      try {
        await fetch('/api/chat/visitor-reply', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId, message: text, tenant }),
        });
      } catch {
        // ネットワークエラーは無視（メッセージは画面には表示済み）
      } finally {
        setLoading(false);
      }
      return;
    }

    // エスカレーション前: Claude APIへ送信
    const apiMessages = nextMessages
      .filter((m) => m.role !== 'staff')
      .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: apiMessages, sessionId, tenant }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'エラーが発生しました。');
      setMessages([...nextMessages, { role: 'assistant', content: data.reply }]);
      if (data.escalated) {
        setEscalated(true);
        // 担当者への引き継ぎ＝リード獲得。GA4でキーイベントに設定する
        if (!hasTrackedLead.current) {
          hasTrackedLead.current = true;
          trackEvent(AnalyticsEvent.ChatLeadCaptured, { page_path: window.location.pathname });
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '送信に失敗しました。');
    } finally {
      setLoading(false);
    }
  }, [input, loading, escalated, messages, sessionId, tenant]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter単体は改行（デフォルト動作のまま）。送信は Cmd/Ctrl+Enter のみ。
    // isComposing が true の間は日本語IMEの変換確定中なので送信しない
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.nativeEvent.isComposing) {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
  };

  return (
    <>
      <style>{`
        @keyframes chat-bounce {
          0%, 60%, 100% { transform: translateY(0); }
          30%            { transform: translateY(-4px); }
        }
        @keyframes chat-slide-up {
          from { opacity: 0; transform: translateY(14px) scale(0.97); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes chat-float-in {
          from { opacity: 0; transform: translateY(20px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes chat-bubble-in {
          from { opacity: 0; transform: scale(0.9) translateX(10px); }
          to   { opacity: 1; transform: scale(1) translateX(0); }
        }
        .chat-panel-enter  { animation: chat-slide-up 0.22s ease-out both; }
        .chat-float-enter  { animation: chat-float-in 0.4s ease-out both; }
        .chat-bubble-enter { animation: chat-bubble-in 0.3s 0.15s ease-out both; }
      `}</style>

      {/* ── Chat Panel ── */}
      {open && (
        <div
          className="chat-panel-enter fixed z-50 w-[360px] max-w-[calc(100vw-2.5rem)]
                     rounded-2xl shadow-2xl flex flex-col overflow-hidden border"
          style={{
            bottom: '20px',
            right: '20px',
            height: '520px',
            backgroundColor: theme.surface,
            borderColor: theme.surfaceBorder,
          }}
        >
          {/* Header */}
          <div className="flex items-center gap-3 px-4 py-3 text-white flex-shrink-0" style={{ backgroundColor: headerColor }}>
            {avatarUrl ? (
              <div className="w-9 h-9 rounded-full overflow-hidden flex-shrink-0 bg-slate-100">
                <AvatarImage src={avatarUrl} size={36} className="w-full h-full object-cover object-top" />
              </div>
            ) : (
              <div
                className="w-9 h-9 rounded-full flex-shrink-0 flex items-center justify-center text-white"
                style={{ backgroundColor: accentColor }}
              >
                <IconChat size={18} />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold leading-tight">{displayName}</p>
              <p className="text-xs leading-tight" style={{ color: '#F4A8A0' }}>
                {escalated ? '担当者に引き継ぎ中...' : 'オンライン'}
              </p>
            </div>
            <button onClick={() => setOpen(false)} className="text-slate-300 hover:text-white transition-colors p-1" aria-label="閉じる">
              <IconClose />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-3">
            {messages.map((msg, i) => (
              <MessageBubble
                key={i}
                message={msg}
                accentColor={accentColor}
                headerColor={headerColor}
                avatarUrl={avatarUrl}
                theme={theme}
              />
            ))}
            {loading && (
              <TypingIndicator avatarUrl={avatarUrl} accentColor={accentColor} theme={theme} />
            )}
            {error && <p className="text-xs text-red-500 text-center px-2">{error}</p>}
            {escalated && (
              <p
                className="text-xs text-center border rounded-xl px-3 py-2"
                style={{
                  color: theme.noticeText,
                  backgroundColor: theme.noticeBg,
                  borderColor: theme.noticeBorder,
                }}
              >
                担当者からの返信をお待ちください
              </p>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="flex-shrink-0 border-t px-3 py-3" style={{ borderColor: theme.surfaceBorder }}>
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                value={input}
                onChange={handleInput}
                onKeyDown={handleKeyDown}
                placeholder={escalated ? '担当者へメッセージを送る…' : 'メッセージを入力…'}
                disabled={loading}
                rows={1}
                className="flex-1 resize-none rounded-xl border px-3 py-2.5 text-sm leading-6 outline-none transition-colors disabled:opacity-60"
                style={{
                  minHeight: '40px',
                  maxHeight: '120px',
                  backgroundColor: theme.inputBg,
                  borderColor: theme.inputBorder,
                  color: theme.textPrimary,
                }}
                onFocus={(e) => (e.target.style.borderColor = accentColor)}
                onBlur={(e) => (e.target.style.borderColor = theme.inputBorder)}
              />
              <button
                onClick={sendMessage}
                disabled={!input.trim() || loading}
                className="flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center text-white transition-all duration-150 disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90 active:scale-95"
                style={{ backgroundColor: accentColor }}
                aria-label="送信"
              >
                <IconSend />
              </button>
            </div>
            <p className="text-[10px] text-center mt-2" style={{ color: theme.textMuted }}>
              AIの回答は参考情報です。重要事項はお問い合わせください。
              <span className="hidden sm:inline"> ／ Enterで改行、⌘+Enter（Windowsは Ctrl+Enter）で送信</span>
            </p>
          </div>
        </div>
      )}

      {/* ── フローティングトリガー（キャラクター画像 + 吹き出し） ── */}
      {!open && (
        <div
          className="chat-float-enter fixed z-50 flex items-end gap-0"
          style={{ bottom: 'var(--chat-launcher-bottom, 0px)', right: '16px' }}
        >
          {/* 吹き出し */}
          {showBubble && (
            <div
              className={`chat-bubble-enter relative mr-3 rounded-2xl shadow-lg border px-4 py-3 whitespace-nowrap ${
                launcherStyle === 'character' && avatarUrl ? 'mb-16' : 'mb-7'
              }`}
              style={{ backgroundColor: theme.surface, borderColor: theme.surfaceBorder }}
            >
              <p className="text-sm font-semibold" style={{ color: theme.tooltipText }}>
                {bubbleTitle}
              </p>
              <p className="text-xs mt-0.5" style={{ color: theme.textMuted }}>
                {bubbleSubtitle}
              </p>
              {/* 三角（右向き） */}
              <span
                className="absolute top-1/2 -translate-y-1/2"
                style={{
                  right: '-8px',
                  borderTop: '7px solid transparent',
                  borderBottom: '7px solid transparent',
                  borderLeft: `8px solid ${theme.surface}`,
                }}
              />
              <span
                className="absolute top-1/2 -translate-y-1/2"
                style={{
                  right: '-10px',
                  borderTop: '8px solid transparent',
                  borderBottom: '8px solid transparent',
                  borderLeft: `9px solid ${theme.surfaceBorder}`,
                  zIndex: -1,
                }}
              />
              {/* 閉じるボタン */}
              <button
                onClick={(e) => { e.stopPropagation(); setShowBubble(false); }}
                className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-slate-400 hover:bg-slate-500 text-white flex items-center justify-center transition-colors"
                aria-label="閉じる"
              >
                <IconClose size={10} />
              </button>
            </div>
          )}

          {/* ランチャー：画像があればその絵、無ければアクセントカラーの丸ボタン */}
          {launcherStyle === 'character' && avatarUrl ? (
            <button
              onClick={openChat}
              className="flex-shrink-0 transition-transform duration-200 hover:scale-105 active:scale-95 focus:outline-none"
              aria-label="チャットで問い合わせ"
            >
              <AvatarImage
                src={avatarUrl}
                size={150}
                priority
                className="w-[110px] h-[110px] md:w-[150px] md:h-[150px]"
              />
            </button>
          ) : (
            <button
              onClick={openChat}
              className="flex-shrink-0 mb-5 w-14 h-14 rounded-full flex items-center justify-center text-white shadow-lg transition-transform duration-200 hover:scale-105 active:scale-95 focus:outline-none"
              style={{ backgroundColor: accentColor }}
              aria-label="チャットで問い合わせ"
            >
              <IconChat />
            </button>
          )}
        </div>
      )}

      {/* チャットが開いている間の閉じるボタン */}
      {open && (
        <button
          onClick={() => setOpen(false)}
          className="fixed z-50 w-10 h-10 rounded-full flex items-center justify-center text-white shadow-lg transition-all hover:opacity-90 active:scale-95"
          style={{ bottom: '548px', right: '20px', backgroundColor: accentColor }}
          aria-label="チャットを閉じる"
        >
          <IconClose size={16} />
        </button>
      )}
    </>
  );
}
