import { useState, useEffect, useRef } from 'react';
import { LockKeyhole, Mail, X } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';

export default function AuthModal({ onClose, onAuthenticated = onClose, checkoutRequested = false }) {
  const captchaNode = useRef(null);
  const widget = useRef(null);
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaError, setCaptchaError] = useState('');
  useEffect(() => {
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
  }, []);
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

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');

    if (!isSupabaseConfigured || !supabase) {
      setError('Account sign-in is not connected yet. Add your Supabase project URL and publishable key to the deployment environment.');
      return;
    }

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
        setMode('signin');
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

  return (
    <div className="modal-backdrop auth-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="modal-close auth-close" onClick={onClose} aria-label="Close sign-in"><X /></button>
        <div className="auth-icon"><LockKeyhole size={22} /></div>
        <div className="section-kicker">YOUR NEXORA ACCOUNT</div>
        <h2 id="auth-title">{mode === 'signin' ? 'Welcome back' : 'Create your account'}</h2>
        <p className="auth-subtitle">{checkoutRequested ? 'Sign in to continue to checkout for this wallpaper.' : 'Sign in to manage your purchases and access your digital downloads.'}</p>
        <form onSubmit={submit} className="auth-form">
          <label>Email address
            <span className="auth-input"><Mail size={16}/><input name="email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></span>
          </label>
          <label>Password
            <span className="auth-input"><LockKeyhole size={16}/><input name="password" type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" /></span>
          </label>
          <div ref={captchaNode} style={{width: '100%', minHeight: 65}} />
          {captchaError && <p className="auth-error" role="alert">{captchaError}</p>}
          {error && <p className="auth-error" role="alert">{error}</p>}
          {message && <p className="auth-message" role="status">{message}</p>}
          <button className="button-primary full-button" disabled={loading || !captchaToken}>{loading ? 'Please wait...' : mode === 'signin' ? 'Sign in' : 'Create account'}</button>
        </form>
        <p className="auth-switch">{mode === 'signin' ? "Don't have an account?" : 'Already have an account?'} <button onClick={() => {setMode(mode === 'signin' ? 'signup' : 'signin');setError('');setMessage('');resetCaptcha();}}>{mode === 'signin' ? 'Create one' : 'Sign in'}</button></p>
        <p className="auth-legal">Secure account access powered by Supabase.</p>
      </section>
    </div>
  );
}
