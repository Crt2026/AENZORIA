import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Calculator,
  Check,
  Coins,
  Copy,
  Languages,
  Paperclip,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { ChatMessage } from '../../types/aenzoria';
import { evaluateMathExpression, parseCurrencyQuery } from '../../utils/omnibox';

export interface PendingAttachment {
  filename: string;
  mimeType: string;
  text?: string;
  imageData?: string;
  previewUrl?: string;
}

interface ChatPageProps {
  messages: ChatMessage[];
  typingText: string;
  isGenerating?: boolean;
  accent: string;
  assistantName: string;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  onSendMessage: (text: string, attachment: PendingAttachment | null) => void;
  onStopGeneration?: () => void;
  onRegenerateLast?: () => void;
  onClearChat: () => void;
}

const TARGET_LANGS = [
  { code: 'English', label: 'Inglés (EN)' },
  { code: 'Spanish', label: 'Español (ES)' },
  { code: 'Portuguese', label: 'Portugués (PT)' },
  { code: 'French', label: 'Francés (FR)' },
  { code: 'German', label: 'Alemán (DE)' },
  { code: 'Italian', label: 'Italiano (IT)' },
  { code: 'Japanese', label: 'Japonés (JA)' },
];

const QUICK_PROMPTS = [
  'Planifica mi día',
  'Ayúdame con código',
  'Explícame un tema',
  'Estado del PC',
];

function renderInlineMarkdown(line: string, keyPrefix: string): React.ReactNode[] {
  const tokenRegex =
    /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|https?:\/\/[^\s)]+)/g;
  const nodes: React.ReactNode[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(line.slice(lastIdx, match.index));
    }
    const token = match[0];
    const k = `${keyPrefix}-${idx++}`;
    if (token.startsWith('`') && token.endsWith('`') && token.length >= 2) {
      nodes.push(
        <code
          key={k}
          className="px-1 py-0.5 rounded bg-black/45 border border-white/10 font-mono text-[10px] text-[#e9d5ff]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (
      token.startsWith('**') &&
      token.endsWith('**') &&
      token.length >= 4
    ) {
      nodes.push(
        <strong key={k} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (
      token.startsWith('*') &&
      token.endsWith('*') &&
      token.length >= 2
    ) {
      nodes.push(
        <em key={k} className="italic text-zinc-200">
          {token.slice(1, -1)}
        </em>
      );
    } else if (/^https?:\/\//i.test(token)) {
      nodes.push(
        <a
          key={k}
          href={token}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#93c5fd] underline underline-offset-2 hover:text-white break-all"
        >
          {token}
        </a>
      );
    } else {
      nodes.push(token);
    }
    lastIdx = match.index + token.length;
  }

  if (lastIdx < line.length) {
    nodes.push(line.slice(lastIdx));
  }
  return nodes;
}

const FormattedMessageBody: React.FC<{
  text: string;
  msgId: string;
  copiedKey: string | null;
  onCopy: (val: string, key: string) => void;
  streaming?: boolean;
}> = ({ text, msgId, copiedKey, onCopy, streaming }) => {
  const segments = useMemo(() => {
    const out: Array<
      | { type: 'text'; value: string }
      | { type: 'code'; lang: string; value: string }
    > = [];
    const fenceRe = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = fenceRe.exec(text)) !== null) {
      if (m.index > last) {
        out.push({ type: 'text', value: text.slice(last, m.index) });
      }
      out.push({
        type: 'code',
        lang: m[1] || 'código',
        value: m[2].replace(/\n$/, ''),
      });
      last = m.index + m[0].length;
    }
    if (last < text.length) {
      out.push({ type: 'text', value: text.slice(last) });
    }
    if (out.length === 0) out.push({ type: 'text', value: text });
    return out;
  }, [text]);

  return (
    <div className="space-y-1.5 break-words leading-relaxed">
      {segments.map((seg, sIdx) => {
        if (seg.type === 'code') {
          const codeKey = `${msgId}-code-${sIdx}`;
          return (
            <div
              key={codeKey}
              className="rounded-lg bg-[#090a0f] border border-white/10 overflow-hidden my-1"
            >
              <div className="flex items-center justify-between px-2 py-1 bg-white/[0.04] border-b border-white/8 text-[10px] text-zinc-400">
                <span className="font-mono lowercase">{seg.lang}</span>
                <button
                  type="button"
                  onClick={() => onCopy(seg.value, codeKey)}
                  className="inline-flex items-center gap-1 text-zinc-300 hover:text-white cursor-pointer"
                >
                  {copiedKey === codeKey ? (
                    <>
                      <Check className="w-2.5 h-2.5 text-[#22c55e]" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="w-2.5 h-2.5" />
                      Copiar
                    </>
                  )}
                </button>
              </div>
              <pre className="p-2 overflow-x-auto font-mono text-[10px] text-zinc-200 leading-snug">
                <code>{seg.value}</code>
              </pre>
            </div>
          );
        }

        const lines = seg.value.split('\n');
        return (
          <div key={`${msgId}-txt-${sIdx}`} className="space-y-0.5">
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              if (!trimmed) {
                return <div key={lIdx} className="h-1" />;
              }
              const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
              if (headingMatch) {
                return (
                  <div
                    key={lIdx}
                    className="font-display font-bold text-white text-[11.5px] pt-0.5"
                  >
                    {renderInlineMarkdown(
                      headingMatch[2],
                      `${msgId}-${sIdx}-${lIdx}`
                    )}
                  </div>
                );
              }
              const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
              if (bulletMatch) {
                return (
                  <div key={lIdx} className="flex items-start gap-1.5 pl-1">
                    <span className="text-zinc-400 select-none">•</span>
                    <span className="flex-1">
                      {renderInlineMarkdown(
                        bulletMatch[1],
                        `${msgId}-${sIdx}-${lIdx}`
                      )}
                    </span>
                  </div>
                );
              }
              const numMatch = trimmed.match(/^(\d+\.)\s+(.+)$/);
              if (numMatch) {
                return (
                  <div key={lIdx} className="flex items-start gap-1.5 pl-0.5">
                    <span className="text-zinc-400 font-mono-tabular text-[10px] pt-0.5 shrink-0">
                      {numMatch[1]}
                    </span>
                    <span className="flex-1">
                      {renderInlineMarkdown(
                        numMatch[2],
                        `${msgId}-${sIdx}-${lIdx}`
                      )}
                    </span>
                  </div>
                );
              }
              return (
                <p key={lIdx}>
                  {renderInlineMarkdown(line, `${msgId}-${sIdx}-${lIdx}`)}
                  {streaming &&
                    sIdx === segments.length - 1 &&
                    lIdx === lines.length - 1 && (
                      <span className="inline-block w-1.5 h-3 ml-0.5 align-middle bg-white/80 animate-pulse rounded-[1px]" />
                    )}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};

export const ChatPage: React.FC<ChatPageProps> = ({
  messages,
  typingText,
  isGenerating = false,
  accent,
  assistantName,
  inputRef,
  onSendMessage,
  onStopGeneration,
  onRegenerateLast,
  onClearChat,
}) => {
  const [text, setText] = useState('');
  const [attachment, setAttachment] = useState<PendingAttachment | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Omnibox & message copy badge
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Live currency state
  const [currencyResult, setCurrencyResult] = useState<{
    query: string;
    converted: string;
    rateText: string;
  } | null>(null);
  const [currencyLoading, setCurrencyLoading] = useState(false);

  // Tab Instant Translate split-mode state
  const [translateMode, setTranslateMode] = useState(false);
  const [sourceText, setSourceText] = useState('');
  const [targetLang, setTargetLang] = useState('English');
  const [detectedLang, setDetectedLang] = useState('Auto');
  const [translatedText, setTranslatedText] = useState('');
  const [translating, setTranslating] = useState(false);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, typingText, isGenerating]);

  // Offline instant calculator
  const mathResult = useMemo(() => evaluateMathExpression(text), [text]);

  // Live currency parser + debounced fetch
  const currencyQuery = useMemo(() => parseCurrencyQuery(text), [text]);
  useEffect(() => {
    if (!currencyQuery) {
      setCurrencyResult(null);
      setCurrencyLoading(false);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setCurrencyLoading(true);
      try {
        const isFile =
          typeof window !== 'undefined' && window.location.protocol === 'file:';
        const res = await fetch(
          isFile
            ? `https://open.er-api.com/v6/latest/${currencyQuery.from}`
            : `/api/rates?base=${currencyQuery.from}`
        );
        const data = (await res.json()) as { rates?: Record<string, number> };
        const rate = data.rates?.[currencyQuery.to];
        if (!cancelled && typeof rate === 'number') {
          const val = currencyQuery.amount * rate;
          const fmt = new Intl.NumberFormat('es-CL', {
            maximumFractionDigits: val >= 100 ? 2 : 4,
          }).format(val);
          setCurrencyResult({
            query: `${currencyQuery.amount} ${currencyQuery.from} → ${currencyQuery.to}`,
            converted: `${fmt} ${currencyQuery.to}`,
            rateText: `1 ${currencyQuery.from} = ${rate.toFixed(4)} ${currencyQuery.to}`,
          });
        }
      } catch {
        if (!cancelled) setCurrencyResult(null);
      } finally {
        if (!cancelled) setCurrencyLoading(false);
      }
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [currencyQuery]);

  // Debounced live translation in Translate split mode
  useEffect(() => {
    if (!translateMode) return;
    const clean = sourceText.trim();
    if (!clean) {
      setTranslatedText('');
      setDetectedLang('Auto');
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setTranslating(true);
      try {
        const isFileProtocol =
          typeof window !== 'undefined' && window.location.protocol === 'file:';
        let data: {
          detectedLang?: string;
          translatedText?: string;
          error?: string;
        } = {};
        if (isFileProtocol && window.aenzoriaElectron?.aiTranslate) {
          data = await window.aenzoriaElectron.aiTranslate({
            text: clean,
            targetLang,
          });
        } else {
          const res = await fetch('/api/translate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: clean, targetLang }),
          });
          data = (await res.json()) as {
            detectedLang?: string;
            translatedText?: string;
            error?: string;
          };
        }
        if (!cancelled) {
          setDetectedLang(data.detectedLang || 'Auto');
          setTranslatedText(data.translatedText || data.error || '');
        }
      } catch {
        if (!cancelled) setTranslatedText('Error al traducir.');
      } finally {
        if (!cancelled) setTranslating(false);
      }
    }, 320);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [sourceText, targetLang, translateMode]);

  const copyQuick = (val: string, key: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedId(key);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  const handleFilePick = (file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const isImg = ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext);

    if (isImg) {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const base64 = result.split(',')[1] || '';
        setAttachment({
          filename: file.name,
          mimeType: file.type || `image/${ext === 'jpg' ? 'jpeg' : ext}`,
          imageData: base64,
          previewUrl: result,
        });
      };
      reader.readAsDataURL(file);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        setAttachment({
          filename: file.name,
          mimeType: file.type || 'text/plain',
          text: String(reader.result || '').slice(0, 30000),
        });
      };
      reader.readAsText(file);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isGenerating) {
      onStopGeneration?.();
      return;
    }
    if (!text.trim() && !attachment) return;
    onSendMessage(text.trim(), attachment);
    setText('');
    setAttachment(null);
  };

  const showQuickStarters =
    messages.length <= 1 && !isGenerating && !typingText;
  const lastAssistantIdx = (() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'assistant') return i;
    }
    return -1;
  })();

  // SPLIT TRANSLATE MODE (toggled with Tab)
  if (translateMode) {
    return (
      <div className="flex flex-col h-full gap-2 px-1 py-0.5">
        <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-xl bg-[#161622] border border-white/10">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Languages className="w-4 h-4 text-[#7c5cff]" />
            <span>Traductor Instantáneo</span>
            <span className="text-[10px] font-normal text-zinc-400">
              (Tab para volver a Ask {assistantName})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value)}
              aria-label="Idioma destino"
              className="bg-[#101018] border border-white/15 rounded-lg px-2 py-1 text-xs text-white focus:outline-none"
            >
              {TARGET_LANGS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setTranslateMode(false)}
              className="px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/14 text-xs text-zinc-200 cursor-pointer"
            >
              Salir
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-2 gap-2.5">
          {/* Left Source */}
          <div className="flex flex-col rounded-xl bg-[#111118] border border-white/10 p-2.5 gap-1.5">
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>Detección: {detectedLang}</span>
              {sourceText && (
                <button
                  type="button"
                  onClick={() => setSourceText('')}
                  className="hover:text-white cursor-pointer"
                >
                  Limpiar
                </button>
              )}
            </div>
            <textarea
              autoFocus
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Tab' || e.key === 'Escape') {
                  e.preventDefault();
                  setTranslateMode(false);
                }
              }}
              placeholder="Escribe o pega texto para traducir en vivo..."
              className="flex-1 w-full bg-transparent text-xs text-white placeholder:text-zinc-500 resize-none focus:outline-none leading-relaxed"
            />
          </div>

          {/* Right Translation */}
          <div className="flex flex-col rounded-xl bg-[#151520] border border-[#7c5cff]/30 p-2.5 gap-1.5">
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span className="inline-flex items-center gap-1 text-[#c4b5fd]">
                <ArrowLeftRight className="w-3 h-3" />
                {targetLang}
              </span>
              {translatedText && (
                <button
                  type="button"
                  onClick={() => copyQuick(translatedText, 'tr')}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 hover:bg-white/18 text-white cursor-pointer"
                >
                  {copiedId === 'tr' ? (
                    <Check className="w-3 h-3 text-[#22C55E]" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  {copiedId === 'tr' ? 'Copiado' : 'Copiar'}
                </button>
              )}
            </div>
            <div className="flex-1 overflow-y-auto text-xs text-zinc-100 whitespace-pre-wrap leading-relaxed">
              {translating ? (
                <span className="text-zinc-400">Traduciendo...</span>
              ) : translatedText ? (
                translatedText
              ) : (
                <span className="text-zinc-500">La traducción aparecerá aquí...</span>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full gap-1.5 px-0.5 py-0.5">
      {/* Live Omnibox Instant Cards (Offline Math & Live Currency) */}
      {(mathResult || currencyResult || currencyLoading) && (
        <div className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-xl bg-[#181926] border border-[#7c5cff]/40 shrink-0">
          {mathResult ? (
            <>
              <div className="flex items-center gap-2 min-w-0">
                <Calculator className="w-4 h-4 text-[#FF9F1C] shrink-0" />
                <span className="text-xs text-zinc-400 truncate">
                  {mathResult.expression} =
                </span>
                <span className="text-sm font-display font-bold text-white tabular-nums">
                  {mathResult.formatted}
                </span>
              </div>
              <button
                type="button"
                onClick={() => copyQuick(mathResult.formatted, 'math')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/18 text-xs text-white cursor-pointer shrink-0"
              >
                {copiedId === 'math' ? (
                  <Check className="w-3.5 h-3.5 text-[#22C55E]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedId === 'math' ? 'Copiado' : 'Copiar'}
              </button>
            </>
          ) : currencyLoading ? (
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <Coins className="w-4 h-4 text-[#22C55E]" />
              Consultando tipo de cambio en vivo...
            </div>
          ) : (
            currencyResult && (
              <>
                <div className="flex items-center gap-2 min-w-0">
                  <Coins className="w-4 h-4 text-[#22C55E] shrink-0" />
                  <span className="text-sm font-display font-bold text-white tabular-nums">
                    {currencyResult.converted}
                  </span>
                  <span className="text-[11px] text-zinc-400 truncate">
                    ({currencyResult.rateText})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => copyQuick(currencyResult.converted, 'cur')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/18 text-xs text-white cursor-pointer shrink-0"
                >
                  {copiedId === 'cur' ? (
                    <Check className="w-3.5 h-3.5 text-[#22C55E]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedId === 'cur' ? 'Copiado' : 'Copiar'}
                </button>
              </>
            )
          )}
        </div>
      )}

      {/* Messages History */}
      <div
        ref={scrollRef}
        className="flex-1 min-h-0 overflow-y-auto rounded-xl bg-[#101118] border border-white/8 p-2 space-y-2"
      >
        {messages.map((m, idx) => {
          const isMe = m.role === 'user';
          const isLastAssistant = idx === lastAssistantIdx;
          const isActivelyStreaming = isGenerating && isLastAssistant;
          return (
            <div
              key={m.id}
              className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`group relative max-w-[88%] rounded-xl px-2.5 py-1.5 text-[11px] leading-snug ${
                  isMe
                    ? 'bg-[#2b2257] text-white'
                    : 'bg-[#191a24] text-zinc-100 border border-white/8'
                }`}
              >
                <div className="flex items-center justify-between gap-3 mb-0.5">
                  <span
                    className="text-[10px] font-semibold inline-flex items-center gap-1"
                    style={{ color: isMe ? '#c9b8ff' : accent }}
                  >
                    {!isMe && <Sparkles className="w-2.5 h-2.5" />}
                    {isMe ? 'Tú' : assistantName} · {m.ts}
                  </span>

                  {!isMe && m.text && !isActivelyStreaming && (
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => copyQuick(m.text, m.id)}
                        title="Copiar respuesta"
                        className="p-0.5 rounded text-zinc-400 hover:text-white cursor-pointer"
                      >
                        {copiedId === m.id ? (
                          <Check className="w-2.5 h-2.5 text-[#22c55e]" />
                        ) : (
                          <Copy className="w-2.5 h-2.5" />
                        )}
                      </button>
                      {isLastAssistant && idx > 0 && onRegenerateLast && (
                        <button
                          type="button"
                          onClick={onRegenerateLast}
                          title="Regenerar respuesta"
                          className="p-0.5 rounded text-zinc-400 hover:text-white cursor-pointer"
                        >
                          <RotateCcw className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {m.attachmentPreview && (
                  <img
                    src={m.attachmentPreview}
                    alt={m.attachmentName || 'Adjunto'}
                    className="max-h-28 rounded-lg mb-1.5 object-contain"
                  />
                )}
                {m.attachmentName && !m.attachmentPreview && (
                  <div className="text-[10px] text-zinc-400 mb-1">
                    Adjunto: {m.attachmentName}
                  </div>
                )}

                {isMe ? (
                  <div className="whitespace-pre-wrap break-words">{m.text}</div>
                ) : (
                  <FormattedMessageBody
                    text={m.text}
                    msgId={m.id}
                    copiedKey={copiedId}
                    onCopy={copyQuick}
                    streaming={isActivelyStreaming}
                  />
                )}
              </div>
            </div>
          );
        })}

        {showQuickStarters && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onSendMessage(q, null)}
                className="px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[10px] text-zinc-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                {q}
              </button>
            ))}
          </div>
        )}

        {typingText && (
          <div className="flex items-center gap-2 px-2 py-1 text-[11px] text-zinc-300">
            <span className="flex items-center gap-0.5" aria-hidden="true">
              <span
                className="w-1.5 h-1.5 rounded-full animate-bounce"
                style={{ backgroundColor: accent, animationDelay: '0ms' }}
              />
              <span
                className="w-1.5 h-1.5 rounded-full animate-bounce"
                style={{ backgroundColor: accent, animationDelay: '150ms' }}
              />
              <span
                className="w-1.5 h-1.5 rounded-full animate-bounce"
                style={{ backgroundColor: accent, animationDelay: '300ms' }}
              />
            </span>
            <span>{typingText}</span>
          </div>
        )}
      </div>

      {attachment && (
        <div className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-white/8 border border-white/10 text-xs text-zinc-200">
          <div className="flex items-center gap-2 min-w-0">
            {attachment.previewUrl && (
              <img
                src={attachment.previewUrl}
                alt={attachment.filename}
                className="w-5 h-5 rounded object-cover shrink-0"
              />
            )}
            <span className="truncate text-[11px]">
              Adjunto: {attachment.filename}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setAttachment(null)}
            aria-label="Quitar adjunto"
            className="text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Smart Input Bar */}
      <form onSubmit={handleSubmit} className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          aria-label="Adjuntar archivo"
          title="Adjuntar imagen o documento"
          className="w-7 h-7 rounded-full bg-white/8 hover:bg-white/14 text-zinc-300 flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <Paperclip className="w-3.5 h-3.5" />
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*,.txt,.md,.json,.csv,.py,.ts,.tsx,.js,.html,.css"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFilePick(f);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => {
            setSourceText(text);
            setTranslateMode(true);
          }}
          title="Traductor instantáneo (o presiona Tab)"
          className="px-2 h-7 rounded-full bg-white/8 hover:bg-white/14 text-zinc-300 hover:text-white text-[10px] font-medium inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Languages className="w-3 h-3 text-[#7c5cff]" />
          <span>Tab</span>
        </button>
        <input
          ref={inputRef}
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Tab') {
              e.preventDefault();
              setSourceText(text);
              setTranslateMode(true);
            }
          }}
          placeholder={`Pregunta a ${assistantName}, calcula o presiona Tab para traducir...`}
          className="flex-1 bg-[#1b1b24] border border-white/10 rounded-full px-3 py-1 text-[11px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#7c5cff]"
        />
        {messages.length > 1 && !isGenerating && (
          <button
            type="button"
            onClick={onClearChat}
            aria-label="Limpiar chat"
            title="Limpiar chat"
            className="w-7 h-7 rounded-full bg-white/6 hover:bg-white/12 text-zinc-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        )}
        <button
          type="submit"
          aria-label={isGenerating ? 'Detener respuesta' : 'Enviar'}
          title={isGenerating ? 'Detener respuesta' : 'Enviar'}
          className="w-7 h-7 rounded-full text-white flex items-center justify-center transition-transform active:scale-95 cursor-pointer shrink-0"
          style={{
            backgroundColor: isGenerating ? '#ef4444' : accent,
          }}
        >
          {isGenerating ? (
            <Square className="w-2.5 h-2.5 fill-current" />
          ) : (
            <Send className="w-3 h-3" />
          )}
        </button>
      </form>
    </div>
  );
};
