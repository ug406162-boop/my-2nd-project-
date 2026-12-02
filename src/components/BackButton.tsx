'use client';

import React from 'react';
import { ArrowLeft } from 'lucide-react';

export interface BackButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  children?: React.ReactNode;
  className?: string;
  ariaLabel?: string;
  type?: 'button' | 'submit' | 'reset';
}

export const BackButton: React.FC<BackButtonProps> = ({
  onClick,
  children = 'Back',
  className = '',
  ariaLabel,
  type = 'button',
  ...rest
}) => {
  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (onClick) {
      onClick(e);
    } else if (typeof window !== 'undefined' && window.history.length > 1) {
      window.history.back();
    }
  };

  return (
    <button
      type={type}
      onClick={handleClick}
      aria-label={ariaLabel || (typeof children === 'string' ? children : 'Back')}
      className={`btn-back ${className}`.trim()}
      {...rest}
    >
      <ArrowLeft className="btn-back-arrow w-4 h-4 text-white shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </button>
  );
};

export default BackButton;
