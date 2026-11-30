// Safe offline math evaluator (recursive-descent parser, zero eval/Function) + currency query parser

export interface MathEvalResult {
  expression: string;
  value: number;
  formatted: string;
}

export interface CurrencyQuery {
  amount: number;
  from: string;
  to: string;
}

const CURRENCY_ALIASES: Record<string, string> = {
  usd: 'USD',
  dolar: 'USD',
  dolares: 'USD',
  dólar: 'USD',
  dólares: 'USD',
  dollar: 'USD',
  dollars: 'USD',
  clp: 'CLP',
  peso: 'CLP',
  pesos: 'CLP',
  eur: 'EUR',
  euro: 'EUR',
  euros: 'EUR',
  mxn: 'MXN',
  ars: 'ARS',
  brl: 'BRL',
  real: 'BRL',
  reales: 'BRL',
  gbp: 'GBP',
  libra: 'GBP',
  libras: 'GBP',
  jpy: 'JPY',
  yen: 'JPY',
  yenes: 'JPY',
  cad: 'CAD',
  cop: 'COP',
  pen: 'PEN',
  sol: 'PEN',
  soles: 'PEN',
  chf: 'CHF',
  cny: 'CNY',
  aud: 'AUD',
};

function normalizeNumericToken(raw: string): number {
  let s = raw.trim();
  // Chilean/European grouped thousands like 1.500.000 or 15.000
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) {
    // US grouped thousands like 1,500,000.25
    s = s.replace(/,/g, '');
  } else if (s.includes(',') && !s.includes('.')) {
    // Decimal comma e.g. 12,5
    s = s.replace(',', '.');
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

type Token =
  | { type: 'num'; val: number; isPercent?: boolean }
  | { type: 'op'; op: '+' | '-' | '*' | '/' | '^' }
  | { type: 'lparen' }
  | { type: 'rparen' };

function tokenizeMath(expr: string): Token[] | null {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/\d/.test(ch) || (ch === '.' && /\d/.test(expr[i + 1] || ''))) {
      let start = i;
      while (i < expr.length && /[\d.,]/.test(expr[i])) {
        i++;
      }
      const num = normalizeNumericToken(expr.slice(start, i));
      if (!Number.isFinite(num)) return null;
      let isPercent = false;
      while (i < expr.length && expr[i] === ' ') i++;
      if (expr[i] === '%') {
        isPercent = true;
        i++;
      }
      tokens.push({ type: 'num', val: num, isPercent });
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      tokens.push({ type: 'op', op: ch });
      i++;
      continue;
    }
    if (ch === 'x' || ch === '×') {
      tokens.push({ type: 'op', op: '*' });
      i++;
      continue;
    }
    if (ch === '÷') {
      tokens.push({ type: 'op', op: '/' });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }
    return null;
  }
  return tokens;
}

export function evaluateMathExpression(raw: string): MathEvalResult | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const hasEquals = trimmed.endsWith('=');
  let body = hasEquals ? trimmed.slice(0, -1).trim() : trimmed;
  if (!body) return null;

  // Support "12% de 1.500.000" / "12% of 1500000"
  body = body.replace(/\b(de|of)\b/gi, '*');

  // Require either trailing '=' or at least one arithmetic operator to avoid firing on plain numbers
  const hasOperator = /[+\-*/×÷^%]/.test(body);
  if (!hasEquals && !hasOperator) return null;
  if (!/[\d]/.test(body)) return null;

  const tokens = tokenizeMath(body);
  if (!tokens || tokens.length === 0) return null;

  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpr(): number {
    let left = parseTerm();
    while (peek()?.type === 'op' && (peek() as { type: 'op'; op: string }).op in { '+': 1, '-': 1 }) {
      const op = (consume() as { type: 'op'; op: '+' | '-' }).op;
      const rightTok = peek();
      let right = parseTerm();
      // Smart percentage for + / - (e.g. 1000 + 19% = 1190)
      if (rightTok?.type === 'num' && rightTok.isPercent) {
        right = left * right;
      }
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (peek()?.type === 'op' && (peek() as { type: 'op'; op: string }).op in { '*': 1, '/': 1 }) {
      const op = (consume() as { type: 'op'; op: '*' | '/' }).op;
      const right = parsePower();
      if (op === '/' && right === 0) return NaN;
      left = op === '*' ? left * right : left / right;
    }
    return left;
  }

  function parsePower(): number {
    let base = parseUnary();
    if (peek()?.type === 'op' && (peek() as { type: 'op'; op: string }).op === '^') {
      consume();
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    const t = peek();
    if (t?.type === 'op' && (t.op === '+' || t.op === '-')) {
      consume();
      const v = parseUnary();
      return t.op === '-' ? -v : v;
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    const t = peek();
    if (!t) return NaN;
    if (t.type === 'num') {
      consume();
      return t.isPercent ? t.val / 100 : t.val;
    }
    if (t.type === 'lparen') {
      consume();
      const v = parseExpr();
      if (peek()?.type === 'rparen') consume();
      return v;
    }
    return NaN;
  }

  const val = parseExpr();
  if (pos !== tokens.length || !Number.isFinite(val)) return null;

  const rounded = Math.abs(val) < 1e-12 ? 0 : Number(val.toPrecision(12));
  const formatted = new Intl.NumberFormat('es-CL', {
    maximumFractionDigits: 6,
  }).format(rounded);

  return {
    expression: body,
    value: rounded,
    formatted,
  };
}

export function parseCurrencyQuery(raw: string): CurrencyQuery | null {
  const m = raw
    .trim()
    .match(
      /^(\d[\d.,]*)\s*([a-zA-ZáéíóúÁÉÍÓÚ]{2,10})\s+(?:to|a|en|in|->)\s+([a-zA-ZáéíóúÁÉÍÓÚ]{2,10})\s*$/i
    );
  if (!m) return null;
  const amount = normalizeNumericToken(m[1]);
  if (!Number.isFinite(amount) || amount < 0) return null;
  const from = CURRENCY_ALIASES[m[2].toLowerCase()];
  const to = CURRENCY_ALIASES[m[3].toLowerCase()];
  if (!from || !to || from === to) return null;
  return { amount, from, to };
}
