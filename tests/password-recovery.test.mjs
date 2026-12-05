import test from 'node:test';
import assert from 'node:assert/strict';
import { isRecoveryEntry, RECOVERY_ORIGIN, RECOVERY_NOTICE, requestRecovery, resetWithCode } from '../src/lib/passwordRecovery.js';

test('recovery opens only on the exact production origin and home path', () => {
  const on = (path) => isRecoveryEntry(new URL(path));
  assert.equal(on(RECOVERY_ORIGIN + '/?account=recover'), true);
  assert.equal(on(RECOVERY_ORIGIN + '/admin?account=recover'), false);
  assert.equal(on('https://preview.example/?account=recover'), false);
  assert.equal(on(RECOVERY_ORIGIN + '/?account=signin'), false);
});

test('requests use only the fixed official origin and require the existing anti-bot challenge', async () => {
  let calls = 0;
  const auth = { async resetPasswordForEmail(email, options) {
    ++calls;
    assert.equal(email, 'buyer@example.test');
    assert.deepEqual(options, { redirectTo: RECOVERY_ORIGIN, captchaToken: 'test-token' });
    return { error: { status: 429 } };
  } };
  await assert.rejects(requestRecovery(auth, 'buyer@example.test', ''));
  assert.equal(calls, 0);
  assert.equal((await requestRecovery(auth, ' buyer@example.test ', 'test-token')).notice, RECOVERY_NOTICE);
});

const inputs = { email: 'buyer@example.test', code: '123456', password: 'A testing password', confirm: 'A testing password' };

test('invalid or expired codes never authorize changing the password', async () => {
  const auth = {
    verifyOtp: async () => ({ error: new Error('Invalid or expired') }),
    updateUser: async () => assert.fail('Must not modify account'),
    signOut: async () => assert.fail('Must not sign out any account'),
  };
  assert.equal((await resetWithCode(auth, inputs)).status, 'invalid-code');
  assert.equal((await resetWithCode(auth, { ...inputs, confirm: 'different' })).status, 'invalid-input');
});

test('only recovery verification can precede the update, and other sessions are revoked', async () => {
  const scopes = [];
  const auth = {
    async verifyOtp(params) {
      assert.deepEqual(params, { email: inputs.email, token: inputs.code, type: 'recovery' });
      return { data: { session: {} } };
    },
    async updateUser(params) {
      assert.deepEqual(params, { password: inputs.password });
      return {};
    },
    async signOut({ scope }) { scopes.push(scope); return {}; },
  };
  assert.equal((await resetWithCode(auth, inputs)).status, 'updated');
  assert.deepEqual(scopes, ['global', 'local']);
});
