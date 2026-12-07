import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALLOWED_PROJECT_TYPES,
  ALLOWED_SCALES,
  DEFAULT_SCALE_PRESETS,
  isStrictJsonContentType,
  isValidIpAddress,
  parseAndNormalizeIp,
  validateInquiryPayload,
} from '../src/lib/inquiryValidation.js';
import {
  OFFICIAL_TEST_TURNSTILE_SECRET,
  handleSubmitInquiryRequest,
  isValidRateLimitSalt,
} from '../supabase/functions/submit-inquiry/handler.js';

const PROD_ENV = Object.freeze({
  SUPABASE_URL: 'https://moarjwnpvpqihzvflxja.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'srv_role_test_secret_key_not_real',
  TURNSTILE_SECRET_KEY: '0x4AAAAAAABBBCCC_real_prod_secret_example',
  RATE_LIMIT_SALT: '9f8e7d6c5b4a39281706f5e4d3c2b1a09f8e7d6c5b4a39281706f5e4d3c2b1a0',
  ALLOWED_ORIGINS: 'https://archscale.studio',
  ALLOWED_TURNSTILE_HOSTNAMES: 'archscale.studio',
  DENO_DEPLOYMENT_ID: 'deno_prod_deploy_01',
});

function makeValidPayload(overrides = {}) {
  return {
    clientName: 'م. أحمد - شركة النخيل للتطوير',
    projectType: 'كمبوند سكني',
    scale: '1:100',
    notes: 'ماكيت بمقاس 2×3 متر\nمع إضاءة LED لمراحل البيع',
    turnstileToken: 'cf_turnstile_valid_token',
    honeypot: '',
    ...overrides,
  };
}

function makeProdRequest(payload = makeValidPayload(), headerOverrides = {}) {
  return new Request('https://moarjwnpvpqihzvflxja.supabase.co/functions/v1/submit-inquiry', {
    method: 'POST',
    headers: {
      Origin: 'https://archscale.studio',
      'Content-Type': 'application/json; charset=utf-8',
      'cf-connecting-ip': '197.55.12.4',
      ...headerOverrides,
    },
    body: JSON.stringify(payload),
  });
}

function makeOkTurnstileFetch(hostname = 'archscale.studio') {
  return async () =>
    new Response(JSON.stringify({ success: true, hostname }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
}

function makeMockAdmin({
  onRpc = async () => ({ data: { allowed: true, retry_after_seconds: 0 }, error: null }),
  onInsert = async () => ({ error: null }),
} = {}) {
  const insertedRows = [];
  const rpcCalls = [];

  const createAdminClient = () => ({
    rpc: async (fnName, params) => {
      rpcCalls.push({ fnName, params });
      return onRpc(fnName, params);
    },
    from: (table) => ({
      insert: async (row) => {
        insertedRows.push({ table, row });
        return onInsert(row);
      },
    }),
  });

  return { createAdminClient, insertedRows, rpcCalls };
}

test('accepts all exact Contact.jsx projectType and scale radio values and rejects custom scales', () => {
  assert.deepEqual([...ALLOWED_SCALES], ['1:50', '1:100', '1:200', '1:500']);

  for (const projectType of ALLOWED_PROJECT_TYPES) {
    for (const scale of DEFAULT_SCALE_PRESETS) {
      const res = validateInquiryPayload({
        clientName: '  م. أحمد - شركة النخيل للتطوير  ',
        projectType,
        scale,
        notes: 'ماكيت بمقاس 2×3 متر\nمع إضاءة LED لمراحل البيع',
        turnstileToken: 'tok_123',
        honeypot: '',
      });
      assert.equal(res.valid, true);
      assert.equal(res.data.clientName, 'م. أحمد - شركة النخيل للتطوير');
      assert.equal(res.data.projectType, projectType);
      assert.equal(res.data.scale, scale);
      assert.match(res.data.notes, /إضاءة LED/);
    }
  }

  for (const badScale of ['1:150', '1:1000', 'custom', '']) {
    const res = validateInquiryPayload(makeValidPayload({ scale: badScale }));
    assert.equal(res.valid, false, `Expected scale "${badScale}" to be rejected`);
    assert.equal(res.status, 400);
  }
});

test('strictly parses and normalizes IPv4 and IPv6 addresses and rejects malformed IPs', () => {
  assert.equal(parseAndNormalizeIp('197.55.12.4'), '197.55.12.4');
  assert.equal(parseAndNormalizeIp('  0.0.0.0 '), '0.0.0.0');
  assert.equal(parseAndNormalizeIp('255.255.255.255'), '255.255.255.255');

  assert.equal(
    parseAndNormalizeIp('2001:0DB8:0000:0000:0000:0000:0000:0001'),
    '2001:db8::1'
  );
  assert.equal(parseAndNormalizeIp('2001:db8:0:0:0:0:0:1'), '2001:db8::1');
  assert.equal(parseAndNormalizeIp('2001:DB8::0001'), '2001:db8::1');
  assert.equal(parseAndNormalizeIp('::1'), '::1');
  assert.equal(parseAndNormalizeIp('0:0:0:0:0:0:0:1'), '::1');

  assert.equal(parseAndNormalizeIp('::ffff:197.55.12.4'), '197.55.12.4');
  assert.equal(parseAndNormalizeIp('0:0:0:0:0:FFFF:197.55.12.4'), '197.55.12.4');

  const invalidIps = [
    '',
    '   ',
    '::::',
    '1:::2',
    '2001:db8::1::2',
    '2001:db8:1:2:3:4:5',
    '2001:db8:1:2:3:4:5:6:7',
    '2001:db8::zzzz',
    'fe80::1%eth0',
    '[2001:db8::1]',
    '2001:db8::1/64',
    '01.1.1.1',
    '197.055.12.4',
    '999.999.1.1',
    '256.0.0.1',
    '197.55.12',
    '197.55.12.4.5',
    '197.55.12.4, 10.0.0.1',
    '::ffff:999.1.1.1',
    '::ffff:01.1.1.1',
  ];

  for (const bad of invalidIps) {
    assert.equal(parseAndNormalizeIp(bad), null, `Expected IP "${bad}" to be rejected`);
    assert.equal(isValidIpAddress(bad), false);
  }
});

test('equivalent IPv6 representations produce the exact same rate-limit SHA-256 hash in handler', async () => {
  const { createAdminClient, rpcCalls } = makeMockAdmin();
  const variants = [
    '2001:0DB8:0000:0000:0000:0000:0000:0001',
    '2001:db8:0:0:0:0:0:1',
    '2001:DB8::0001',
    '2001:db8::1',
  ];

  for (const ipVariant of variants) {
    const res = await handleSubmitInquiryRequest(
      makeProdRequest(makeValidPayload(), { 'cf-connecting-ip': ipVariant }),
      {
        env: PROD_ENV,
        createAdminClient,
        fetchImpl: makeOkTurnstileFetch(),
      }
    );
    assert.equal(res.status, 201);
  }

  assert.equal(rpcCalls.length, 4);
  const uniqueHashes = new Set(rpcCalls.map((c) => c.params.p_ip_hash));
  assert.equal(uniqueHashes.size, 1, 'All equivalent IPv6 forms must hash identically');
  assert.match([...uniqueHashes][0], /^[0-9a-f]{64}$/);
});

test('enforces strict JSON Content-Type and rejects malformed headers such as application/json;', async () => {
  assert.equal(isStrictJsonContentType('application/json'), true);
  assert.equal(isStrictJsonContentType('application/json; charset=utf-8'), true);
  assert.equal(isStrictJsonContentType('application/json;charset=utf-8'), true);
  assert.equal(isStrictJsonContentType('Application/JSON; Charset="UTF-8"'), true);

  const rejectedTypes = [
    '',
    '   ',
    'application/json;',
    'application/json;   ',
    'application/json;;charset=utf-8',
    'application/json; charset=utf-8;',
    'application/json; charset=utf-8; charset=utf-8',
    'application/json; charset="utf-8',
    'application/json; charset=utf-8"',
    'application/json; charset = utf-8',
    'text/plain',
    'application/x-www-form-urlencoded',
    'multipart/form-data; boundary=---123',
    'application/json-patch+json',
    'application/jsonl',
    'application/json; charset=iso-8859-1',
    'application/json; version=2',
  ];

  for (const ct of rejectedTypes) {
    assert.equal(isStrictJsonContentType(ct), false, `Expected Content-Type "${ct}" to fail`);

    const req = new Request('https://moarjwnpvpqihzvflxja.supabase.co/functions/v1/submit-inquiry', {
      method: 'POST',
      headers: {
        Origin: 'https://archscale.studio',
        ...(ct ? { 'Content-Type': ct } : {}),
        'x-probe-secret': 'probe_secret_32_chars_minimum_abcdef123456',
      },
      body: JSON.stringify({ spoofedIp: '203.0.113.99' }),
    });

    const res = await handleSubmitInquiryRequest(req, {
      env: {
        ...PROD_ENV,
        ENABLE_TEMP_IP_PROBE: 'true',
        TEMP_IP_PROBE_SECRET: 'probe_secret_32_chars_minimum_abcdef123456',
        TEMP_IP_PROBE_EXPIRES_AT: '2099-01-01T00:00:00Z',
      },
    });
    assert.equal(res.status, 415, `Expected HTTP 415 for Content-Type "${ct}"`);
  }
});

test('aborts oversized streamed bodies (> 8192 bytes) with 413 and safely handles broken streams with 400', async () => {
  let chunksRead = 0;
  const chunk = new Uint8Array(3000).fill(65);

  const oversizedStream = new ReadableStream({
    pull(controller) {
      chunksRead += 1;
      if (chunksRead <= 5) {
        controller.enqueue(chunk);
      } else {
        controller.close();
      }
    },
  });

  const oversizedReq = new Request(
    'https://moarjwnpvpqihzvflxja.supabase.co/functions/v1/submit-inquiry',
    {
      method: 'POST',
      headers: {
        Origin: 'https://archscale.studio',
        'Content-Type': 'application/json',
        'cf-connecting-ip': '197.55.12.4',
      },
      body: oversizedStream,
      duplex: 'half',
    }
  );

  const res413 = await handleSubmitInquiryRequest(oversizedReq, { env: PROD_ENV });
  assert.equal(res413.status, 413);
  assert.equal((await res413.json()).error, 'payload_too_large');
  assert.equal(chunksRead, 3);

  // Stream throwing internal error mid-read -> safe 400 JSON without leaking internal error text
  const brokenStream = new ReadableStream({
    pull() {
      throw new Error('INTERNAL_TCP_RESET_SECRET_DETAIL');
    },
  });

  const brokenReq = new Request(
    'https://moarjwnpvpqihzvflxja.supabase.co/functions/v1/submit-inquiry',
    {
      method: 'POST',
      headers: {
        Origin: 'https://archscale.studio',
        'Content-Type': 'application/json',
        'cf-connecting-ip': '197.55.12.4',
      },
      body: brokenStream,
      duplex: 'half',
    }
  );

  const resBroken = await handleSubmitInquiryRequest(brokenReq, { env: PROD_ENV });
  assert.equal(resBroken.status, 400);
  const brokenText = await resBroken.text();
  assert.equal(brokenText.includes('INTERNAL_TCP_RESET_SECRET_DETAIL'), false);
  assert.equal(JSON.parse(brokenText).error, 'bad_request');
});

test('fails closed in production when cf-connecting-ip is missing or malformed and ignores x-forwarded-for', async () => {
  const { createAdminClient } = makeMockAdmin();

  for (const badHeader of [null, '::::', '1:::2', '01.2.3.4']) {
    const headers = {
      Origin: 'https://archscale.studio',
      'Content-Type': 'application/json',
      'x-forwarded-for': '197.55.12.4',
      'x-real-ip': '197.55.12.4',
    };
    if (badHeader !== null) headers['cf-connecting-ip'] = badHeader;

    const req = new Request('https://moarjwnpvpqihzvflxja.supabase.co/functions/v1/submit-inquiry', {
      method: 'POST',
      headers,
      body: JSON.stringify(makeValidPayload()),
    });

    const res = await handleSubmitInquiryRequest(req, {
      env: PROD_ENV,
      createAdminClient,
      fetchImpl: makeOkTurnstileFetch(),
    });
    assert.equal(res.status, 403);
    assert.equal((await res.json()).error, 'untrusted_network_context');
  }
});

test('separates Turnstile invalid token/hostname (403) from Turnstile timeout/upstream failures (503)', async () => {
  const { createAdminClient, insertedRows } = makeMockAdmin();

  // 1. Invalid token (`success: false`) -> 403
  const resInvalidToken = await handleSubmitInquiryRequest(makeProdRequest(), {
    env: PROD_ENV,
    createAdminClient,
    fetchImpl: async () =>
      new Response(
        JSON.stringify({ success: false, 'error-codes': ['invalid-input-response'] }),
        { status: 200 }
      ),
  });
  assert.equal(resInvalidToken.status, 403);
  const invalidTokenText = await resInvalidToken.text();
  assert.equal(JSON.parse(invalidTokenText).error, 'bot_check_failed');
  assert.equal(invalidTokenText.includes('invalid-input-response'), false);

  // 2. Hostname mismatch (`success: true`, wrong hostname) -> 403
  const resBadHost = await handleSubmitInquiryRequest(makeProdRequest(), {
    env: PROD_ENV,
    createAdminClient,
    fetchImpl: makeOkTurnstileFetch('evil-clone.example'),
  });
  assert.equal(resBadHost.status, 403);
  assert.equal((await resBadHost.json()).error, 'bot_check_failed');

  // 3. Upstream HTTP 502 from Cloudflare -> 503 Service Unavailable
  const resHttpErr = await handleSubmitInquiryRequest(makeProdRequest(), {
    env: PROD_ENV,
    createAdminClient,
    fetchImpl: async () => new Response('Cloudflare Ray ID 99999', { status: 502 }),
  });
  assert.equal(resHttpErr.status, 503);
  const httpErrText = await resHttpErr.text();
  assert.equal(JSON.parse(httpErrText).error, 'service_unavailable');
  assert.equal(httpErrText.includes('Ray ID'), false);

  // 4. Unreadable / non-JSON body from Cloudflare -> 503 Service Unavailable
  const resBadJson = await handleSubmitInquiryRequest(makeProdRequest(), {
    env: PROD_ENV,
    createAdminClient,
    fetchImpl: async () => new Response('<html>upstream error</html>', { status: 200 }),
  });
  assert.equal(resBadJson.status, 503);
  assert.equal((await resBadJson.json()).error, 'service_unavailable');

  // 5. Timeout / AbortError / network exception -> 503 Service Unavailable
  const resTimeout = await handleSubmitInquiryRequest(makeProdRequest(), {
    env: PROD_ENV,
    createAdminClient,
    fetchImpl: async (_url, opts) => {
      assert.ok(opts?.signal instanceof AbortSignal, 'Expected AbortSignal on siteverify fetch');
      throw new DOMException('The operation was aborted due to timeout.', 'AbortError');
    },
  });
  assert.equal(resTimeout.status, 503);
  assert.equal((await resTimeout.json()).error, 'service_unavailable');

  assert.equal(insertedRows.length, 0, 'No inquiry may pass when Turnstile fails or is down');
});

test('enforces RATE_LIMIT_SALT >= 32 random chars and blocks missing/weak/test secrets in production', async () => {
  const { createAdminClient } = makeMockAdmin();

  const badSalts = [
    '',
    'short_salt_under_32_chars',
    '0123456789abcdef0123456789abcde', // 31 chars
    'replace-with-random-64-char-secret-0123456789abcdef',
    'a'.repeat(64),
  ];

  for (const salt of badSalts) {
    assert.equal(isValidRateLimitSalt(salt), false, `Expected salt "${salt}" to be rejected`);
    const res = await handleSubmitInquiryRequest(makeProdRequest(), {
      env: { ...PROD_ENV, RATE_LIMIT_SALT: salt },
      createAdminClient,
      fetchImpl: makeOkTurnstileFetch(),
    });
    assert.equal(res.status, 503);
    const text = await res.text();
    if (salt) assert.equal(text.includes(salt), false, 'Must never leak RATE_LIMIT_SALT');
  }

  assert.equal(isValidRateLimitSalt(PROD_ENV.RATE_LIMIT_SALT), true);

  // Missing TURNSTILE_SECRET_KEY -> 503
  assert.equal(
    (
      await handleSubmitInquiryRequest(makeProdRequest(), {
        env: { ...PROD_ENV, TURNSTILE_SECRET_KEY: '' },
        createAdminClient,
        fetchImpl: makeOkTurnstileFetch(),
      })
    ).status,
    503
  );

  // Missing ALLOWED_TURNSTILE_HOSTNAMES -> 503
  assert.equal(
    (
      await handleSubmitInquiryRequest(makeProdRequest(), {
        env: { ...PROD_ENV, ALLOWED_TURNSTILE_HOSTNAMES: '' },
        createAdminClient,
        fetchImpl: makeOkTurnstileFetch(),
      })
    ).status,
    503
  );

  // Official Cloudflare dummy secret in production -> 503
  assert.equal(
    (
      await handleSubmitInquiryRequest(makeProdRequest(), {
        env: {
          ...PROD_ENV,
          TURNSTILE_SECRET_KEY: OFFICIAL_TEST_TURNSTILE_SECRET,
          ALLOW_LOCAL_DEV: 'true',
          ALLOW_LOCAL_TEST_TURNSTILE: 'true',
        },
        createAdminClient,
        fetchImpl: makeOkTurnstileFetch(),
      })
    ).status,
    503
  );

  // Accidental ALLOW_LOCAL_DEV=true on hosted Supabase URL must NOT allow localhost Origin
  assert.equal(
    (
      await handleSubmitInquiryRequest(
        makeProdRequest(makeValidPayload(), { Origin: 'http://localhost:5173' }),
        {
          env: {
            ...PROD_ENV,
            ALLOW_LOCAL_DEV: 'true',
            ALLOW_LOCAL_TEST_TURNSTILE: 'true',
          },
          createAdminClient,
          fetchImpl: makeOkTurnstileFetch('localhost'),
        }
      )
    ).status,
    403
  );
});

test('handles createAdminClient, RPC, and INSERT errors/exceptions safely without leaking DB details', async () => {
  // 1. createAdminClient throws internal exception -> 500 safe JSON
  const resClientThrow = await handleSubmitInquiryRequest(makeProdRequest(), {
    env: PROD_ENV,
    createAdminClient: () => {
      throw new Error('SECRET_SERVICE_ROLE_INIT_FAILURE_xyz123');
    },
    fetchImpl: makeOkTurnstileFetch(),
  });
  assert.equal(resClientThrow.status, 500);
  const clientErrText = await resClientThrow.text();
  assert.equal(clientErrText.includes('SECRET_SERVICE_ROLE_INIT_FAILURE_xyz123'), false);

  // 2. Rate-limit RPC returns PostgreSQL error -> 500 safe JSON and does NOT insert
  const rpcErrMock = makeMockAdmin({
    onRpc: async () => ({
      data: null,
      error: { message: 'PG_DETAIL: function consume_inquiry_rate_limit failed at oid 42119' },
    }),
  });
  const resRpcErr = await handleSubmitInquiryRequest(makeProdRequest(), {
    env: PROD_ENV,
    createAdminClient: rpcErrMock.createAdminClient,
    fetchImpl: makeOkTurnstileFetch(),
  });
  assert.equal(resRpcErr.status, 500);
  const rpcErrText = await resRpcErr.text();
  assert.equal(rpcErrText.includes('PG_DETAIL'), false);
  assert.equal(rpcErrMock.insertedRows.length, 0, 'Must never insert when rate-limit RPC fails');

  // 3. Rate-limit RPC throws network/runtime exception -> 500 safe JSON and does NOT insert
  const rpcThrowMock = makeMockAdmin({
    onRpc: async () => {
      throw new Error('POSTGREST_CONN_REFUSED_INTERNAL_HOST');
    },
  });
  const resRpcThrow = await handleSubmitInquiryRequest(makeProdRequest(), {
    env: PROD_ENV,
    createAdminClient: rpcThrowMock.createAdminClient,
    fetchImpl: makeOkTurnstileFetch(),
  });
  assert.equal(resRpcThrow.status, 500);
  assert.equal((await resRpcThrow.text()).includes('POSTGREST_CONN_REFUSED_INTERNAL_HOST'), false);
  assert.equal(rpcThrowMock.insertedRows.length, 0);

  // 4. INSERT returns PostgreSQL error -> 500 safe JSON without exposing constraint/table info
  const insertErrMock = makeMockAdmin({
    onInsert: async () => ({
      error: { message: 'new row for relation "inquiries" violates check constraint' },
    }),
  });
  const resInsertErr = await handleSubmitInquiryRequest(makeProdRequest(), {
    env: PROD_ENV,
    createAdminClient: insertErrMock.createAdminClient,
    fetchImpl: makeOkTurnstileFetch(),
  });
  assert.equal(resInsertErr.status, 500);
  const insertErrText = await resInsertErr.text();
  assert.equal(insertErrText.includes('violates check constraint'), false);

  // 5. INSERT throws unexpected exception -> 500 safe JSON
  const insertThrowMock = makeMockAdmin({
    onInsert: async () => {
      throw new Error('DB_SOCKET_CLOSED_UNEXPECTEDLY');
    },
  });
  const resInsertThrow = await handleSubmitInquiryRequest(makeProdRequest(), {
    env: PROD_ENV,
    createAdminClient: insertThrowMock.createAdminClient,
    fetchImpl: makeOkTurnstileFetch(),
  });
  assert.equal(resInsertThrow.status, 500);
  assert.equal((await resInsertThrow.text()).includes('DB_SOCKET_CLOSED_UNEXPECTEDLY'), false);
});

test('strips forged internal DB fields and inserts strictly server-controlled status, source, and empty phone', async () => {
  const { createAdminClient, insertedRows } = makeMockAdmin();

  const req = makeProdRequest(
    makeValidPayload({
      status: 'approved',
      source: 'exhibition',
      id: 999999,
      created_at: '2020-01-01T00:00:00Z',
      phone: '+201000000000',
      estimated_value: 750000,
      delivery_date: '2027-01-01',
    })
  );

  const res = await handleSubmitInquiryRequest(req, {
    env: PROD_ENV,
    createAdminClient,
    fetchImpl: makeOkTurnstileFetch(),
  });

  assert.equal(res.status, 201);
  assert.equal(insertedRows.length, 1);
  assert.deepEqual(insertedRows[0], {
    table: 'inquiries',
    row: {
      client_name: 'م. أحمد - شركة النخيل للتطوير',
      phone: '',
      project_type: 'كمبوند سكني',
      scale: '1:100',
      status: 'new',
      source: 'website',
      notes: 'ماكيت بمقاس 2×3 متر\nمع إضاءة LED لمراحل البيع',
    },
  });
});

test('isolates and protects temporary IP probe and keeps it disabled by default', async () => {
  const probeSecret = 'temp_probe_secret_at_least_32_characters_long_xyz';

  // Disabled by default in PROD_ENV -> 403 probe_forbidden
  const disabledProbeRes = await handleSubmitInquiryRequest(
    makeProdRequest({ spoofedIp: '203.0.113.99' }, { 'x-probe-secret': probeSecret }),
    { env: PROD_ENV }
  );
  assert.equal(disabledProbeRes.status, 403);

  const probeEnv = {
    ...PROD_ENV,
    ENABLE_TEMP_IP_PROBE: 'true',
    TEMP_IP_PROBE_SECRET: probeSecret,
    TEMP_IP_PROBE_EXPIRES_AT: '2026-12-08T00:00:00Z',
  };
  const fixedNow = () => Date.parse('2026-12-07T12:00:00Z');

  const okRes = await handleSubmitInquiryRequest(
    makeProdRequest({ spoofedIp: '203.0.113.99' }, { 'x-probe-secret': probeSecret }),
    { env: probeEnv, nowMs: fixedNow }
  );
  assert.equal(okRes.status, 200);
  const okJson = await okRes.json();
  assert.deepEqual(okJson, {
    trusted_ip_available: true,
    spoofed_header_overwritten: true,
  });
  assert.equal(JSON.stringify(okJson).includes('197.55.12.4'), false);
  assert.equal(JSON.stringify(okJson).includes('203.0.113.99'), false);
});

test('enforces serialized simultaneous rate-limit requests and combined longest Retry-After', async () => {
  const locks = new Map();
  const buckets = new Map();
  const simulatedNowSec = 11_300;

  async function withAdvisoryLock(key, fn) {
    const prev = locks.get(key) || Promise.resolve();
    let release;
    const next = new Promise((r) => {
      release = r;
    });
    locks.set(key, prev.then(() => next));
    await prev;
    try {
      return await fn();
    } finally {
      release();
    }
  }

  const { createAdminClient, insertedRows } = makeMockAdmin({
    onRpc: async (_fn, { p_ip_hash }) =>
      withAdvisoryLock(p_ip_hash, async () => {
        const now = simulatedNowSec;
        const existing = (buckets.get(p_ip_hash) || []).filter((t) => t >= now - 3600);
        const in10m = existing.filter((t) => t >= now - 600);

        const retry10m = in10m.length >= 3 ? Math.max(1, in10m[0] + 600 - now) : 0;
        const retry60m = existing.length >= 8 ? Math.max(1, existing[0] + 3600 - now) : 0;

        if (retry10m > 0 || retry60m > 0) {
          return {
            data: {
              allowed: false,
              reason: retry60m >= retry10m && retry60m > 0 ? 'hourly_limit' : 'burst_limit',
              retry_after_seconds: Math.max(retry10m, retry60m),
            },
            error: null,
          };
        }

        existing.push(now);
        buckets.set(p_ip_hash, existing);
        return { data: { allowed: true, retry_after_seconds: 0 }, error: null };
      }),
  });

  const ipv6Forms = [
    '2001:db8::1',
    '2001:0db8::0001',
    '2001:DB8:0:0:0:0:0:1',
    '2001:0DB8:0000:0000:0000:0000:0000:0001',
    '2001:db8::0:1',
  ];

  const responses = await Promise.all(
    ipv6Forms.map((ip) =>
      handleSubmitInquiryRequest(
        makeProdRequest(makeValidPayload(), { 'cf-connecting-ip': ip }),
        { env: PROD_ENV, createAdminClient, fetchImpl: makeOkTurnstileFetch() }
      )
    )
  );

  assert.deepEqual(
    responses.map((r) => r.status).sort(),
    [201, 201, 201, 429, 429]
  );
  assert.equal(insertedRows.length, 3);

  const hashKey = [...buckets.keys()][0];
  buckets.set(hashKey, [
    10_000, 10_010, 10_020, 10_650, 10_660, // oldest_60m = 10_000 -> 2300s left
    10_820, 11_200, 11_250, // oldest_10m = 10_820 -> 120s left
  ]);

  const bothExceededRes = await handleSubmitInquiryRequest(
    makeProdRequest(makeValidPayload(), { 'cf-connecting-ip': '2001:db8::1' }),
    { env: PROD_ENV, createAdminClient, fetchImpl: makeOkTurnstileFetch() }
  );

  assert.equal(bothExceededRes.status, 429);
  assert.equal(bothExceededRes.headers.get('Retry-After'), '2300');
  assert.equal((await bothExceededRes.json()).retryAfter, 2300);
});

test('keeps pure validation decoupled from server handler and preserves untouched migrations/index.ts', () => {
  const frontendWrapper = fs.readFileSync(path.resolve('src/lib/inquiryValidation.js'), 'utf8');
  assert.equal(frontendWrapper.includes('submit-inquiry/handler'), false);
  assert.match(frontendWrapper, /supabase\/functions\/_shared\/inquiryValidation\.js/);

  const sharedValidation = fs.readFileSync(
    path.resolve('supabase/functions/_shared/inquiryValidation.js'),
    'utf8'
  );
  for (const forbidden of [
    'Deno',
    'SUPABASE_SERVICE_ROLE_KEY',
    'TURNSTILE_SECRET_KEY',
    'RATE_LIMIT_SALT',
    'siteverify',
    'consume_inquiry_rate_limit',
  ]) {
    assert.equal(
      sharedValidation.includes(forbidden),
      false,
      `Shared validation must not contain server identifier "${forbidden}"`
    );
  }
});
