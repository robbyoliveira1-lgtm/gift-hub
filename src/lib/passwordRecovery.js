// This destination is not derived from the request, the URL, or user input.
export const RECOVERY_ORIGIN = 'https://nexora3d.pages.dev';
export const RECOVERY_ENTRY = RECOVERY_ORIGIN + '/?account=recover';

export function isRecoveryEntry(location) {
  return location.origin === RECOVERY_ORIGIN &&
    location.pathname === '/' &&
    new URLSearchParams(location.search).get('account') === 'recover';
}

export const RECOVERY_NOTICE =
  'If an account matches that email, a recovery code will be sent. Look for it in your inbox or spam folder.';

export async function requestRecovery(auth, email, captchaToken) {
  if (!captchaToken) throw new Error('Security verification is required.');
  await auth.resetPasswordForEmail(email.trim(), {
    redirectTo: RECOVERY_ORIGIN,
    captchaToken,
  });
  // Never expose address-specific or provider errors in the unauthenticated form.
  // Supabase independently enforces limits and verifies the CAPTCHA.
  return { notice: RECOVERY_NOTICE };
}

export async function resetWithCode(auth, { email, code, password, confirm }) {
  if (!/^\d{6,10}$/.test(code) || password.length < 12 || password !== confirm) {
    return { status: 'invalid-input' };
  }
  let verified = false;
  try {
    const { data, error } = await auth.verifyOtp({ email: email.trim(), token: code, type: 'recovery' });
    if (error || !data?.session) return { status: 'invalid-code' };
    verified = true;
    const update = await auth.updateUser({ password });
    if (update.error) return { status: 'update-failed' };
    const logout = await auth.signOut({ scope: 'global' }).catch(() => ({ error: true }));
    return { status: logout.error ? 'updated-revocation-unconfirmed' : 'updated' };
  } catch {
    return { status: verified ? 'update-failed' : 'invalid-code' };
  } finally {
    if (verified) await auth.signOut({ scope: 'local' }).catch(() => {});
  }
}
