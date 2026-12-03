import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MdCheck, MdClose } from 'react-icons/md';
import api from '../api';
import { Spinner } from '../components/LoadingUI';
import PasswordInput from '../components/PasswordInput';

const BG_IMAGE = "url('https://github.com/khey25/ALAM_System/blob/main/images/alamsystem_bg.jpg?raw=true')";

// Same rules as the pattern below and the backend (users/views.py PASSWORD_COMPLEXITY_REGEX)
const PASSWORD_RULES = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'One uppercase letter', test: (p) => /[A-Z]/.test(p) },
  { label: 'One lowercase letter', test: (p) => /[a-z]/.test(p) },
  { label: 'One number', test: (p) => /\d/.test(p) },
  { label: 'One special character (!@#$%^&*)', test: (p) => /[!@#$%^&*]/.test(p) },
];

const STRENGTH = [
  { label: 'Too weak', bar: 'bg-red-500', text: 'text-red-600' },
  { label: 'Too weak', bar: 'bg-red-500', text: 'text-red-600' },
  { label: 'Weak', bar: 'bg-orange-500', text: 'text-orange-600' },
  { label: 'Fair', bar: 'bg-amber-400', text: 'text-amber-600' },
  { label: 'Almost there', bar: 'bg-lime-500', text: 'text-lime-700' },
  { label: 'Strong', bar: 'bg-green-600', text: 'text-green-700' },
];

function RuleItem({ met, children }) {
  return (
    <li className={`flex items-center gap-2 text-xs transition-colors duration-200 ${met ? 'text-green-700 font-medium' : 'text-gray-500'}`}>
      <span
        key={met ? 'met' : 'unmet'}
        className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 transition-colors ${
          met ? 'check-pop bg-green-600 text-white' : 'border border-gray-300 bg-white'
        }`}
        aria-hidden="true"
      >
        {met && <MdCheck size={12} />}
      </span>
      {children}
      <span className="sr-only">{met ? '(done)' : '(not yet)'}</span>
    </li>
  );
}

export default function SetPassword() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [notification, setNotification] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [linkExpired, setLinkExpired] = useState(false);

  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const token = searchParams.get('token');
  const linkType = searchParams.get('type') === 'setup' ? 'setup' : 'forgot';

  const metCount = PASSWORD_RULES.filter((rule) => rule.test(password)).length;
  const strength = STRENGTH[metCount];
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setNotification(null);
    setLinkExpired(false);

    if (!token) {
      setLinkExpired(true);
      setNotification({ type: 'error', text: "Missing or invalid link token. Please request a new link." });
      return;
    }

    if (password !== confirmPassword) {
      setNotification({ type: 'error', text: "Passwords do not match!" });
      return;
    }

    setIsSubmitting(true);

    try {
      await api.post('users/set-password/', {
        token: token,
        password: password
      });

      setNotification({ type: 'success', text: "Password saved! Redirecting to login..." });
      setTimeout(() => navigate('/'), 2000);
    } catch (error) {
      console.error(error);
      const serverMessage =
        error.response?.data?.error ||
        "Failed to set password. The link may be invalid or expired.";
      if (error.response?.data?.expired || error.response?.status === 400) {
        setLinkExpired(true);
      }
      setNotification({ type: 'error', text: serverMessage });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-white font-sans">

      {/* LEFT SIDE: Form */}
      <div className="w-full lg:w-1/2 flex flex-col justify-center px-8 sm:px-16 md:px-24 lg:px-32 py-10 relative">
        <div className="w-full max-w-md mx-auto lg:mx-0">

          <div className="mb-8 text-left">
            <h1 className="text-2xl font-bold text-gray-900 mb-1">Set New Password</h1>
            <h2 className="text-2xl text-gray-900">Secure your ALAM System account</h2>
            <p className="mt-2 text-xs text-gray-500">
              For your security, setup and password reset links expire 10 minutes after they are sent.
            </p>
          </div>

          {!token && !notification && (
            <div className="mb-6 p-4 text-sm rounded-xl border bg-red-50 text-red-800 border-red-200">
              <p>This link is missing a valid token.</p>
              <button
                type="button"
                onClick={() => navigate(`/?view=${linkType}`)}
                className="mt-3 text-xs font-bold text-[#AF0000] hover:underline"
              >
                Request a new link →
              </button>
            </div>
          )}

          {notification && (
            <div key={notification.text} className={`fade-in mb-6 p-4 text-sm rounded-xl border ${
              notification.type === 'success'
                ? 'bg-green-50 text-green-800 border-green-200'
                : 'bg-red-50 text-red-800 border-red-200'
            }`}>
              <p>{notification.text}</p>

              {linkExpired && (
                <div className="mt-3 pt-3 border-t border-red-200 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => navigate(`/?view=${linkType}`)}
                    className="text-xs font-bold text-[#AF0000] hover:underline"
                  >
                    Request a new link →
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/')}
                    className="text-xs text-gray-600 hover:underline"
                  >
                    Back to Login
                  </button>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="new-password" className="block text-xs font-medium text-gray-800 mb-2">New Password</label>
              <PasswordInput
                id="new-password"
                required
                autoComplete="new-password"
                pattern="(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[!@#$%^&*]).{8,}"
                title="Must contain at least 8 characters, including one uppercase letter, one lowercase letter, one number, and one special character (!@#$%^&*)"
                value={password} onChange={(e) => setPassword(e.target.value)}
                aria-describedby="password-rules"
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-1 focus:ring-[#AF0000] focus:border-[#AF0000] outline-none transition-colors"
                placeholder="••••••••"
              />

              {/* Strength bar: one segment per rule met */}
              <div className="mt-3 flex items-center gap-3" aria-hidden={password.length === 0}>
                <div className="flex-1 grid grid-cols-5 gap-1.5">
                  {PASSWORD_RULES.map((rule, i) => (
                    <span
                      key={rule.label}
                      className={`h-1.5 rounded-full transition-colors duration-300 ${i < metCount ? strength.bar : 'bg-gray-200'}`}
                    />
                  ))}
                </div>
                <span className={`text-[11px] font-bold w-24 text-right ${password ? strength.text : 'text-gray-400'}`}>
                  {password ? strength.label : 'Strength'}
                </span>
              </div>

              {/* Live checklist */}
              <ul id="password-rules" className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
                {PASSWORD_RULES.map((rule) => (
                  <RuleItem key={rule.label} met={rule.test(password)}>{rule.label}</RuleItem>
                ))}
              </ul>
            </div>

            <div>
              <label htmlFor="confirm-password" className="block text-xs font-medium text-gray-800 mb-2">Confirm Password</label>
              <PasswordInput
                id="confirm-password"
                required
                autoComplete="new-password"
                value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
                aria-describedby="password-match"
                className={`w-full px-4 py-3 border rounded-xl focus:ring-1 focus:ring-[#AF0000] focus:border-[#AF0000] outline-none transition-colors ${
                  confirmPassword && !passwordsMatch ? 'border-red-300' : passwordsMatch ? 'border-green-500' : 'border-gray-300'
                }`}
                placeholder="••••••••"
              />
              {confirmPassword && (
                <p
                  id="password-match"
                  className={`mt-2 flex items-center gap-1.5 text-xs font-medium ${passwordsMatch ? 'text-green-700' : 'text-red-600'}`}
                  aria-live="polite"
                >
                  {passwordsMatch ? <MdCheck size={14} /> : <MdClose size={14} />}
                  {passwordsMatch ? 'Passwords match' : 'Passwords do not match yet'}
                </p>
              )}
            </div>

            <div className="pt-4">
              <button
                type="submit"
                disabled={isSubmitting || !token}
                className="inline-flex items-center justify-center gap-2 w-full py-3 text-white bg-[#AF0000] hover:bg-[#8A0000] disabled:opacity-60 rounded-xl font-bold tracking-wide shadow-md hover:shadow-lg transition-all"
              >
                {isSubmitting ? <><Spinner /> SAVING...</> : 'SAVE & LOGIN'}
              </button>
            </div>
          </form>

        </div>
      </div>

      {/* RIGHT SIDE: Presentation Image (slowly zooms: Ken Burns effect) */}
      <div className="hidden lg:flex w-1/2 relative bg-gray-900 overflow-hidden">
        <div className="kenburns absolute inset-0 bg-cover bg-center" style={{ backgroundImage: BG_IMAGE }} aria-hidden="true"></div>
        <div className="absolute inset-0 bg-black/60"></div>
        <div className="relative z-10 flex flex-col justify-center items-end w-full h-full p-16 text-right">
          <h3 className="text-sm font-semibold text-white tracking-widest uppercase mb-1">
            ALAM System
          </h3>
          <h1 className="text-5xl font-extrabold text-white tracking-tight mb-4">
            <span className="text-[#AF0000]">LPU - C</span> LOST & FOUND
          </h1>
          <p className="text-sm text-gray-200 max-w-md leading-relaxed">
            securely log in to our integrated recovery network and take the first step toward turning a missing item into a successful return.
          </p>
        </div>
      </div>

    </div>
  );
}
