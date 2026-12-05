/**
 * Sensitive data redaction utilities
 * Protects PII and secrets from appearing in logs
 */

/** Default keys that should be redacted from logs */
export const DEFAULT_SENSITIVE_KEYS: readonly string[] = [
  'password',
  'passwd',
  'pwd',
  'secret',
  'token',
  'apikey',
  'api_key',
  'apiSecret',
  'api_secret',
  'authorization',
  'auth',
  'bearer',
  'credential',
  'credentials',
  'private',
  'privatekey',
  'private_key',
  'publickey',
  'public_key',
  'certificate',
  'cert',
  'accesstoken',
  'access_token',
  'refreshtoken',
  'refresh_token',
  'idtoken',
  'id_token',
  'jwt',
  'sessionid',
  'session_id',
  'sessionkey',
  'session_key',
  'cookie',
  'cookies',
  'csrf',
  'xsrf',
  'nonce',
  'otp',
  'totp',
  'pin',
  'ssn',
  'social_security',
  'socialsecurity',
  'taxid',
  'tax_id',
  'credit',
  'creditcard',
  'credit_card',
  'card',
  'cardnumber',
  'card_number',
  'cvv',
  'cvc',
  'ccv',
  'expiry',
  'expiration',
  'accountnumber',
  'account_number',
  'routingnumber',
  'routing_number',
  'bankaccount',
  'bank_account',
  'connectionstring',
  'connection_string',
  'dbpassword',
  'db_password',
  'aws_secret',
  'aws_secret_access_key',
  'aws_access_key_id',
  'key',
  'pass',
  'hash',
  'salt',
  'signature',
] as const;

export const REDACTED_PLACEHOLDER = '[REDACTED]';

const SENSITIVE_VALUE_PATTERNS: readonly RegExp[] = [
  /\b\d{3}-\d{2}-\d{4}\b/g,
  /\b\d{4}[- ]?\d{4}[- ]?\d{4}[- ]?\d{4}\b/g,
  /\b\d{4}[- ]?\d{6}[- ]?\d{5}\b/g,
] as const;

/** Generic words that only redact as the full normalized key, never as a compound segment. */
const GENERIC_SINGLE_WORD_KEYS: ReadonlySet<string> = new Set([
  'key',
  'pass',
  'hash',
  'card',
  'auth',
]);

const MAX_REDACT_CACHE = 2048;

export interface CompiledRedactionMatcher {
  readonly exactKeys: ReadonlySet<string>;
  readonly singleTokens: ReadonlySet<string>;
  readonly phraseSet: ReadonlySet<string>;
  readonly minPhraseLen: number;
  readonly maxPhraseLen: number;
  readonly cache: Map<string, boolean>;
}

function isSimpleLowerAscii(key: string): boolean {
  const len = key.length;
  for (let i = 0; i < len; i++) {
    const c = key.charCodeAt(i);
    if (!((c >= 97 && c <= 122) || (c >= 48 && c <= 57))) {
      return false;
    }
  }
  return len > 0;
}

function tokenizeKey(key: string): string[] {
  const tokens: string[] = [];
  const len = key.length;
  let token = '';
  let prevWasLowerOrDigit = false;

  for (let i = 0; i < len; i++) {
    const c = key.charCodeAt(i);
    if (c === 45 || c === 95 || c === 32 || (c >= 9 && c <= 13)) {
      if (token.length > 0) {
        tokens.push(token);
        token = '';
      }
      prevWasLowerOrDigit = false;
      continue;
    }

    if (c >= 65 && c <= 90) {
      if (prevWasLowerOrDigit && token.length > 0) {
        tokens.push(token);
        token = '';
      }
      token += String.fromCharCode(c + 32);
      prevWasLowerOrDigit = false;
      continue;
    }

    if (c >= 97 && c <= 122) {
      token += key[i]!;
      prevWasLowerOrDigit = true;
      continue;
    }

    if (c >= 48 && c <= 57) {
      token += key[i]!;
      prevWasLowerOrDigit = true;
      continue;
    }

    token += key[i]!.toLowerCase();
    prevWasLowerOrDigit = false;
  }

  if (token.length > 0) {
    tokens.push(token);
  }
  return tokens;
}

export function compileRedactionMatcher(
  sensitiveKeys: readonly string[],
): CompiledRedactionMatcher {
  const exactKeys = new Set<string>();
  const singleTokens = new Set<string>();
  const phraseSet = new Set<string>();
  let minPhraseLen = 0x7fffffff;
  let maxPhraseLen = 0;

  for (let i = 0; i < sensitiveKeys.length; i++) {
    const sensitive = sensitiveKeys[i]!;
    const lowerSensitive = sensitive.toLowerCase();
    exactKeys.add(lowerSensitive);

    if (GENERIC_SINGLE_WORD_KEYS.has(lowerSensitive)) {
      continue;
    }

    const tokens = tokenizeKey(sensitive);
    if (tokens.length === 1) {
      singleTokens.add(tokens[0]!);
    } else if (tokens.length > 1) {
      phraseSet.add(tokens.join('\0'));
      if (tokens.length < minPhraseLen) minPhraseLen = tokens.length;
      if (tokens.length > maxPhraseLen) maxPhraseLen = tokens.length;
    }
  }

  return {
    exactKeys,
    singleTokens,
    phraseSet,
    minPhraseLen,
    maxPhraseLen,
    cache: new Map<string, boolean>(),
  };
}

const DEFAULT_MATCHER = compileRedactionMatcher(DEFAULT_SENSITIVE_KEYS);
const MATCHER_CACHE = new WeakMap<
  readonly string[],
  CompiledRedactionMatcher
>();
MATCHER_CACHE.set(DEFAULT_SENSITIVE_KEYS, DEFAULT_MATCHER);

export function getRedactionMatcher(
  sensitiveKeys: readonly string[],
): CompiledRedactionMatcher {
  if (sensitiveKeys === DEFAULT_SENSITIVE_KEYS) {
    return DEFAULT_MATCHER;
  }
  let matcher = MATCHER_CACHE.get(sensitiveKeys);
  if (matcher === undefined) {
    matcher = compileRedactionMatcher(sensitiveKeys);
    MATCHER_CACHE.set(sensitiveKeys, matcher);
  }
  return matcher;
}

export function matchesCompiledRedaction(
  key: string,
  matcher: CompiledRedactionMatcher,
): boolean {
  if (!key || typeof key !== 'string') return false;

  if (matcher.exactKeys.has(key)) {
    return true;
  }

  const cached = matcher.cache.get(key);
  if (cached !== undefined) {
    return cached;
  }

  if (isSimpleLowerAscii(key)) {
    if (matcher.cache.size >= MAX_REDACT_CACHE) {
      matcher.cache.clear();
    }
    matcher.cache.set(key, false);
    return false;
  }

  let matched = false;
  const lowerKey = key.toLowerCase();
  if (matcher.exactKeys.has(lowerKey)) {
    matched = true;
  } else {
    const keyTokens = tokenizeKey(key);
    for (let i = 0; i < keyTokens.length; i++) {
      if (matcher.singleTokens.has(keyTokens[i]!)) {
        matched = true;
        break;
      }
    }

    if (
      !matched &&
      matcher.maxPhraseLen >= 2 &&
      keyTokens.length >= matcher.minPhraseLen
    ) {
      const maxLen = Math.min(keyTokens.length, matcher.maxPhraseLen);
      outer: for (let len = matcher.minPhraseLen; len <= maxLen; len++) {
        for (let start = 0; start <= keyTokens.length - len; start++) {
          let joined = keyTokens[start]!;
          for (let j = 1; j < len; j++) {
            joined += '\0' + keyTokens[start + j]!;
          }
          if (matcher.phraseSet.has(joined)) {
            matched = true;
            break outer;
          }
        }
      }
    }
  }

  if (matcher.cache.size >= MAX_REDACT_CACHE) {
    matcher.cache.clear();
  }
  matcher.cache.set(key, matched);
  return matched;
}

export function shouldRedact(key: string, sensitiveKeys: string[]): boolean {
  if (!key || typeof key !== 'string') return false;
  return matchesCompiledRedaction(key, getRedactionMatcher(sensitiveKeys));
}

function hasEnoughDigitsForPattern(value: string): boolean {
  if (value.length < 11) return false;
  let digits = 0;
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i);
    if (c >= 48 && c <= 57) {
      digits++;
      if (digits >= 9) return true;
    }
  }
  return false;
}

export function redactSensitiveValues(value: string): string {
  if (!hasEnoughDigitsForPattern(value)) return value;
  let result = value;
  for (const pattern of SENSITIVE_VALUE_PATTERNS) {
    pattern.lastIndex = 0;
    result = result.replace(pattern, REDACTED_PLACEHOLDER);
  }
  return result;
}

export function containsSensitivePattern(value: string): boolean {
  if (!hasEnoughDigitsForPattern(value)) return false;
  for (const pattern of SENSITIVE_VALUE_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(value)) {
      return true;
    }
  }
  return false;
}

export function mergeSensitiveKeys(customKeys: string[] = []): string[] {
  if (customKeys.length === 0) {
    return DEFAULT_SENSITIVE_KEYS as string[];
  }
  const merged = new Set([...DEFAULT_SENSITIVE_KEYS, ...customKeys]);
  return Array.from(merged);
}

export function sanitizeContext(context: string): string {
  if (!context || typeof context !== 'string') return 'unknown';
  // oxlint-disable-next-line eslint/no-control-regex -- C0 + DEL, intentional for log injection hardening
  return context.replace(/[\r\n\t\x00-\x1F\x7F]/g, '_');
}
