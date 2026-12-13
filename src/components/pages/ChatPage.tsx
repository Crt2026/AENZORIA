import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowDown,
  ArrowLeftRight,
  Calculator,
  Check,
  Coins,
  Copy,
  Languages,
  Maximize2,
  Mic,
  Minimize2,
  Paperclip,
  RotateCcw,
  ScanText,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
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
  isSpeaking?: boolean;
  listening?: boolean;
  expandedReading?: boolean;
  accent: string;
  assistantName: string;
  inputRef?: React.RefObject<HTMLTextAreaElement | null>;
  onSendMessage: (text: string, attachment: PendingAttachment | null) => void;
  onStopGeneration?: () => void;
  onStopSpeech?: () => void;
  onRegenerateLast?: () => void;
  onSpeakMessage?: (text: string) => void;
  onToggleMic?: () => void;
  onOpenOcr?: () => void;
  onToggleExpandedReading?: () => void;
  onTranslateActiveChange?: (active: boolean) => void;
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
  { label: 'Planificar día', prompt: 'Planifica mi día' },
  { label: 'Código', prompt: 'Ayúdame con código' },
  { label: 'Explicar tema', prompt: 'Explícame un tema interesante de forma clara' },
  { label: 'Estado PC', prompt: 'Muéstrame el estado actual de mi PC (batería, volumen y brillo)' },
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
          className="px-1 py-0.5 rounded bg-black/45 border border-white/[0.09] font-mono text-[10px] text-[#64D2FF]"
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

const CODE_TOKEN_RE =
  /(\/\/.*$|#.*$|`[^`]*`|"(?:\\.|[^"])*"|'(?:\\.|[^'])*'|\b(?:const|let|var|function|return|if|else|for|while|import|from|export|default|async|await|try|catch|class|extends|interface|type|def|elif|pass|true|false|null|undefined|None|True|False|new|switch|case|break)\b|\b\d+(?:\.\d+)?\b)/gm;

function highlightCodeSnippet(code: string, keyPrefix: string): React.ReactNode[] {
  const lines = code.split('\n');
  return lines.map((line, lIdx) => {
    const out: React.ReactNode[] = [];
    let last = 0;
    let m: RegExpExecArray | null;
    CODE_TOKEN_RE.lastIndex = 0;
    let tIdx = 0;
    while ((m = CODE_TOKEN_RE.exec(line)) !== null) {
      if (m.index > last) {
        out.push(line.slice(last, m.index));
      }
      const tok = m[0];
      let cls = 'text-[#93c5fd]';
      if (tok.startsWith('//') || tok.startsWith('#')) {
        cls = 'text-zinc-500 italic';
      } else if (
        tok.startsWith('"') ||
        tok.startsWith("'") ||
        tok.startsWith('`')
      ) {
        cls = 'text-[#86efac]';
      } else if (/^\d/.test(tok)) {
        cls = 'text-[#fdba74]';
      } else if (
        /^(const|let|var|function|return|if|else|for|while|import|from|export|default|async|await|try|catch|class|extends|interface|type|def|elif|pass|new|switch|case|break)$/.test(
          tok
        )
      ) {
        cls = 'text-[#c4b5fd]';
      } else if (/^(true|false|null|undefined|None|True|False)$/.test(tok)) {
        cls = 'text-[#f9a8d4]';
      }
      out.push(
        <span key={`${keyPrefix}-${lIdx}-${tIdx++}`} className={cls}>
          {tok}
        </span>
      );
      last = m.index + tok.length;
    }
    if (last < line.length) {
      out.push(line.slice(last));
    }
    return (
      <React.Fragment key={`${keyPrefix}-l-${lIdx}`}>
        {out}
        {lIdx < lines.length - 1 ? '\n' : null}
      </React.Fragment>
    );
  });
}

function splitTableRow(row: string): string[] {
  const trimmed = row.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((c) => c.trim());
}

function isTableSeparatorLine(line: string): boolean {
  return /^\|?(?:\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?$/.test(line.trim());
}

type TextBlock =
  | { kind: 'lines'; lines: string[] }
  | { kind: 'table'; headers: string[]; rows: string[][] };

function groupTextBlocks(text: string): TextBlock[] {
  const rawLines = text.split('\n');
  const blocks: TextBlock[] = [];
  let lineBuf: string[] = [];

  const flushLines = () => {
    if (lineBuf.length > 0) {
      blocks.push({ kind: 'lines', lines: lineBuf });
      lineBuf = [];
    }
  };

  let i = 0;
  while (i < rawLines.length) {
    const cur = rawLines[i];
    const next = rawLines[i + 1];
    if (
      cur.includes('|') &&
      typeof next === 'string' &&
      isTableSeparatorLine(next)
    ) {
      flushLines();
      const headers = splitTableRow(cur);
      const rows: string[][] = [];
      i += 2;
      while (i < rawLines.length && rawLines[i].trim().includes('|')) {
        rows.push(splitTableRow(rawLines[i]));
        i += 1;
      }
      blocks.push({ kind: 'table', headers, rows });
      continue;
    }
    lineBuf.push(cur);
    i += 1;
  }
  flushLines();
  return blocks;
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
      const tail = text.slice(last);
      const openFence = tail.match(/^([\s\S]*?)```([a-zA-Z0-9_-]*)\n([\s\S]*)$/);
      if (openFence && streaming) {
        if (openFence[1]) {
          out.push({ type: 'text', value: openFence[1] });
        }
        out.push({
          type: 'code',
          lang: openFence[2] || 'código',
          value: openFence[3],
        });
      } else {
        out.push({ type: 'text', value: tail });
      }
    }
    if (out.length === 0) out.push({ type: 'text', value: text });
    return out;
  }, [text, streaming]);

  return (
    <div className="space-y-1.5 break-words leading-relaxed">
      {segments.map((seg, sIdx) => {
        const isLastSegment = sIdx === segments.length - 1;
        if (seg.type === 'code') {
          const codeKey = `${msgId}-code-${sIdx}`;
          return (
            <div
              key={codeKey}
              className="rounded-xl bg-[#0e0e11] border border-white/[0.09] overflow-hidden my-1 shadow-inner"
            >
              <div className="flex items-center justify-between px-2.5 py-1 bg-[#1c1c1e] border-b border-white/[0.08] text-[10px] text-white/60">
                <span className="font-mono lowercase text-white/80">
                  {seg.lang}
                </span>
                <button
                  type="button"
                  onClick={() => onCopy(seg.value, codeKey)}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white/[0.07] hover:bg-white/[0.14] text-white/85 hover:text-white cursor-pointer transition-colors"
                >
                  {copiedKey === codeKey ? (
                    <>
                      <Check className="w-2.5 h-2.5 text-[#30D158]" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="w-2.5 h-2.5" />
                      Copiar código
                    </>
                  )}
                </button>
              </div>
              <pre className="p-2.5 overflow-x-auto font-mono text-[10.5px] text-zinc-100 leading-snug">
                <code>
                  {highlightCodeSnippet(seg.value, codeKey)}
                  {streaming && isLastSegment && (
                    <span className="inline-block w-1.5 h-3 ml-0.5 align-middle bg-white/80 animate-pulse rounded-[1px]" />
                  )}
                </code>
              </pre>
            </div>
          );
        }

        const blocks = groupTextBlocks(seg.value);
        return (
          <div key={`${msgId}-txt-${sIdx}`} className="space-y-1">
            {blocks.map((block, bIdx) => {
              const isLastBlock = isLastSegment && bIdx === blocks.length - 1;
              if (block.kind === 'table') {
                return (
                  <div
                    key={`${msgId}-tbl-${sIdx}-${bIdx}`}
                    className="my-1.5 overflow-x-auto rounded-xl border border-white/[0.09] bg-[#141416]"
                  >
                    <table className="w-full border-collapse text-left text-[10px]">
                      <thead>
                        <tr className="bg-[#1c1c1e] border-b border-white/[0.08]">
                          {block.headers.map((h, hIdx) => (
                            <th
                              key={hIdx}
                              className="px-2 py-1 font-semibold text-white whitespace-nowrap"
                            >
                              {renderInlineMarkdown(
                                h,
                                `${msgId}-${sIdx}-${bIdx}-h-${hIdx}`
                              )}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.07]">
                        {block.rows.map((r, rIdx) => (
                          <tr
                            key={rIdx}
                            className="hover:bg-white/[0.03] transition-colors"
                          >
                            {block.headers.map((_, cIdx) => (
                              <td
                                key={cIdx}
                                className="px-2 py-1 text-zinc-200 align-top"
                              >
                                {renderInlineMarkdown(
                                  r[cIdx] ?? '',
                                  `${msgId}-${sIdx}-${bIdx}-r-${rIdx}-${cIdx}`
                                )}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              }

              const lines = block.lines;
              return (
                <div
                  key={`${msgId}-lines-${sIdx}-${bIdx}`}
                  className="space-y-0.5"
                >
                  {lines.map((line, lIdx) => {
                    const isTrailingLine =
                      isLastBlock && lIdx === lines.length - 1;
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
                            `${msgId}-${sIdx}-${bIdx}-${lIdx}`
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
                              `${msgId}-${sIdx}-${bIdx}-${lIdx}`
                            )}
                            {streaming && isTrailingLine && (
                              <span className="inline-block w-1.5 h-3 ml-0.5 align-middle bg-white/80 animate-pulse rounded-[1px]" />
                            )}
                          </span>
                        </div>
                      );
                    }
                    const numMatch = trimmed.match(/^(\d+\.)\s+(.+)$/);
                    if (numMatch) {
                      return (
                        <div
                          key={lIdx}
                          className="flex items-start gap-1.5 pl-0.5"
                        >
                          <span className="text-zinc-400 tabular-nums text-[10px] pt-0.5 shrink-0">
                            {numMatch[1]}
                          </span>
                          <span className="flex-1">
                            {renderInlineMarkdown(
                              numMatch[2],
                              `${msgId}-${sIdx}-${bIdx}-${lIdx}`
                            )}
                            {streaming && isTrailingLine && (
                              <span className="inline-block w-1.5 h-3 ml-0.5 align-middle bg-white/80 animate-pulse rounded-[1px]" />
                            )}
                          </span>
                        </div>
                      );
                    }
                    return (
                      <p key={lIdx}>
                        {renderInlineMarkdown(
                          line,
                          `${msgId}-${sIdx}-${bIdx}-${lIdx}`
                        )}
                        {streaming && isTrailingLine && (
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
      })}
    </div>
  );
};

export const ChatPage: React.FC<ChatPageProps> = ({
  messages,
  typingText,
  isGenerating = false,
  isSpeaking = false,
  listening = false,
  expandedReading = false,
  accent: _accent,
  assistantName,
  inputRef,
  onSendMessage,
  onStopGeneration,
  onStopSpeech,
  onRegenerateLast,
  onSpeakMessage,
  onToggleMic,
  onOpenOcr,
  onToggleExpandedReading,
  onTranslateActiveChange,
  onClearChat,
}) => {
  const [text, setText] = useState('');
  const [attachment, setAttachment] = useState<PendingAttachment | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef(true);
  const fileRef = useRef<HTMLInputElement>(null);
  const localTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [currencyResult, setCurrencyResult] = useState<{
    query: string;
    converted: string;
    rateText: string;
  } | null>(null);
  const [currencyLoading, setCurrencyLoading] = useState(false);

  const [translateMode, setTranslateMode] = useState(false);
  const [sourceText, setSourceText] = useState('');
  const [targetLang, setTargetLang] = useState('English');
  const [detectedLang, setDetectedLang] = useState('Auto');
  const [translatedText, setTranslatedText] = useState('');
  const [translating, setTranslating] = useState(false);

  useEffect(() => {
    onTranslateActiveChange?.(translateMode);
    return () => {
      onTranslateActiveChange?.(false);
    };
  }, [translateMode, onTranslateActiveChange]);

  const syncTextareaHeight = (el?: HTMLTextAreaElement | null) => {
    const ta = el || inputRef?.current || localTextareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(62, Math.max(26, ta.scrollHeight))}px`;
  };

  useEffect(() => {
    syncTextareaHeight();
  }, [text]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (stickToBottomRef.current) {
      el.scrollTop = el.scrollHeight;
      setShowScrollBtn(false);
    }
  }, [messages, typingText, isGenerating, expandedReading]);

  const mathResult = useMemo(() => evaluateMathExpression(text), [text]);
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

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isGenerating) {
      onStopGeneration?.();
      return;
    }
    if (!text.trim() && !attachment) return;
    stickToBottomRef.current = true;
    onSendMessage(text.trim(), attachment);
    setText('');
    setAttachment(null);
    window.requestAnimationFrame(() => syncTextareaHeight());
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i += 1) {
      const it = items[i];
      if (it.kind === 'file') {
        const f = it.getAsFile();
        if (f) {
          e.preventDefault();
          handleFilePick(f);
          break;
        }
      }
    }
  };

  const hasUserConversation = messages.some((m) => m.role === 'user');
  const showQuickStarters =
    !hasUserConversation && messages.length <= 1 && !isGenerating && !typingText;

  const lastAssistantIdx = (() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'assistant') return i;
    }
    return -1;
  })();

  if (translateMode) {
    return (
      <div className="flex flex-col h-full gap-1.5 px-1 py-0.5">
        <div className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-[13px] bg-[#1c1c1e] border border-white/[0.08]">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-white">
            <Languages className="w-3.5 h-3.5 text-[#0A84FF]" />
            <span>Traducir</span>
            <span className="text-[9.5px] font-normal text-white/45">
              (Tab para volver)
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <select
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value)}
              aria-label="Idioma destino"
              className="bg-[#2c2c2e] border border-white/[0.1] rounded-lg px-2 py-0.5 text-[10.5px] text-white focus:outline-none"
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
              className="px-2.5 py-0.5 rounded-full bg-[#2c2c2e] hover:bg-white/20 text-[10.5px] font-medium text-white cursor-pointer"
            >
              Listo
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-2 gap-2">
          <div className="flex flex-col rounded-[14px] bg-[#1c1c1e] border border-white/[0.08] p-2.5 gap-1">
            <div className="flex items-center justify-between text-[10px] text-white/50">
              <span>Detección: {detectedLang}</span>
              {sourceText && (
                <button
                  type="button"
                  onClick={() => setSourceText('')}
                  className="text-[#0A84FF] hover:text-white cursor-pointer"
                >
                  Limpiar
                </button>
              )}
            </div>
            <textarea
              autoFocus
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              onFocus={(e) => {
                const el = e.currentTarget;
                window.setTimeout(() => {
                  el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                }, 90);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Tab' || e.key === 'Escape') {
                  e.preventDefault();
                  setTranslateMode(false);
                }
              }}
              placeholder="Escribe o pega texto..."
              className="ios-scroll-area flex-1 w-full bg-transparent text-[11.5px] text-white placeholder:text-white/35 resize-none focus:outline-none leading-relaxed"
            />
          </div>

          <div className="flex flex-col rounded-[14px] bg-[#1c1c1e] border border-[#0A84FF]/35 p-2.5 gap-1">
            <div className="flex items-center justify-between text-[10px] text-white/55">
              <span className="inline-flex items-center gap-1 text-[#64D2FF] font-medium">
                <ArrowLeftRight className="w-3 h-3" />
                {targetLang}
              </span>
              {translatedText && (
                <button
                  type="button"
                  onClick={() => copyQuick(translatedText, 'tr')}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#2c2c2e] hover:bg-white/20 text-white cursor-pointer"
                >
                  {copiedId === 'tr' ? (
                    <Check className="w-2.5 h-2.5 text-[#30D158]" />
                  ) : (
                    <Copy className="w-2.5 h-2.5" />
                  )}
                  {copiedId === 'tr' ? 'Copiado' : 'Copiar'}
                </button>
              )}
            </div>
            <div className="ios-scroll-area flex-1 overflow-y-auto text-[11.5px] text-white/95 whitespace-pre-wrap leading-relaxed">
              {translating ? (
                <span className="text-white/50">Traduciendo...</span>
              ) : translatedText ? (
                translatedText
              ) : (
                <span className="text-white/35">La traducción aparecerá aquí</span>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex flex-col h-full min-h-0 gap-1.5 px-0.5 py-0.5 relative"
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
          e.stopPropagation();
          setDragOver(true);
        }
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        if (e.dataTransfer?.files?.length) {
          e.preventDefault();
          e.stopPropagation();
          setDragOver(false);
          handleFilePick(e.dataTransfer.files[0]);
        }
      }}
    >
      {/* Live Omnibox Instant Cards (Offline Math & Live Currency) */}
      {(mathResult || currencyResult || currencyLoading) && (
        <div className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-[12px] bg-[#1c1c1e] border border-[#0A84FF]/40 shrink-0">
          {mathResult ? (
            <>
              <div className="flex items-center gap-2 min-w-0">
                <Calculator className="w-3.5 h-3.5 text-[#FF9F0A] shrink-0" />
                <span className="text-[11px] text-white/55 truncate">
                  {mathResult.expression} =
                </span>
                <span className="text-[13px] font-display font-bold text-white tabular-nums">
                  {mathResult.formatted}
                </span>
              </div>
              <button
                type="button"
                onClick={() => copyQuick(mathResult.formatted, 'math')}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#2c2c2e] hover:bg-white/20 text-[10.5px] font-medium text-white cursor-pointer shrink-0"
              >
                {copiedId === 'math' ? (
                  <Check className="w-3 h-3 text-[#30D158]" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
                {copiedId === 'math' ? 'Copiado' : 'Copiar'}
              </button>
            </>
          ) : currencyLoading ? (
            <div className="flex items-center gap-2 text-[11px] text-white/75">
              <Coins className="w-3.5 h-3.5 text-[#30D158]" />
              Consultando tipo de cambio...
            </div>
          ) : (
            currencyResult && (
              <>
                <div className="flex items-center gap-2 min-w-0">
                  <Coins className="w-3.5 h-3.5 text-[#30D158] shrink-0" />
                  <span className="text-[13px] font-display font-bold text-white tabular-nums">
                    {currencyResult.converted}
                  </span>
                  <span className="text-[10.5px] text-white/50 truncate">
                    ({currencyResult.rateText})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => copyQuick(currencyResult.converted, 'cur')}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#2c2c2e] hover:bg-white/20 text-[10.5px] font-medium text-white cursor-pointer shrink-0"
                >
                  {copiedId === 'cur' ? (
                    <Check className="w-3 h-3 text-[#30D158]" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  {copiedId === 'cur' ? 'Copiado' : 'Copiar'}
                </button>
              </>
            )
          )}
        </div>
      )}

      {/* Scrollable Message History (iOS Messages + Apple Intelligence) */}
      <div className="relative flex-1 min-h-0">
        {/* Discrete corner utilities: stop audio + expand reading + clear chat */}
        <div className="absolute top-1.5 right-1.5 z-10 flex items-center gap-1">
          {isSpeaking && onStopSpeech && (
            <button
              type="button"
              onClick={onStopSpeech}
              aria-label="Detener voz"
              title="Silenciar a AENZORIA"
              className="h-6 px-2 rounded-full bg-[#FF3B30]/22 hover:bg-[#FF3B30]/35 border border-[#FF3B30]/45 backdrop-blur-sm text-[#FF9F9A] hover:text-white inline-flex items-center gap-1 text-[10px] font-medium transition-colors cursor-pointer shrink-0"
            >
              <VolumeX className="w-2.5 h-2.5" />
              <span>Detener voz</span>
            </button>
          )}
          {onToggleExpandedReading && (
            <button
              type="button"
              onClick={onToggleExpandedReading}
              aria-label={expandedReading ? 'Contraer lectura' : 'Ampliar lectura'}
              title={expandedReading ? 'Tamaño compacto' : 'Ampliar lectura'}
              className={`w-6 h-6 rounded-full border backdrop-blur-sm flex items-center justify-center transition-colors cursor-pointer ${
                expandedReading
                  ? 'bg-[#0A84FF]/28 border-[#0A84FF]/55 text-white'
                  : 'bg-[#2c2c2e]/85 border-white/[0.1] text-white/60 hover:text-white hover:bg-[#3a3a3c]'
              }`}
            >
              {expandedReading ? (
                <Minimize2 className="w-2.5 h-2.5" />
              ) : (
                <Maximize2 className="w-2.5 h-2.5" />
              )}
            </button>
          )}
          {messages.length > 1 && !isGenerating && (
            <button
              type="button"
              onClick={onClearChat}
              aria-label="Limpiar chat"
              title="Limpiar chat"
              className="w-6 h-6 rounded-full bg-[#2c2c2e]/85 hover:bg-[#3a3a3c] border border-white/[0.1] backdrop-blur-sm text-white/60 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <Trash2 className="w-2.5 h-2.5" />
            </button>
          )}
        </div>

        <div
          ref={scrollRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 36;
            stickToBottomRef.current = atBottom;
            setShowScrollBtn(!atBottom && messages.length > 2);
          }}
          className={`ios-scroll-area h-full overflow-y-auto overscroll-contain rounded-[14px] bg-[#111113]/95 border px-2.5 py-2 space-y-1.5 transition-colors ${
            dragOver ? 'border-[#0A84FF]' : 'border-white/[0.08]'
          }`}
        >
          {messages.map((m, idx) => {
            const isMe = m.role === 'user';
            const isLastAssistant = idx === lastAssistantIdx;
            const isActivelyStreaming = isGenerating && isLastAssistant;
            const hasTopControls =
              Boolean(isSpeaking && onStopSpeech) ||
              Boolean(onToggleExpandedReading) ||
              (messages.length > 1 && !isGenerating);
            const needsCornerPad = idx === 0 && hasTopControls;
            return (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, y: 5, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.16, ease: [0.32, 0.72, 0, 1] }}
                className={`flex ${isMe ? 'justify-end' : 'justify-start'} ${
                  needsCornerPad
                    ? isSpeaking && onStopSpeech
                      ? 'pr-40'
                      : 'pr-16'
                    : ''
                }`}
              >
                <div
                  className={`group relative max-w-[88%] px-3 py-1.5 text-[11px] leading-snug ${
                    isMe
                      ? 'rounded-[16px] rounded-br-[4px] bg-[#0A84FF] text-white shadow-[0_2px_10px_rgba(10,132,255,0.28)]'
                      : 'rounded-[16px] rounded-bl-[4px] bg-[#1c1c1e] text-white/95 border border-white/[0.08]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 mb-0.5">
                    <span
                      className={`text-[9.5px] font-semibold inline-flex items-center gap-1 ${
                        isMe ? 'text-white/80' : ''
                      }`}
                      style={!isMe ? { color: '#BF5AF2' } : undefined}
                    >
                      {!isMe && <Sparkles className="w-2.5 h-2.5 text-[#BF5AF2]" />}
                      {isMe ? 'Tú' : assistantName} · {m.ts}
                    </span>

                    {!isMe && m.text && !isActivelyStreaming && (
                      <div
                        className={`flex items-center gap-0.5 transition-opacity ${
                          isLastAssistant
                            ? 'opacity-85 group-hover:opacity-100'
                            : 'opacity-50 group-hover:opacity-100'
                        }`}
                      >
                        {onSpeakMessage && (
                          <button
                            type="button"
                            onClick={() => onSpeakMessage(m.text)}
                            title="Leer en voz alta"
                            className="w-6 h-6 rounded-full flex items-center justify-center text-white/55 hover:text-white hover:bg-white/10 cursor-pointer"
                          >
                            <Volume2 className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => copyQuick(m.text, m.id)}
                          title="Copiar respuesta"
                          className="w-6 h-6 rounded-full flex items-center justify-center text-white/55 hover:text-white hover:bg-white/10 cursor-pointer"
                        >
                          {copiedId === m.id ? (
                            <Check className="w-3 h-3 text-[#30D158]" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                        {isLastAssistant && idx > 0 && onRegenerateLast && (
                          <button
                            type="button"
                            onClick={onRegenerateLast}
                            title="Regenerar respuesta"
                            className="w-6 h-6 rounded-full flex items-center justify-center text-white/55 hover:text-white hover:bg-white/10 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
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
                    <div className="text-[10px] text-white/70 mb-1">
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
              </motion.div>
            );
          })}

          {typingText && (
            <div className="flex items-center gap-2 px-2 py-1 text-[11px] text-white/80">
              <span className="flex items-center gap-0.5" aria-hidden="true">
                <span
                  className="w-1.5 h-1.5 rounded-full animate-bounce bg-[#0A84FF]"
                  style={{ animationDelay: '0ms' }}
                />
                <span
                  className="w-1.5 h-1.5 rounded-full animate-bounce bg-[#BF5AF2]"
                  style={{ animationDelay: '150ms' }}
                />
                <span
                  className="w-1.5 h-1.5 rounded-full animate-bounce bg-[#FF375F]"
                  style={{ animationDelay: '300ms' }}
                />
              </span>
              <span>{typingText}</span>
            </div>
          )}
        </div>

        {showScrollBtn && (
          <button
            type="button"
            onClick={() => {
              const el = scrollRef.current;
              if (el) {
                el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
              }
              stickToBottomRef.current = true;
              setShowScrollBtn(false);
            }}
            title="Ir al último mensaje"
            aria-label="Ir al final"
            className="absolute bottom-2 right-2 w-8 h-8 rounded-full bg-[#2c2c2e] hover:bg-[#3a3a3c] border border-white/15 text-white flex items-center justify-center shadow-lg cursor-pointer transition-transform active:scale-90"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Apple Intelligence Quick Suggestion Chips (auto-hidden when active conversation exists) */}
      {showQuickStarters && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="ios-scroll-area flex items-center gap-1 overflow-x-auto pb-0.5 shrink-0"
        >
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q.label}
              type="button"
              onClick={() => {
                stickToBottomRef.current = true;
                onSendMessage(q.prompt, null);
              }}
              className="min-h-[24px] px-2.5 py-0.5 rounded-full bg-[#1c1c1e] hover:bg-[#2c2c2e] border border-white/[0.1] text-[10px] font-medium text-white/85 hover:text-white transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1"
            >
              <Sparkles className="w-2.5 h-2.5 text-[#BF5AF2]" />
              {q.label}
            </button>
          ))}
        </div>
      )}

      {attachment && (
        <div className="flex items-center justify-between gap-2 px-2.5 py-0.5 rounded-xl bg-[#1c1c1e] border border-white/[0.12] text-xs text-white shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {attachment.previewUrl && (
              <img
                src={attachment.previewUrl}
                alt={attachment.filename}
                className="w-4 h-4 rounded object-cover shrink-0"
              />
            )}
            <span className="truncate text-[10.5px]">
              Adjunto: {attachment.filename}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setAttachment(null)}
            aria-label="Quitar adjunto"
            className="text-white/55 hover:text-white cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Apple Intelligence Illuminated Pill Input Capsule */}
      <form
        onSubmit={handleSubmit}
        className={`flex items-end gap-1 px-1 py-0.5 rounded-[18px] bg-[#1c1c1e] border shadow-[0_4px_16px_rgba(0,0,0,0.4)] shrink-0 transition-all ${
          isGenerating || listening
            ? 'apple-ai-ring border-transparent'
            : 'border-white/[0.12] focus-within:border-[#0A84FF]/70'
        }`}
      >
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          aria-label="Adjuntar archivo"
          title="Adjuntar o pegar imagen/documento (Ctrl+V)"
          className="w-7 h-7 rounded-full bg-[#2c2c2e] hover:bg-[#3a3a3c] text-white/80 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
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
        {onOpenOcr && (
          <button
            type="button"
            onClick={onOpenOcr}
            aria-label="Capturar texto de la pantalla"
            title="Capturar texto de la pantalla (Ctrl+Alt+T)"
            className="w-7 h-7 rounded-full bg-[#2c2c2e] hover:bg-[#3a3a3c] text-white/80 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <ScanText className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            setSourceText(text);
            setTranslateMode(true);
          }}
          title="Traductor instantáneo (o presiona Tab)"
          className="px-2 h-7 rounded-full bg-[#2c2c2e] hover:bg-[#3a3a3c] text-white/85 hover:text-white text-[10px] font-medium inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap transition-colors"
        >
          <Languages className="w-3 h-3 text-[#64D2FF]" />
          <span>Tab</span>
        </button>
        <textarea
          ref={(el) => {
            localTextareaRef.current = el;
            if (inputRef) {
              (inputRef as React.MutableRefObject<HTMLTextAreaElement | null>).current =
                el;
            }
          }}
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={handlePaste}
          onFocus={(e) => {
            const el = e.currentTarget;
            window.setTimeout(() => {
              el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            }, 90);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Tab') {
              e.preventDefault();
              setSourceText(text);
              setTranslateMode(true);
              return;
            }
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSubmit();
              return;
            }
            if (e.key === 'ArrowUp' && !text) {
              for (let i = messages.length - 1; i >= 0; i -= 1) {
                if (messages[i].role === 'user' && messages[i].text) {
                  e.preventDefault();
                  setText(messages[i].text);
                  break;
                }
              }
            }
          }}
          placeholder={`Pregúntale a ${assistantName}...`}
          className="ios-scroll-area flex-1 bg-transparent px-1.5 py-1 text-[11px] text-white placeholder:text-white/35 focus:outline-none resize-none leading-snug max-h-[42px] overflow-y-auto"
        />
        {onToggleMic && (
          <button
            type="button"
            onClick={onToggleMic}
            aria-label={listening ? 'Detener micrófono' : 'Dictar por voz'}
            title={listening ? 'Escuchando...' : 'Hablar con AENZORIA'}
            className={`w-7 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer shrink-0 ${
              listening
                ? 'bg-[#FF375F] text-white shadow-[0_0_12px_rgba(255,55,95,0.65)] animate-pulse'
                : 'bg-[#2c2c2e] hover:bg-[#3a3a3c] text-white/80 hover:text-white'
            }`}
          >
            <Mic className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="submit"
          aria-label={isGenerating ? 'Detener respuesta' : 'Enviar'}
          title={isGenerating ? 'Detener respuesta' : 'Enviar (Enter)'}
          className="w-7 h-7 rounded-full text-white flex items-center justify-center transition-transform active:scale-95 cursor-pointer shrink-0 shadow-sm"
          style={{
            backgroundColor: isGenerating ? '#FF3B30' : '#0A84FF',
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
