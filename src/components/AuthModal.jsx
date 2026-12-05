import { useState, useEffect, useRef } from 'react';
import './AuthModal.css';
import { LockKeyhole, Mail, X } from 'lucide-react';
import { isSupabaseConfigured, supabase, getEnabledSocialProviders, getRecoveryClient } from '../lib/supabase.js';
import { RECOVERY_ENTRY, RECOVERY_ORIGIN, requestRecovery, resetWithCode } from '../lib/passwordRecovery.js';

const socialProviders = [
  { id: 'google', name: 'Google' },
  { id: 'facebook', name: 'Facebook' },
  { id: 'apple', name: 'Apple' },
];

export default function AuthModal({ onClose, onAuthenticated = onClose, checkoutRequested = false, initialRecovery = false }) {
  const [step, setStep] = useState(initialRecovery ? 'recovery-request' : 'email');
  const [social, setSocial] = useState([]);
  useEffect(() => {
    const controller = new AbortController();
    getEnabledSocialProviders(controller.signal).then(ids => {
      if (!controller.signal.aborted) setSocial(ids);
    }).catch(() => {});
    return () => controller.abort();
  }, []);
  const captchaNode = useRef(null);
  const widget = useRef(null);
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaError, setCaptchaError] = useState('');
  useEffect(() => {
    if (step !== 'password' && step !== 'recovery-request') return;
    let active = true;
    const render = () => {
      if (!active || !captchaNode.current || widget.current !== null || !window.turnstile) return;
      try {
        widget.current = window.turnstile.render(captchaNode.current, {
          sitekey: '0x4AAAAAAGetiVSbxRjfslPj', theme: 'dark', size: 'flexible',
          callback: (token) => { setCaptchaToken(token); setCaptchaError(''); },
          'expired-callback': () => setCaptchaToken(''),
          'error-callback': () => { setCaptchaToken(''); setCaptchaError('Security check failed. Please retry or reload the page.'); }
        });
      } catch { setCaptchaError('Unable to load security verification. Please reload the page.'); }
    };
    const failed = () => { if (active) setCaptchaError('Unable to load security verification. Please reload the page.'); };
    let script = document.getElementById('nexora-turnstile');
    if (!script) {
      script = document.createElement('script');
      script.id = 'nexora-turnstile';
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      document.head.appendChild(script);
    }
    script.addEventListener('load', render);
    script.addEventListener('error', failed);
    render();
    return () => {
      active = false;
      script.removeEventListener('load', render);
      script.removeEventListener('error', failed);
      if (widget.current !== null) window.turnstile?.remove(widget.current);
      widget.current = null;
    };
  }, [step]);
  const resetCaptcha = () => {
    setCaptchaToken('');
    if (widget.current !== null) window.turnstile?.reset(widget.current);
  };
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [confirm, setConfirm] = useState('');
  const recoveryBusy = useRef(false);
  const inRecovery = step.startsWith('recovery-');

  const returnToSignIn = () => {
    if (recoveryBusy.current) return;
    resetCaptcha();
    setPassword('');
    setConfirm('');
    setCode('');
    setError('');
    setMessage('');
    setCaptchaError('');
    setMode('signin');
    setStep('email');
  };

  const openRecovery = () => {
    if (loading) return;
    if (window.location.origin !== RECOVERY_ORIGIN) {
      window.location.assign(RECOVERY_ENTRY);
      return;
    }
    returnToSignIn();
    setStep('recovery-request');
  };

  const submitRecovery = async (event) => {
    event.preventDefault();
    if (recoveryBusy.current || loading) return;
    const recovery = getRecoveryClient();
    if (!recovery) return setError('Open Nexora at nexora3d.pages.dev to reset your password.');
    setError('');
    setMessage('');
    recoveryBusy.current = true;
    setLoading(true);
    try {
      if (step === 'recovery-request') {
        if (!captchaToken) return setError('Please complete the security verification.');
        const result = await requestRecovery(recovery.auth, email, captchaToken);
        setMessage(result.notice);
        setStep('recovery-code');
        return;
      }
      const result = await resetWithCode(recovery.auth, { email, code, password, confirm });
      if (result.status === 'invalid-input') {
        setError('Enter the code and make sure both passwords match and use at least 12 characters.');
        return;
      }
      if (result.status === 'invalid-code') {
        setError('That code is invalid or expired. Check the code or request a new one.');
        return;
      }
      if (result.status === 'update-failed') {
        setError('The password could not be updated. Request a new code and try a stronger password.');
        return;
      }
      setStep('recovery-done');
      setMessage(result.status === 'updated'
        ? 'Password updated. Sign in again with your new password.'
        : 'Password updated. We could not confirm that other sessions were signed out.');
    } catch {
      setError('We could not complete the request. Please try again later.');
    } finally {
      setLoading(false);
      recoveryBusy.current = false;
      resetCaptcha();
      if (step === 'recovery-code') {
        setCode('');
        setPassword('');
        setConfirm('');
      }
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');

    if (!isSupabaseConfigured || !supabase) {
      setError('Account sign-in is not connected yet. Add your Supabase project URL and publishable key to the deployment environment.');
      return;
    }

    if (step === 'email') { setStep('password'); return; }

    if (!captchaToken) { setError('Please complete the security verification.'); return; }
    setLoading(true);
    try {
      const result = mode === 'signup'
        ? await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: { emailRedirectTo: window.location.origin, captchaToken }
          })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password, options: { captchaToken } });

      if (result.error) throw result.error;

      if (mode === 'signup' && !result.data.session) {
        setMessage('Account created. Check your email to confirm your address, then sign in.');
        setStep('email');
        setMode('signin');
        setPassword('');
      } else {
        onAuthenticated();
      }
    } catch (err) {
      setError(err.message || 'We could not complete your request. Please try again.');
    } finally {
      setLoading(false);
      resetCaptcha();
    }
  };

  const signInWithProvider = async (provider) => {
    if (!social.includes(provider) || loading || !supabase) return;
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider, options: { redirectTo: window.location.origin },
      });
      if (oauthError) throw oauthError;
    } catch {
      setError('Could not start social sign-in. Try again or continue with email.');
      setLoading(false);
    }
  };

  const changeEmail = () => {
    resetCaptcha();
    setPassword('');
    setError('');
    setMessage('');
    setCaptchaError('');
    setStep('email');
  };

  if (inRecovery) {
    const requesting = step === 'recovery-request';
    const done = step === 'recovery-done';
    const close = () => { if (!recoveryBusy.current) onClose(); };
    return (
      <div className="modal-backdrop auth-backdrop" onMouseDown={(event) => event.target === event.currentTarget && close()}>
        <section className="auth-modal auth-easy" role="dialog" aria-modal="true" aria-labelledby="auth-title">
          <button type="button" className="modal-close auth-close" onClick={close} disabled={loading} aria-label="Close password recovery"><X /></button>
          <div className="auth-icon"><LockKeyhole size={22} /></div>
          <div className="section-kicker">YOUR NEXORA ACCOUNT</div>
          <h2 id="auth-title">{done ? 'Password updated' : 'Reset your password'}</h2>
          <p className="auth-subtitle">{requesting
            ? 'Nexora will email a one-time code, not a password reset link.'
            : !done ? 'Enter the code on nexora3d.pages.dev only. Never share it.' : ''}</p>
          {message && <p className="auth-message" role="status">{message}</p>}
          {!done && <form onSubmit={submitRecovery} className="auth-form">
            <label>Email address
              <span className="auth-input"><Mail size={16} aria-hidden="true" />
                <input name="email" type="email" autoComplete="username" value={email} required
                  autoFocus={requesting} readOnly={!requesting} onChange={(event) => setEmail(event.target.value)} />
              </span>
            </label>
            {requesting ? <>
              <div ref={captchaNode} style={{ width: '100%', minHeight: 65 }} />
              {captchaError && <p className="auth-error" role="alert">{captchaError}</p>}
            </> : <>
              <label>Recovery code
                <span className="auth-input"><input name="recovery-code" inputMode="numeric"
                  autoComplete="one-time-code" autoFocus pattern="[0-9]{6,10}" required maxLength={10}
                  value={code} onChange={(event) => setCode(event.target.value)} /></span>
              </label>
              <label>New password
                <span className="auth-input"><input name="new-password" type="password"
                  autoComplete="new-password" minLength={12} required value={password}
                  onChange={(event) => setPassword(event.target.value)} /></span>
              </label>
              <label>Confirm new password
                <span className="auth-input"><input name="confirm-password" type="password"
                  autoComplete="new-password" minLength={12} required value={confirm}
                  onChange={(event) => setConfirm(event.target.value)} /></span>
              </label>
            </>}
            {error && <p className="auth-error" role="alert">{error}</p>}
            <button type="submit" className="button-primary full-button" disabled={loading || (requesting && !captchaToken)}>
              {loading ? 'Please wait…' : requesting ? 'Email me a code' : 'Update password'}
            </button>
          </form>}
          {!requesting && !done && <p className="auth-switch"><button type="button" disabled={loading} onClick={openRecovery}>Request a new code</button></p>}
          <p className="auth-switch"><button type="button" disabled={loading} onClick={returnToSignIn}>Back to sign in</button></p>
        </section>
      </div>
    );
  }

  return (
    <div className="modal-backdrop auth-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="auth-modal auth-easy" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="modal-close auth-close" onClick={onClose} aria-label="Close sign-in"><X /></button>
        <div className="auth-icon"><LockKeyhole size={22} /></div>
        <div className="section-kicker">YOUR NEXORA ACCOUNT</div>
        <h2 id="auth-title">{mode === 'signup' ? 'Create your account' : step === 'email' ? 'Sign in to Nexora' : 'Enter your password'}</h2>
        <p className="auth-subtitle">{checkoutRequested ? 'Sign in to continue to checkout.' : 'Sign in to download and access your library.'}</p>
        <p className="auth-switch auth-switch-top">{mode === 'signin' ? 'New to Nexora?' : 'Already have an account?'} <button type="button" onClick={() => {
          changeEmail();
          setMode(mode === 'signin' ? 'signup' : 'signin');
        }}>{mode === 'signin' ? 'Create an account' : 'Sign in'}</button></p>

        <form onSubmit={submit} className="auth-form">
          <label>{step === 'password' ? 'Email address' : 'Enter your email address'}
            <span className="auth-input">
              <Mail size={16} aria-hidden="true" />
              <input name="email" type="email" autoComplete="username" enterKeyHint="next" required readOnly={step === 'password'}
                value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
              {step === 'password' && <button type="button" className="auth-change-email" onClick={changeEmail}>Edit</button>}
            </span>
          </label>
          {step === 'password' && <>
            <label>Password
              <span className="auth-input"><LockKeyhole size={16} aria-hidden="true" />
                <input name="password" type="password" autoFocus autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  minLength={mode === 'signup' ? 8 : undefined} required value={password}
                  onChange={(event) => setPassword(event.target.value)} placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'} />
              </span>
            </label>
            <div ref={captchaNode} style={{width:'100%', minHeight:65}} />
            {captchaError && <p className="auth-error" role="alert">{captchaError}</p>}
          </>}
          {error && <p className="auth-error" role="alert">{error}</p>}
          {message && <p className="auth-message" role="status">{message}</p>}
          <button type="submit" className="button-primary full-button" disabled={loading || (step === 'password' && !captchaToken)}>
            {loading ? 'Please wait…' : step === 'email' ? 'Continue' : mode === 'signin' ? 'Sign in' : 'Create account'}
          </button>
        </form>
        {mode === 'signin' && <p className="auth-switch"><button type="button" onClick={openRecovery} disabled={loading}>Forgot password?</button></p>}
        {step === 'email' && social.length > 0 && <div className="auth-social">
          <div className="auth-or"><span>or</span></div>
          {socialProviders.filter(p => social.includes(p.id)).map(p => <button type="button" disabled={loading}
            className="button-quiet full-button" key={p.id} onClick={() => void signInWithProvider(p.id)}>Continue with {p.name}</button>)}
        </div>}
        <p className="auth-legal">Secure account access powered by Supabase.</p>
      </section>
    </div>
  );
}
