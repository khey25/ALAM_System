import { useState } from 'react';
import { MdVisibility, MdVisibilityOff } from 'react-icons/md';

/**
 * Password field with a show/hide eye button.
 * Takes the same props as a normal <input> (value, onChange, pattern, className, ...).
 */
export default function PasswordInput({ className = '', style, ...inputProps }) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        {...inputProps}
        type={visible ? 'text' : 'password'}
        className={className}
        style={{ ...style, paddingRight: '3rem' }}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-400 hover:text-[#AF0000] focus-visible:text-[#AF0000] transition-colors rounded-r-xl outline-none"
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        title={visible ? 'Hide password' : 'Show password'}
      >
        {visible ? <MdVisibilityOff size={20} /> : <MdVisibility size={20} />}
      </button>
    </div>
  );
}
