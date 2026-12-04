import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../src/index.ts';
import {
  HttpAssetStorageGateway,
  HttpAssetMalwareScannerGateway,
  HttpAssetSanitizationGateway,
  HttpImportRawSnapshotStore,
} from '../../../packages/infrastructure/src/index.ts';
import { AssetStorageZone } from '../../../packages/domain/src/index.ts';

function createMockR2Bucket() {
  const store = new Map();
  return {
    async list({ limit } = {}) {
      const keys = Array.from(store.keys()).slice(0, limit ?? 100);
      return { objects: keys.map((key) => ({ key })), truncated: false };
    },
    async get(key) {
      const entry = store.get(key);
      if (!entry) return null;
      return {
        async arrayBuffer() {
          return entry.data.buffer.slice(entry.data.byteOffset, entry.data.byteOffset + entry.data.byteLength);
        },
        async text() {
          return new TextDecoder().decode(entry.data);
        },
      };
    },
    async put(key, value) {
      const bytes =
        value instanceof Uint8Array
          ? new Uint8Array(value)
          : typeof value === 'string'
            ? new TextEncoder().encode(value)
            : new Uint8Array(value);
      store.set(key, { data: bytes });
    },
    async delete(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) store.delete(k);
    },
  };
}

function createHarness() {
  const env = {
    MEDIA_BUCKET: createMockR2Bucket(),
    MEDIA_BUCKET_NAME: 'manaratak-media',
    MEDIA_PUBLIC_ORIGIN: 'https://media.manarataked.com',
    MEDIA_ALLOWED_ORIGINS: 'https://manarataked.com,https://admin.manarataked.com',
    PROVIDER_API_KEY: 'test-r2-provider-api-key-0123456789abcdef',
    PROVIDER_SIGNING_SECRET: 'test-r2-provider-signing-secret-0123456789abcdef0123456789',
    GRANT_SIGNING_SECRET: 'test-r2-grant-signing-secret-0123456789abcdef0123456789',
  };

  const fetchImpl = async (input, init) => {
    const req = new Request(input instanceof URL ? input.toString() : input, init);
    return worker.fetch(req, env);
  };

  const opts = {
    baseUrl: 'https://media.manarataked.com',
    apiKey: env.PROVIDER_API_KEY,
    signingSecret: env.PROVIDER_SIGNING_SECRET,
    fetchImpl,
  };

  return {
    env,
    fetchImpl,
    storage: new HttpAssetStorageGateway(opts),
    scanner: new HttpAssetMalwareScannerGateway(opts),
    sanitizer: new HttpAssetSanitizationGateway(opts),
    rawArchive: new HttpImportRawSnapshotStore({ ...opts, retentionDays: 365 }),
  };
}

// Valid 1x1 PNG bytes
const VALID_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
  0xde, 0x00, 0x00, 0x00, 0x0c, 0x49, 0x44, 0x41,
  0x54, 0x08, 0xd7, 0x63, 0xf8, 0xcf, 0xc0, 0x00,
  0x00, 0x03, 0x01, 0x01, 0x00, 0x18, 0xdd, 0x8d,
  0xb0, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e,
  0x44, 0xae, 0x42, 0x60, 0x82,
]);

test('full signed R2 asset lifecycle passes HttpAssetSecurityGateways contract', async () => {
  const { storage, scanner, sanitizer, fetchImpl } = createHarness();

  // 1. Readiness across all 3 asset capabilities
  const [r1, r2, r3] = await Promise.all([
    storage.checkReadiness(),
    scanner.checkReadiness(),
    sanitizer.checkReadiness(),
  ]);
  assert.equal(r1.status, 'UP');
  assert.equal(r2.status, 'UP');
  assert.equal(r3.status, 'UP');

  // 2. Upload grant + direct browser PUT
  const uploadGrant = await storage.generateUploadGrant(AssetStorageZone.QUARANTINE, {
    assetId: 'asset-test-1',
    originalFilename: 'logo.png',
    mimeType: 'image/png',
    byteSize: VALID_PNG.byteLength,
  });
  assert.ok(uploadGrant.uploadUrl.startsWith('https://media.manarataked.com/upload/'));

  const putRes = await fetchImpl(uploadGrant.uploadUrl, {
    method: uploadGrant.method,
    headers: { ...uploadGrant.headers, Origin: 'https://admin.manarataked.com' },
    body: VALID_PNG,
  });
  assert.equal(putRes.status, 200);
  assert.equal(putRes.headers.get('access-control-allow-origin'), 'https://admin.manarataked.com');

  // 3. Verify uploaded object
  const verified = await storage.verifyUploadedObject(uploadGrant.locator, {
    expectedByteSize: VALID_PNG.byteLength,
    declaredMimeType: 'image/png',
  });
  assert.equal(verified.signatureVerified, true);
  assert.equal(verified.byteSize, VALID_PNG.byteLength);

  // 4. Malware scan
  const scanRes = await scanner.scan(uploadGrant.locator);
  assert.equal(scanRes.clean, true);

  // 5. Sanitize
  const sanRes = await sanitizer.sanitize(uploadGrant.locator);
  assert.equal(sanRes.metadata.exifStripped, true);

  // 6. Promote to CLEAN zone
  const cleanLocator = await storage.moveToCleanZone(sanRes.sanitizedLocator, verified.checksumSha256);
  assert.equal(cleanLocator.storageZone, AssetStorageZone.CLEAN);

  // 7. Signed delivery grant + browser GET
  const delivery = await storage.generateDeliveryGrant(cleanLocator, 120);
  const getRes = await fetchImpl(delivery.url, {
    method: 'GET',
    headers: { Origin: 'https://manarataked.com' },
  });
  assert.equal(getRes.status, 200);
  assert.equal(getRes.headers.get('content-type'), 'image/png');
  assert.equal(getRes.headers.get('access-control-allow-origin'), 'https://manarataked.com');
  const downloaded = new Uint8Array(await getRes.arrayBuffer());
  assert.deepEqual(downloaded, VALID_PNG);

  // 8. Archive + reconcile + restore + verify-clean + delete
  await storage.archive(cleanLocator, 'op-archive-1');
  const archProof = await storage.reconcileLifecycleOperation(cleanLocator, {
    operationId: 'op-archive-1',
    kind: 'ARCHIVE',
    expectedSha256: verified.checksumSha256,
  });
  assert.equal(archProof?.status, 'ARCHIVED');

  // Old delivery grant must now be rejected because object is archived & epoch incremented
  const revokedRes = await fetchImpl(delivery.url, { method: 'GET' });
  assert.equal(revokedRes.status, 422);

  await storage.restore(cleanLocator, 'op-restore-1');
  await storage.verifyRestoredObject(cleanLocator, {
    expectedSha256: verified.checksumSha256,
    expectedByteSize: VALID_PNG.byteLength,
    declaredMimeType: 'image/png',
  });
  await storage.delete(cleanLocator);
});

test('EICAR malware test payload is rejected by scanner', async () => {
  const { storage, scanner, fetchImpl } = createHarness();
  const eicarBytes = new TextEncoder().encode(
    'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*',
  );
  const grant = await storage.generateUploadGrant(AssetStorageZone.QUARANTINE, {
    assetId: 'asset-eicar',
    originalFilename: 'eicar.txt',
    mimeType: 'text/plain',
    byteSize: eicarBytes.byteLength,
  });
  const putRes = await fetchImpl(grant.uploadUrl, {
    method: 'PUT',
    headers: grant.headers,
    body: eicarBytes,
  });
  assert.equal(putRes.status, 200);
  await storage.verifyUploadedObject(grant.locator, {
    expectedByteSize: eicarBytes.byteLength,
    declaredMimeType: 'text/plain',
  });
  const scanRes = await scanner.scan(grant.locator);
  assert.equal(scanRes.clean, false);
  assert.ok(scanRes.threatsFound?.includes('EICAR-Test-Signature'));
});

test('HttpImportRawSnapshotStore round-trips immutable snapshots on R2', async () => {
  const { rawArchive } = createHarness();
  const ready = await rawArchive.checkReadiness();
  assert.equal(ready.status, 'UP');

  const payload = new TextEncoder().encode(JSON.stringify({ ok: true, count: 42 }));
  const stored = await rawArchive.store({
    sourceId: 'src-test',
    connectorId: 'conn-test',
    connectorVersion: '1.0.0',
    fetchedAt: new Date('2026-11-27T00:00:00.000Z'),
    rawBytes: payload,
    contentType: 'application/json',
  });
  assert.ok(stored.rawArtifactReference.startsWith('r2://manaratak-media/import-raw/'));
  const fetchedMeta = await rawArchive.get(stored.artifactId);
  assert.equal(fetchedMeta?.artifactId, stored.artifactId);
  const readBack = await rawArchive.read(stored.artifactId);
  assert.deepEqual(readBack, payload);
});
