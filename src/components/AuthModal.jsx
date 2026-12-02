import { useState } from 'react';
import { LockKeyhole, Mail, X } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';

export default function AuthModal({ onClose }) {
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

    setLoading(true);
    try {
      const result = mode === 'signup'
        ? await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: { emailRedirectTo: window.location.origin }
          })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password });

      if (result.error) throw result.error;

      if (mode === 'signup' && !result.data.session) {
        setMessage('Account created. Check your email to confirm your address, then sign in.');
        setMode('signin');
      } else {
        onClose();
      }
    } catch (err) {
      setError(err.message || 'We could not complete your request. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop auth-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="modal-close auth-close" onClick={onClose} aria-label="Close sign-in"><X /></button>
        <div className="auth-icon"><LockKeyhole size={22} /></div>
        <div className="section-kicker">YOUR GIFT HUB ACCOUNT</div>
        <h2 id="auth-title">{mode === 'signin' ? 'Welcome back' : 'Create your account'}</h2>
        <p className="auth-subtitle">Sign in to manage your purchases and access your digital downloads.</p>
        <form onSubmit={submit} className="auth-form">
          <label>Email address
            <span className="auth-input"><Mail size={16}/><input name="email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></span>
          </label>
          <label>Password
            <span className="auth-input"><LockKeyhole size={16}/><input name="password" type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" /></span>
          </label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          {message && <p className="auth-message" role="status">{message}</p>}
          <button className="button-primary full-button" disabled={loading}>{loading ? 'Please wait...' : mode === 'signin' ? 'Sign in' : 'Create account'}</button>
        </form>
        <p className="auth-switch">{mode === 'signin' ? "Don't have an account?" : 'Already have an account?'} <button onClick={() => {setMode(mode === 'signin' ? 'signup' : 'signin');setError('');setMessage('');}}>{mode === 'signin' ? 'Create one' : 'Sign in'}</button></p>
        <p className="auth-legal">Secure account access powered by Supabase.</p>
      </section>
    </div>
  );
}
