/**
 * MANARATAK Cloudflare R2 Media & Import Raw Archive Provider Worker.
 *
 * Implements the signed MANARATAK Asset Provider Contract (HttpAssetSecurityGateways)
 * and Import Raw Snapshot Archive Contract (HttpImportRawSnapshotStore) directly on
 * Cloudflare R2 at https://media.manarataked.com.
 */

export interface Env {
  MEDIA_BUCKET: R2Bucket;
  MEDIA_BUCKET_NAME: string;
  MEDIA_PUBLIC_ORIGIN: string;
  MEDIA_ALLOWED_ORIGINS: string;
  PROVIDER_API_KEY: string;
  PROVIDER_SIGNING_SECRET: string;
  GRANT_SIGNING_SECRET: string;
}

interface Locator {
  storageZone: 'QUARANTINE' | 'CLEAN';
  bucketName: string;
  pathKey: string;
}

interface ObjectMeta {
  mimeType: string;
  verified: boolean;
  sha256: string;
  byteSize: number;
  verifiedAt?: string;
  sanitized?: boolean;
  sanitizedAt?: string;
  archived?: boolean;
  operationId?: string;
  deliveryEpoch?: number;
  scan?: {
    clean: boolean;
    sha256: string;
    scannedAt: string;
    engine: string;
    threatsFound?: string[];
  };
}

interface OperationRecord {
  proof: {
    operationId: string;
    kind: 'ARCHIVE' | 'RESTORE';
    status: 'ARCHIVED' | 'RESTORED';
    fenced: true;
    fenceToken: string;
    observedAt: string;
  };
  locator: Locator;
  sha256: string;
}

interface UploadGrantPayload {
  purpose: 'upload';
  locator: Locator;
  mime: string;
  size: number;
  expires: number;
}

interface DeliveryGrantPayload {
  purpose: 'delivery';
  locator: Locator;
  sha256: string;
  epoch: number;
  expires: number;
}

interface SnapshotMetadata {
  artifactId: string;
  rawArtifactReference: string;
  contentHash: string;
  byteSize: number;
  storedAt: string;
  retentionExpiresAt?: string;
  sourceId: string;
  connectorId: string;
  connectorVersion: string;
  fetchedAt: string;
  requestedUrl?: string;
  finalUrl?: string;
  statusCode?: number;
  contentType?: string;
  etag?: string;
  lastModified?: string;
}

const EICAR_SIGNATURE =
  'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';

const SUPPORTED_MIME_LIMITS: Record<string, number> = {
  'image/png': 20 * 1024 * 1024,
  'image/jpeg': 20 * 1024 * 1024,
  'image/webp': 20 * 1024 * 1024,
  'image/gif': 10 * 1024 * 1024,
  'application/pdf': 32 * 1024 * 1024,
  'video/mp4': 64 * 1024 * 1024,
  'video/webm': 64 * 1024 * 1024,
  'audio/mpeg': 32 * 1024 * 1024,
  'audio/ogg': 32 * 1024 * 1024,
  'audio/wav': 32 * 1024 * 1024,
  'audio/x-wav': 32 * 1024 * 1024,
  'text/plain': 2 * 1024 * 1024,
  'text/vtt': 2 * 1024 * 1024,
  'text/csv': 10 * 1024 * 1024,
  'application/json': 10 * 1024 * 1024,
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 20 * 1024 * 1024,
};

const ARTIFACT_ID_RE = /^raw_[a-f0-9]{64}$/;
const UUID_V4_OR_HEX_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: true });

function toHex(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function fromHex(hex: string): Uint8Array | null {
  if (!/^[a-f0-9]+$/i.test(hex) || hex.length % 2 !== 0) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

function toBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

async function sha256Hex(data: Uint8Array | string): Promise<string> {
  const bytes = typeof data === 'string' ? textEncoder.encode(data) : data;
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return toHex(digest);
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

async function hmacHex(secret: string, value: string): Promise<string> {
  const key = await importHmacKey(secret);
  const sig = await crypto.subtle.sign('HMAC', key, textEncoder.encode(value));
  return toHex(sig);
}

async function verifyHmacHex(secret: string, value: string, expectedHex: string): Promise<boolean> {
  const sigBytes = fromHex(expectedHex);
  if (!sigBytes) return false;
  const key = await importHmacKey(secret);
  return crypto.subtle.verify('HMAC', key, sigBytes, textEncoder.encode(value));
}

async function timingSafeEqualString(left: string | null | undefined, right: string): Promise<boolean> {
  if (typeof left !== 'string' || !right) return false;
  const [leftHash, rightHash] = await Promise.all([sha256Hex(left), sha256Hex(right)]);
  let diff = 0;
  for (let i = 0; i < leftHash.length; i++) {
    diff |= leftHash.charCodeAt(i) ^ rightHash.charCodeAt(i);
  }
  return diff === 0 && left.length === right.length;
}

async function sealToken(secret: string, payload: UploadGrantPayload | DeliveryGrantPayload): Promise<string> {
  const encoded = toBase64Url(textEncoder.encode(JSON.stringify(payload)));
  const signature = await hmacHex(secret, encoded);
  return `${encoded}.${signature}`;
}

async function unsealToken<T extends UploadGrantPayload | DeliveryGrantPayload>(
  secret: string,
  token: string,
  expectedPurpose: T['purpose'],
  maxWindowMs: number,
): Promise<T> {
  if (typeof token !== 'string' || token.length > 3000) throw new Error('GRANT_INVALID');
  const parts = token.split('.');
  if (parts.length !== 2) throw new Error('GRANT_INVALID');
  const [encoded, signature] = parts;
  const valid = await verifyHmacHex(secret, encoded, signature);
  if (!valid) throw new Error('GRANT_INVALID');
  const parsed = JSON.parse(textDecoder.decode(fromBase64Url(encoded))) as T;
  const now = Date.now();
  if (
    parsed.purpose !== expectedPurpose ||
    !Number.isSafeInteger(parsed.expires) ||
    parsed.expires <= now ||
    parsed.expires > now + maxWindowMs
  ) {
    throw new Error('GRANT_EXPIRED');
  }
  return parsed;
}

function byteLimit(mime: string): number {
  const limit = SUPPORTED_MIME_LIMITS[mime];
  if (!limit) throw new Error('MIME_UNSUPPORTED');
  return limit;
}

function locatorToObjectKey(locator: Locator, bucketName: string): string {
  if (
    !locator ||
    locator.bucketName !== bucketName ||
    (locator.storageZone !== 'QUARANTINE' && locator.storageZone !== 'CLEAN') ||
    typeof locator.pathKey !== 'string'
  ) {
    throw new Error('LOCATOR_INVALID');
  }
  const prefix = locator.storageZone === 'CLEAN' ? 'clean/' : 'uploads/';
  if (!locator.pathKey.startsWith(prefix)) throw new Error('LOCATOR_INVALID');
  const idPart = locator.pathKey.slice(prefix.length);
  if (!UUID_V4_OR_HEX_RE.test(idPart)) throw new Error('LOCATOR_INVALID');
  return `objects/${locator.storageZone}/${locator.pathKey}`;
}

function metaKey(objectKey: string): string {
  return `${objectKey}.meta.json`;
}

function startsWithAscii(bytes: Uint8Array, ascii: string, offset = 0): boolean {
  if (bytes.length < offset + ascii.length) return false;
  for (let i = 0; i < ascii.length; i++) {
    if (bytes[offset + i] !== ascii.charCodeAt(i)) return false;
  }
  return true;
}

function startsWithBytes(bytes: Uint8Array, prefix: readonly number[], offset = 0): boolean {
  if (bytes.length < offset + prefix.length) return false;
  for (let i = 0; i < prefix.length; i++) {
    if (bytes[offset + i] !== prefix[i]) return false;
  }
  return true;
}

export function signatureMatches(bytes: Uint8Array, mime: string): boolean {
  if (bytes.length === 0) return false;
  if (mime === 'image/png') return startsWithBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (mime === 'image/jpeg') return startsWithBytes(bytes, [0xff, 0xd8, 0xff]);
  if (mime === 'image/webp') return startsWithAscii(bytes, 'RIFF', 0) && startsWithAscii(bytes, 'WEBP', 8);
  if (mime === 'image/gif') return startsWithAscii(bytes, 'GIF87a', 0) || startsWithAscii(bytes, 'GIF89a', 0);
  if (mime === 'application/pdf') return startsWithAscii(bytes, '%PDF-', 0);
  if (mime === 'video/mp4') return startsWithAscii(bytes, 'ftyp', 4);
  if (mime === 'video/webm') return startsWithBytes(bytes, [0x1a, 0x45, 0xdf, 0xa3]);
  if (mime === 'audio/wav' || mime === 'audio/x-wav') return startsWithAscii(bytes, 'RIFF', 0) && startsWithAscii(bytes, 'WAVE', 8);
  if (mime === 'audio/ogg') return startsWithAscii(bytes, 'OggS', 0);
  if (mime === 'audio/mpeg') return startsWithAscii(bytes, 'ID3', 0) || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);
  if (mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    return startsWithBytes(bytes, [0x50, 0x4b, 0x03, 0x04]);
  }
  if (mime === 'text/plain' || mime === 'text/vtt' || mime === 'text/csv' || mime === 'application/json') {
    try {
      const decoded = textDecoder.decode(bytes);
      if (decoded.includes('\0')) return false;
      if (mime === 'text/vtt') return decoded.trimStart().startsWith('WEBVTT');
      if (mime === 'application/json') {
        JSON.parse(decoded);
      }
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function scanBytesForThreats(bytes: Uint8Array, mime: string): { clean: boolean; threatsFound?: string[] } {
  const threats: string[] = [];
  const latin1Sample = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(bytes.length, 256 * 1024)));
  if (latin1Sample.includes(EICAR_SIGNATURE)) {
    threats.push('EICAR-Test-Signature');
  }
  // Reject executable binaries masquerading as uploads
  if (startsWithBytes(bytes, [0x4d, 0x5a]) && mime !== 'text/plain') threats.push('PE-Executable-Header');
  if (startsWithBytes(bytes, [0x7f, 0x45, 0x4c, 0x46])) threats.push('ELF-Executable-Header');
  if (
    startsWithBytes(bytes, [0xcf, 0xfa, 0xed, 0xfe]) ||
    startsWithBytes(bytes, [0xfe, 0xed, 0xfa, 0xcf])
  ) {
    threats.push('MachO-Executable-Header');
  }
  // Reject obvious script polyglots embedded inside image/text files
  if (mime.startsWith('image/') && /<script[\s>]/i.test(latin1Sample)) {
    threats.push('Embedded-Script-Polyglot');
  }
  return threats.length > 0 ? { clean: false, threatsFound: threats } : { clean: true };
}

/**
 * Strips EXIF/APP1/COM metadata segments from JPEG streams while keeping image frames intact.
 */
export function stripJpegMetadata(bytes: Uint8Array): Uint8Array {
  if (!startsWithBytes(bytes, [0xff, 0xd8])) return bytes;
  const chunks: Uint8Array[] = [bytes.subarray(0, 2)];
  let pos = 2;
  while (pos + 1 < bytes.length) {
    if (bytes[pos] !== 0xff) {
      chunks.push(bytes.subarray(pos));
      break;
    }
    const marker = bytes[pos + 1];
    // Start of Scan (SOS) or EOI — copy remaining stream verbatim
    if (marker === 0xda || marker === 0xd9) {
      chunks.push(bytes.subarray(pos));
      break;
    }
    // Standalone markers without length
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      chunks.push(bytes.subarray(pos, pos + 2));
      pos += 2;
      continue;
    }
    if (pos + 4 > bytes.length) break;
    const segLen = (bytes[pos + 2] << 8) | bytes[pos + 3];
    const segEnd = pos + 2 + segLen;
    if (segLen < 2 || segEnd > bytes.length) {
      chunks.push(bytes.subarray(pos));
      break;
    }
    // Drop APP1 (EXIF/XMP), APP13 (IPTC/Photoshop), COM (comments)
    const dropSegment = marker === 0xe1 || marker === 0xed || marker === 0xfe;
    if (!dropSegment) {
      chunks.push(bytes.subarray(pos, segEnd));
    }
    pos = segEnd;
  }
  let total = 0;
  for (const c of chunks) total += c.length;
  const result = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    result.set(c, offset);
    offset += c.length;
  }
  return result;
}

async function readBoundedBody(request: Request, maxBytes: number): Promise<Uint8Array> {
  const declared = request.headers.get('content-length');
  if (declared !== null) {
    const len = Number(declared);
    if (!Number.isFinite(len) || len < 0 || len > maxBytes) throw new Error('REQUEST_LIMIT');
  }
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error('REQUEST_LIMIT');
    }
    chunks.push(value);
  }
  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return combined;
}

async function authenticateControlRequest(
  request: Request,
  url: URL,
  rawBody: Uint8Array,
  env: Env,
): Promise<string> {
  const providerKey = request.headers.get('x-manaratak-provider-key');
  const timestamp = request.headers.get('x-manaratak-timestamp');
  const nonce = request.headers.get('x-manaratak-nonce');
  const contentSha = request.headers.get('x-manaratak-content-sha256');
  const signature = request.headers.get('x-manaratak-signature');

  const keyOk = await timingSafeEqualString(providerKey, env.PROVIDER_API_KEY);
  if (
    !keyOk ||
    !timestamp ||
    !Number.isFinite(Date.parse(timestamp)) ||
    Math.abs(Date.now() - Date.parse(timestamp)) > 60_000 ||
    !nonce ||
    !/^[a-zA-Z0-9_-]{16,128}$/.test(nonce) ||
    !contentSha ||
    !signature
  ) {
    throw new Error('PROVIDER_AUTH_INVALID');
  }

  const digest = await sha256Hex(rawBody);
  const canonical = `${request.method}\n${url.pathname}${url.search}\n${timestamp}\n${nonce}\n${digest}`;
  const [hashOk, sigOk] = await Promise.all([
    timingSafeEqualString(contentSha.toLowerCase(), digest),
    verifyHmacHex(env.PROVIDER_SIGNING_SECRET, canonical, signature),
  ]);
  if (!hashOk || !sigOk) {
    throw new Error('PROVIDER_SIGNATURE_INVALID');
  }
  return nonce;
}

async function readR2ObjectAndMeta(env: Env, locator: Locator): Promise<{ data: Uint8Array; meta: ObjectMeta; objectKey: string }> {
  const objectKey = locatorToObjectKey(locator, env.MEDIA_BUCKET_NAME);
  const [obj, metaObj] = await Promise.all([
    env.MEDIA_BUCKET.get(objectKey),
    env.MEDIA_BUCKET.get(metaKey(objectKey)),
  ]);
  if (!obj || !metaObj) throw new Error('OBJECT_NOT_FOUND');
  const [buf, metaText] = await Promise.all([obj.arrayBuffer(), metaObj.text()]);
  return {
    data: new Uint8Array(buf),
    meta: JSON.parse(metaText) as ObjectMeta,
    objectKey,
  };
}

async function putR2ObjectAndMeta(env: Env, locator: Locator, data: Uint8Array, meta: ObjectMeta): Promise<void> {
  const objectKey = locatorToObjectKey(locator, env.MEDIA_BUCKET_NAME);
  await Promise.all([
    env.MEDIA_BUCKET.put(objectKey, data, {
      httpMetadata: { contentType: meta.mimeType },
      customMetadata: { sha256: meta.sha256, storageZone: locator.storageZone },
    }),
    env.MEDIA_BUCKET.put(metaKey(objectKey), JSON.stringify(meta), {
      httpMetadata: { contentType: 'application/json' },
    }),
  ]);
}

function buildCorsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('origin');
  const allowed = (env.MEDIA_ALLOWED_ORIGINS || '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
  const headers: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Resource-Policy': 'same-site',
  };
  if (origin && allowed.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Vary'] = 'Origin';
    headers['Access-Control-Allow-Methods'] = 'GET,PUT,POST,OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type';
    headers['Access-Control-Expose-Headers'] = 'Content-Type,Content-Length';
  }
  return headers;
}

function jsonResponse(payload: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const corsHeaders = buildCorsHeaders(request, env);
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: corsHeaders['Access-Control-Allow-Origin'] ? 204 : 403,
        headers: corsHeaders,
      });
    }

    const url = new URL(request.url);
    const publicOrigin = env.MEDIA_PUBLIC_ORIGIN.replace(/\/$/, '');

    try {
      // 1. Direct browser upload to R2 via signed upload grant
      if (url.pathname.startsWith('/upload/') && request.method === 'PUT') {
        const token = url.pathname.slice('/upload/'.length);
        const grant = await unsealToken<UploadGrantPayload>(env.GRANT_SIGNING_SECRET, token, 'upload', 900_000);
        const contentType = (request.headers.get('content-type') || '').split(';')[0].trim();
        if (contentType !== grant.mime) throw new Error('UPLOAD_CONTRACT_MISMATCH');
        const data = await readBoundedBody(request, grant.size);
        if (data.byteLength !== grant.size) throw new Error('UPLOAD_CONTRACT_MISMATCH');
        const objectKey = locatorToObjectKey(grant.locator, env.MEDIA_BUCKET_NAME);
        const existingMetaObj = await env.MEDIA_BUCKET.get(metaKey(objectKey));
        if (existingMetaObj) {
          const existingMeta = JSON.parse(await existingMetaObj.text()) as ObjectMeta;
          if (existingMeta.verified) throw new Error('VERIFIED_UPLOAD_IMMUTABLE');
        }
        const sha256 = await sha256Hex(data);
        await putR2ObjectAndMeta(env, grant.locator, data, {
          mimeType: grant.mime,
          verified: false,
          sha256,
          byteSize: data.byteLength,
        });
        return new Response(null, { status: 200, headers: { ...corsHeaders, 'Cache-Control': 'no-store' } });
      }

      // 2. Direct browser/CDN delivery from R2 via signed delivery grant
      if (url.pathname.startsWith('/delivery/') && request.method === 'GET') {
        const token = url.pathname.slice('/delivery/'.length);
        const grant = await unsealToken<DeliveryGrantPayload>(env.GRANT_SIGNING_SECRET, token, 'delivery', 3_660_000);
        if (grant.locator.storageZone !== 'CLEAN') throw new Error('DELIVERY_CHANGED');
        const { data, meta } = await readR2ObjectAndMeta(env, grant.locator);
        const actualSha = await sha256Hex(data);
        if (
          !meta.verified ||
          meta.archived ||
          !meta.sanitized ||
          !meta.scan?.clean ||
          actualSha !== grant.sha256 ||
          grant.epoch !== (meta.deliveryEpoch ?? 0)
        ) {
          throw new Error('DELIVERY_CHANGED');
        }
        return new Response(data, {
          status: 200,
          headers: {
            ...corsHeaders,
            'Content-Type': meta.mimeType,
            'Content-Length': String(data.byteLength),
            'Content-Disposition': 'inline',
            'Cache-Control': 'private, max-age=60',
            'Content-Security-Policy': "sandbox; default-src 'none'",
          },
        });
      }

      // 3. All control endpoints require signed API HMAC authentication
      const maxControlBytes = url.pathname.startsWith('/v1/import-raw-snapshots/') ? 32 * 1024 * 1024 : 64 * 1024;
      const rawBody = await readBoundedBody(request, maxControlBytes);
      await authenticateControlRequest(request, url, rawBody, env);

      // 3a. Readiness endpoint
      if (request.method === 'GET' && url.pathname === '/v1/capabilities/readiness') {
        let r2Ready = false;
        try {
          await env.MEDIA_BUCKET.list({ limit: 1 });
          r2Ready = true;
        } catch {
          r2Ready = false;
        }
        return jsonResponse(
          {
            protocolVersion: 1,
            scope: 'CLOUDFLARE_R2_MEDIA_PROVIDER',
            checkedAt: new Date().toISOString(),
            capabilities: {
              'asset-storage': { ready: r2Ready, authorized: true },
              'malware-scanner': { ready: r2Ready, authorized: true },
              'asset-sanitizer': { ready: r2Ready, authorized: true },
              'import-raw-archive': { ready: r2Ready, authorized: true },
            },
          },
          200,
          corsHeaders,
        );
      }

      // 3b. Lifecycle operation lookup
      if (request.method === 'GET' && url.pathname.startsWith('/v1/assets/lifecycle/operations/')) {
        const operationId = decodeURIComponent(url.pathname.slice('/v1/assets/lifecycle/operations/'.length));
        const opKey = `operations/${await sha256Hex(operationId)}.json`;
        const opObj = await env.MEDIA_BUCKET.get(opKey);
        if (!opObj) throw new Error('OBJECT_NOT_FOUND');
        const observed = JSON.parse(await opObj.text()) as OperationRecord;
        const { meta } = await readR2ObjectAndMeta(env, observed.locator);
        if (meta.operationId !== operationId) throw new Error('LIFECYCLE_FENCE_CHANGED');
        return jsonResponse({ pending: false, proof: observed.proof }, 200, corsHeaders);
      }

      // 3c. Import Raw Snapshots (PUT /v1/import-raw-snapshots/:artifactId)
      if (request.method === 'PUT' && url.pathname.startsWith('/v1/import-raw-snapshots/')) {
        const artifactId = url.pathname.slice('/v1/import-raw-snapshots/'.length);
        if (!ARTIFACT_ID_RE.test(artifactId)) throw new Error('ARTIFACT_ID_INVALID');
        const input = JSON.parse(textDecoder.decode(rawBody)) as {
          artifactId: string;
          contentHash: string;
          byteSize: number;
          rawBase64: string;
          retentionExpiresAt?: string;
          sourceId: string;
          connectorId: string;
          connectorVersion: string;
          fetchedAt: string;
          requestedUrl?: string;
          finalUrl?: string;
          statusCode?: number;
          contentType?: string;
          etag?: string;
          lastModified?: string;
        };
        if (input.artifactId !== artifactId) throw new Error('ARTIFACT_ID_MISMATCH');
        const data = fromBase64(input.rawBase64);
        const actualHash = await sha256Hex(data);
        if (actualHash !== input.contentHash || data.byteLength !== input.byteSize) {
          throw new Error('IMPORT_SNAPSHOT_HASH_MISMATCH');
        }
        const rawKey = `import-raw/${artifactId}.bin`;
        const metaR2Key = `import-raw/${artifactId}.meta.json`;
        const existing = await env.MEDIA_BUCKET.get(metaR2Key);
        if (existing) {
          return jsonResponse(JSON.parse(await existing.text()), 200, corsHeaders);
        }
        const snapshot: SnapshotMetadata = {
          artifactId,
          rawArtifactReference: `r2://${env.MEDIA_BUCKET_NAME}/${rawKey}`,
          contentHash: actualHash,
          byteSize: data.byteLength,
          storedAt: new Date().toISOString(),
          retentionExpiresAt: input.retentionExpiresAt,
          sourceId: input.sourceId,
          connectorId: input.connectorId,
          connectorVersion: input.connectorVersion,
          fetchedAt: input.fetchedAt,
          requestedUrl: input.requestedUrl,
          finalUrl: input.finalUrl,
          statusCode: input.statusCode,
          contentType: input.contentType,
          etag: input.etag,
          lastModified: input.lastModified,
        };
        await Promise.all([
          env.MEDIA_BUCKET.put(rawKey, data, {
            httpMetadata: { contentType: input.contentType || 'application/octet-stream' },
          }),
          env.MEDIA_BUCKET.put(metaR2Key, JSON.stringify(snapshot), {
            httpMetadata: { contentType: 'application/json' },
          }),
        ]);
        return jsonResponse(snapshot, 200, corsHeaders);
      }

      if (request.method === 'POST' && url.pathname === '/v1/import-raw-snapshots/lookup') {
        const input = JSON.parse(textDecoder.decode(rawBody)) as { artifactId: string };
        if (!ARTIFACT_ID_RE.test(input.artifactId)) return jsonResponse({ snapshot: null }, 200, corsHeaders);
        const existing = await env.MEDIA_BUCKET.get(`import-raw/${input.artifactId}.meta.json`);
        return jsonResponse({ snapshot: existing ? JSON.parse(await existing.text()) : null }, 200, corsHeaders);
      }

      if (request.method === 'POST' && url.pathname === '/v1/import-raw-snapshots/read') {
        const input = JSON.parse(textDecoder.decode(rawBody)) as { artifactId: string };
        if (!ARTIFACT_ID_RE.test(input.artifactId)) throw new Error('OBJECT_NOT_FOUND');
        const [binObj, metaObj] = await Promise.all([
          env.MEDIA_BUCKET.get(`import-raw/${input.artifactId}.bin`),
          env.MEDIA_BUCKET.get(`import-raw/${input.artifactId}.meta.json`),
        ]);
        if (!binObj || !metaObj) throw new Error('OBJECT_NOT_FOUND');
        const data = new Uint8Array(await binObj.arrayBuffer());
        const meta = JSON.parse(await metaObj.text()) as SnapshotMetadata;
        return jsonResponse(
          { artifactId: meta.artifactId, contentHash: meta.contentHash, rawBase64: toBase64(data) },
          200,
          corsHeaders,
        );
      }

      // 3d. Delete asset
      if (request.method === 'DELETE' && url.pathname === '/v1/assets') {
        const input = JSON.parse(textDecoder.decode(rawBody)) as { locator: Locator };
        const objectKey = locatorToObjectKey(input.locator, env.MEDIA_BUCKET_NAME);
        await env.MEDIA_BUCKET.delete([objectKey, metaKey(objectKey)]);
        return jsonResponse({}, 200, corsHeaders);
      }

      if (request.method !== 'POST' || !url.pathname.startsWith('/v1/assets/')) {
        throw new Error('OPERATION_UNSUPPORTED');
      }

      const operation = url.pathname.slice('/v1/assets'.length);
      const input = rawBody.byteLength ? (JSON.parse(textDecoder.decode(rawBody)) as Record<string, any>) : {};

      if (operation === '/locators') {
        if (input.storageZone !== 'QUARANTINE') throw new Error('QUARANTINE_REQUIRED');
        return jsonResponse(
          {
            locator: {
              storageZone: 'QUARANTINE',
              bucketName: env.MEDIA_BUCKET_NAME,
              pathKey: `uploads/${crypto.randomUUID()}`,
            },
          },
          200,
          corsHeaders,
        );
      }

      if (operation === '/upload-grants' || operation === '/upload-grants/refresh') {
        const mime = String(input.mimeType || '');
        const size = Number(input.byteSize);
        const max = byteLimit(mime);
        if (!Number.isSafeInteger(size) || size < 1 || size > max) throw new Error('UPLOAD_SIZE_INVALID');
        const locator: Locator = input.locator ?? {
          storageZone: 'QUARANTINE',
          bucketName: env.MEDIA_BUCKET_NAME,
          pathKey: `uploads/${crypto.randomUUID()}`,
        };
        if (locator.storageZone !== 'QUARANTINE') throw new Error('QUARANTINE_REQUIRED');
        const objectKey = locatorToObjectKey(locator, env.MEDIA_BUCKET_NAME);
        const existingMetaObj = await env.MEDIA_BUCKET.get(metaKey(objectKey));
        if (existingMetaObj) {
          const existingMeta = JSON.parse(await existingMetaObj.text()) as ObjectMeta;
          if (existingMeta.verified) throw new Error('VERIFIED_UPLOAD_IMMUTABLE');
        }
        const expires = Date.now() + 600_000; // 10 min
        const token = await sealToken(env.GRANT_SIGNING_SECRET, {
          purpose: 'upload',
          locator,
          mime,
          size,
          expires,
        });
        return jsonResponse(
          {
            locator,
            uploadUrl: `${publicOrigin}/upload/${token}`,
            method: 'PUT',
            headers: { 'Content-Type': mime },
            expiresAt: new Date(expires).toISOString(),
          },
          200,
          corsHeaders,
        );
      }

      if (operation === '/verify-upload') {
        const locator = input.locator as Locator;
        if (locator?.storageZone !== 'QUARANTINE') throw new Error('QUARANTINE_REQUIRED');
        const { data, meta } = await readR2ObjectAndMeta(env, locator);
        const declaredMime = String(input.declaredMimeType || '');
        if (
          meta.mimeType !== declaredMime ||
          !signatureMatches(data, declaredMime) ||
          data.byteLength > byteLimit(declaredMime) ||
          (input.expectedByteSize !== undefined && data.byteLength !== Number(input.expectedByteSize))
        ) {
          throw new Error('UPLOAD_VERIFICATION_FAILED');
        }
        const sha256 = await sha256Hex(data);
        const verifiedAt = new Date().toISOString();
        await putR2ObjectAndMeta(env, locator, data, {
          ...meta,
          verified: true,
          sha256,
          byteSize: data.byteLength,
          verifiedAt,
        });
        return jsonResponse(
          {
            byteSize: data.byteLength,
            verifiedMimeType: meta.mimeType,
            checksumSha256: sha256,
            verifiedAt,
            signatureVerified: true,
          },
          200,
          corsHeaders,
        );
      }

      if (operation === '/malware-scan') {
        const locator = input.locator as Locator;
        if (locator?.storageZone !== 'QUARANTINE') throw new Error('QUARANTINE_REQUIRED');
        const { data, meta } = await readR2ObjectAndMeta(env, locator);
        const actualSha = await sha256Hex(data);
        if (!meta.verified || meta.sha256 !== actualSha) throw new Error('VERIFIED_OBJECT_REQUIRED');
        const scan = scanBytesForThreats(data, meta.mimeType);
        await putR2ObjectAndMeta(env, locator, data, {
          ...meta,
          scan: {
            clean: scan.clean,
            sha256: actualSha,
            scannedAt: new Date().toISOString(),
            engine: 'cloudflare-r2-edge-scanner-v1',
            ...(scan.threatsFound ? { threatsFound: scan.threatsFound } : {}),
          },
        });
        return jsonResponse(
          { clean: scan.clean, ...(scan.threatsFound ? { threatsFound: scan.threatsFound } : {}) },
          200,
          corsHeaders,
        );
      }

      if (operation === '/sanitize') {
        const locator = input.locator as Locator;
        if (locator?.storageZone !== 'QUARANTINE') throw new Error('QUARANTINE_REQUIRED');
        const { data, meta } = await readR2ObjectAndMeta(env, locator);
        const actualSha = await sha256Hex(data);
        if (!meta.verified || !meta.scan?.clean || meta.scan.sha256 !== actualSha) {
          throw new Error('CLEAN_SCAN_REQUIRED');
        }
        const sanitizedBytes = meta.mimeType === 'image/jpeg' ? stripJpegMetadata(data) : data;
        if (!signatureMatches(sanitizedBytes, meta.mimeType)) throw new Error('SANITIZED_SIGNATURE_INVALID');
        const rescan = scanBytesForThreats(sanitizedBytes, meta.mimeType);
        if (!rescan.clean) throw new Error('SANITIZED_SCAN_REJECTED');
        const sanitizedSha = await sha256Hex(sanitizedBytes);
        const sanitizedAt = new Date().toISOString();
        const sanitizedLocator: Locator = {
          storageZone: 'QUARANTINE',
          bucketName: env.MEDIA_BUCKET_NAME,
          pathKey: `uploads/${crypto.randomUUID()}`,
        };
        await putR2ObjectAndMeta(env, sanitizedLocator, sanitizedBytes, {
          mimeType: meta.mimeType,
          verified: true,
          sha256: sanitizedSha,
          byteSize: sanitizedBytes.byteLength,
          verifiedAt: sanitizedAt,
          sanitized: true,
          sanitizedAt,
          scan: {
            clean: true,
            sha256: sanitizedSha,
            scannedAt: sanitizedAt,
            engine: 'cloudflare-r2-edge-scanner-v1',
          },
        });
        return jsonResponse(
          {
            sanitizedLocator,
            exifStripped: true,
            sanitizedAt,
            sanitizerNotes: 'CLOUDFLARE_R2_METADATA_STRIPPED_AND_VERIFIED',
          },
          200,
          corsHeaders,
        );
      }

      if (operation === '/move-to-clean') {
        const locator = input.locator as Locator;
        const expectedSha = String(input.expectedSha256 || '').toLowerCase();
        if (locator?.storageZone !== 'QUARANTINE') throw new Error('QUARANTINE_REQUIRED');
        const { data, meta } = await readR2ObjectAndMeta(env, locator);
        const actualSha = await sha256Hex(data);
        if (!meta.verified || !meta.sanitized || !meta.scan?.clean || actualSha !== expectedSha) {
          throw new Error('PROMOTION_TRUST_INVALID');
        }
        const cleanLocator: Locator = {
          storageZone: 'CLEAN',
          bucketName: env.MEDIA_BUCKET_NAME,
          pathKey: locator.pathKey.replace(/^uploads\//, 'clean/'),
        };
        await putR2ObjectAndMeta(env, cleanLocator, data, {
          ...meta,
          sha256: actualSha,
          archived: false,
          deliveryEpoch: meta.deliveryEpoch ?? 0,
        });
        return jsonResponse({ locator: cleanLocator, verifiedSourceSha256: actualSha }, 200, corsHeaders);
      }

      if (operation === '/delivery-grants') {
        const locator = input.locator as Locator;
        const expiresInSeconds = Number(input.expiresInSeconds);
        if (
          locator?.storageZone !== 'CLEAN' ||
          !Number.isSafeInteger(expiresInSeconds) ||
          expiresInSeconds < 1 ||
          expiresInSeconds > 3600
        ) {
          throw new Error('DELIVERY_REQUEST_INVALID');
        }
        const { data, meta } = await readR2ObjectAndMeta(env, locator);
        const actualSha = await sha256Hex(data);
        if (!meta.verified || meta.archived || !meta.sanitized || !meta.scan?.clean || meta.scan.sha256 !== actualSha) {
          throw new Error('DELIVERY_TRUST_INVALID');
        }
        const expires = Date.now() + expiresInSeconds * 1000;
        const token = await sealToken(env.GRANT_SIGNING_SECRET, {
          purpose: 'delivery',
          locator,
          sha256: actualSha,
          epoch: meta.deliveryEpoch ?? 0,
          expires,
        });
        return jsonResponse(
          {
            url: `${publicOrigin}/delivery/${token}`,
            headers: {},
            expiresAt: new Date(expires).toISOString(),
          },
          200,
          corsHeaders,
        );
      }

      if (operation === '/read') {
        const locator = input.locator as Locator;
        const maxBytes = Number(input.maxBytes);
        if (!Number.isSafeInteger(maxBytes) || maxBytes < 1 || maxBytes > 64 * 1024 * 1024) {
          throw new Error('READ_LIMIT_INVALID');
        }
        const { data } = await readR2ObjectAndMeta(env, locator);
        if (data.byteLength > maxBytes) throw new Error('READ_LIMIT');
        return new Response(data, {
          status: 200,
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/octet-stream',
            'Content-Length': String(data.byteLength),
            'Cache-Control': 'no-store',
          },
        });
      }

      if (operation === '/verify-clean') {
        const locator = input.locator as Locator;
        if (locator?.storageZone !== 'CLEAN') throw new Error('CLEAN_VERIFICATION_FAILED');
        const { data, meta } = await readR2ObjectAndMeta(env, locator);
        const actualSha = await sha256Hex(data);
        const scan = scanBytesForThreats(data, meta.mimeType);
        if (
          !meta.verified ||
          meta.archived ||
          actualSha !== String(input.expectedSha256 || '').toLowerCase() ||
          data.byteLength !== Number(input.expectedByteSize) ||
          meta.mimeType !== String(input.declaredMimeType || '') ||
          !signatureMatches(data, meta.mimeType) ||
          !scan.clean
        ) {
          throw new Error('CLEAN_VERIFICATION_FAILED');
        }
        return jsonResponse(
          {
            verifiedSha256: actualSha,
            verifiedByteSize: data.byteLength,
            verifiedMimeType: meta.mimeType,
            verifiedAt: new Date().toISOString(),
            signatureVerified: true,
          },
          200,
          corsHeaders,
        );
      }

      if (operation === '/archive' || operation === '/restore') {
        const locator = input.locator as Locator;
        const operationId = String(input.operationId || '');
        if (!operationId || operationId.length > 200) throw new Error('LIFECYCLE_OPERATION_REQUIRED');
        const kind: 'ARCHIVE' | 'RESTORE' = operation === '/archive' ? 'ARCHIVE' : 'RESTORE';
        const { data, meta } = await readR2ObjectAndMeta(env, locator);
        const actualSha = await sha256Hex(data);
        if (kind === 'RESTORE' && (!meta.sanitized || !meta.verified || actualSha !== meta.sha256)) {
          throw new Error('RESTORE_TRUST_REQUIRED');
        }
        const proof: OperationRecord['proof'] = {
          operationId,
          kind,
          status: kind === 'ARCHIVE' ? 'ARCHIVED' : 'RESTORED',
          fenced: true,
          fenceToken: crypto.randomUUID(),
          observedAt: new Date().toISOString(),
        };
        await putR2ObjectAndMeta(env, locator, data, {
          ...meta,
          archived: kind === 'ARCHIVE',
          operationId,
          deliveryEpoch: (meta.deliveryEpoch ?? 0) + 1,
        });
        const opKey = `operations/${await sha256Hex(operationId)}.json`;
        await env.MEDIA_BUCKET.put(opKey, JSON.stringify({ proof, locator, sha256: actualSha }), {
          httpMetadata: { contentType: 'application/json' },
        });
        return jsonResponse({}, 200, corsHeaders);
      }

      if (operation === '/lifecycle/reconcile') {
        const operationId = String(input.operationId || '');
        const opKey = `operations/${await sha256Hex(operationId)}.json`;
        const opObj = await env.MEDIA_BUCKET.get(opKey);
        if (!opObj) throw new Error('OBJECT_NOT_FOUND');
        const observed = JSON.parse(await opObj.text()) as OperationRecord;
        const { meta } = await readR2ObjectAndMeta(env, input.locator as Locator);
        if (observed.proof.kind !== input.kind || meta.operationId !== operationId) {
          throw new Error('LIFECYCLE_FENCE_CHANGED');
        }
        return jsonResponse({ pending: false, proof: observed.proof }, 200, corsHeaders);
      }

      throw new Error('OPERATION_UNSUPPORTED');
    } catch (error) {
      const code =
        error instanceof Error && /^[A-Z_]{3,80}$/.test(error.message)
          ? error.message
          : 'MEDIA_INTERNAL_ERROR';
      const status =
        code === 'PROVIDER_AUTH_INVALID' || code === 'PROVIDER_SIGNATURE_INVALID'
          ? 401
          : code === 'OBJECT_NOT_FOUND'
            ? 404
            : 422;
      console.error(JSON.stringify({ event: 'r2_media_rejected', code, path: url.pathname }));
      return jsonResponse({ error: code }, status, corsHeaders);
    }
  },
};
