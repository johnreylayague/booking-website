import { test } from 'node:test';
import assert from 'node:assert/strict';
import { uploadToCloudinary } from './cloudinary-upload';

function fakeFile(): File {
  return new File(['hello'], 'test.png', { type: 'image/png' });
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

test('fetches signature, uploads to Cloudinary, returns secure_url', async () => {
  const calls: { url: string; init?: RequestInit }[] = [];
  globalThis.fetch = (async (
    url: string | URL | Request,
    init?: RequestInit
  ) => {
    calls.push({ url: String(url), init });
    if (String(url).includes('/api/cloudinary/sign')) {
      return jsonResponse({
        cloudName: 'demo-cloud',
        apiKey: 'demo-key',
        timestamp: 1700000000,
        signature: 'abcd1234',
        folder: 'courts',
        uploadPreset: 'booking_courts',
      });
    }
    return jsonResponse({
      secure_url:
        'https://res.cloudinary.com/demo/image/upload/v1/courts/abc.jpg',
    });
  }) as typeof fetch;

  const url = await uploadToCloudinary(fakeFile());

  assert.equal(
    url,
    'https://res.cloudinary.com/demo/image/upload/v1/courts/abc.jpg'
  );
  assert.equal(calls.length, 2);
  assert.match(calls[0].url, /\/api\/cloudinary\/sign$/);

  const uploadCall = calls[1];
  assert.equal(
    uploadCall.url,
    'https://api.cloudinary.com/v1_1/demo-cloud/image/upload'
  );
  assert.equal(uploadCall.init?.method, 'POST');
  assert.ok(uploadCall.init?.body instanceof FormData);
  const form = uploadCall.init!.body as FormData;
  assert.equal(form.get('api_key'), 'demo-key');
  assert.equal(form.get('timestamp'), '1700000000');
  assert.equal(form.get('signature'), 'abcd1234');
  assert.equal(form.get('folder'), 'courts');
  assert.equal(form.get('upload_preset'), 'booking_courts');
  assert.ok(form.get('file') instanceof File);
});

test('throws when signature endpoint returns non-2xx', async () => {
  globalThis.fetch = (async () =>
    jsonResponse({ error: 'Forbidden' }, 403)) as typeof fetch;
  await assert.rejects(() => uploadToCloudinary(fakeFile()), /permission/i);
});

test('throws descriptive error when Cloudinary upload fails', async () => {
  globalThis.fetch = (async (url: string | URL | Request) => {
    if (String(url).includes('/api/cloudinary/sign')) {
      return jsonResponse({
        cloudName: 'demo-cloud',
        apiKey: 'demo-key',
        timestamp: 1,
        signature: 'sig',
        folder: 'courts',
        uploadPreset: 'booking_courts',
      });
    }
    return jsonResponse({ error: { message: 'Invalid signature' } }, 400);
  }) as typeof fetch;
  await assert.rejects(
    () => uploadToCloudinary(fakeFile()),
    /invalid signature/i
  );
});
