/**
 * hmac.ts — HMAC-SHA256 in plain TypeScript, with no Node built-ins.
 *
 * integrity.ts seals saves and signs leaderboard submissions with it, so the
 * same code runs in Node (the IDE plugins) and in a browser page (the phone
 * app). It is synchronous, unlike Web Crypto. The output is pinned against
 * Node's crypto by packages/core/fixtures/integrity-vector.json and
 * vscode/tests/unit/integrity.test.ts.
 */
/** SHA-256 of some bytes. */
export declare function sha256(data: Uint8Array): Uint8Array;
/** Hex HMAC-SHA256 of a UTF-8 message under a UTF-8 key (same as Node's createHmac). */
export declare function hmacSha256Hex(key: string, message: string): string;
/** Compare two strings in time that depends only on their length. */
export declare function constantTimeEquals(a: string, b: string): boolean;
//# sourceMappingURL=hmac.d.ts.map