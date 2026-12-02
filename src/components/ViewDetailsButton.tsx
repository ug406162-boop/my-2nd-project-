'use client';

import React from 'react';
import { ArrowRight } from 'lucide-react';

export interface ViewDetailsButtonProps {
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  className?: string;
  label?: string;
  ariaLabel?: string;
  title?: string;
}

export const ViewDetailsButton: React.FC<ViewDetailsButtonProps> = ({
  onClick,
  className = '',
  label = 'View Details',
  ariaLabel,
  title = 'View Job Details',
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={ariaLabel || label}
      className={`btn-view-details group ${className}`}
    >
      <span className="leading-none">{label}</span>
      <ArrowRight
        className="w-3.5 h-3.5 text-white shrink-0 btn-view-details-arrow"
        aria-hidden="true"
      />
    </button>
  );
};

export default ViewDetailsButton;
