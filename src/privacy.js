const SENSITIVE = '(?:api[_-]?key|(?:access|refresh|id|session)[_-]?token|token|client[_-]?secret|private[_-]?key|secret|password|(?:proxy[_-]?)?authorization|(?:set[_-]?)?cookie|credential|signature)';
// Branches inside the quoted group are strictly disjoint (\ vs non-\), preventing ReDoS backtracking.
const quoted = new RegExp(`(["']?\\b${SENSITIVE}["']?\\s*[:=]\\s*)(["'])(?:\\\\[^\\r\\n]|(?!\\2)[^\\\\\\r\\n])*\\2`, 'gi');
// Skip already-redacted values so earlier precise redactions keep surrounding diagnostics.
const credentials = new RegExp(`(["']?\\b${SENSITIVE}["']?\\s*[:=]\\s*)(?!\\[redacted\\])[^\\r\\n]*`, 'gi');

/** Bounded metadata redaction shared by collection and durable record validation. */
export function redact(value, max = 256) {
  if (typeof value !== 'string') return '';
  return value.slice(0, 4096)
    .replace(/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z0-9 ]*PRIVATE KEY-----|$)/g, '[redacted private key]')
    .replace(/((?:https?|socks5h?):\/\/)([^:@\s/"'<>?#]+):([^@\s/"'<>?#]+)@/gi, '$1$2:[redacted]@')
    .replace(quoted, '$1[redacted]')
    .replace(/\b(Bearer|Basic)\s+[^\s"'<>]+/gi, '$1 [redacted]')
    .replace(/\bsk-[A-Za-z0-9_-]{8,}/g, '[redacted]')
    .replace(/([?&](?:token|key|code|auth|credential)=)[^&\s"'<>]+/gi, '$1[redacted]')
    // Unquoted secrets have ambiguous boundaries: discard the rest of that line.
    .replace(credentials, '$1[redacted]')
    .slice(0, max);
}
