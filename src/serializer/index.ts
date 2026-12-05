/**
 * Serialization module
 * Safe serialization with redaction, circular reference handling, and special type support
 */

export { createSerializationOptions, safeSerialize } from './serialize.js';

export { isError, serializeError } from './error.js';

export {
  type CompiledRedactionMatcher,
  DEFAULT_SENSITIVE_KEYS,
  REDACTED_PLACEHOLDER,
  containsSensitivePattern,
  getRedactionMatcher,
  mergeSensitiveKeys,
  redactSensitiveValues,
  sanitizeContext,
  shouldRedact,
} from './redaction.js';
