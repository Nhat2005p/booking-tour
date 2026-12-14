import React from 'react';
import { Link } from 'react-router-dom';

interface LogoProps {
  variant?: 'light' | 'dark';
  showAdminTag?: boolean;
  to?: string;
}

export const Logo: React.FC<LogoProps> = ({
  variant = 'light',
  showAdminTag = false,
  to = '/',
}) => {
  const textColor = variant === 'dark' ? 'text-ivory' : 'text-navy-900';

  return (
    <Link to={to} className="inline-flex flex-col leading-none select-none">
      <span className={`font-heading text-2xl font-bold tracking-tight ${textColor}`}>
        tournow
        <span className="text-gold-500">.</span>
      </span>
      {showAdminTag && (
        <span className="mt-1 inline-flex w-fit rounded-sm bg-gold-500 px-2 py-0.5 font-body text-[11px] font-semibold text-navy-900">
          Quản trị
        </span>
      )}
    </Link>
  );
};

