import { hasFlag } from 'country-flag-icons';
import * as Flags from 'country-flag-icons/react/3x2';

export function CountryFlag({ countryCode, className = 'w-5 h-auto rounded-[2px]' }) {
  const code = (countryCode || '').toUpperCase();

  if (!code || !hasFlag(code)) {
    return (
      <span
        aria-hidden="true"
        className="inline-flex items-center justify-center w-5 h-3.5 text-[10px] font-medium bg-slate-100 text-slate-600 rounded-[2px]"
      >
        {code || '—'}
      </span>
    );
  }

  const FlagIcon = Flags[code];
  return <FlagIcon className={className} title={code} />;
}