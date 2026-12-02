import React from 'react';
import { ArrowRight } from 'lucide-react';

/**
 * Premium Raised 3D 'View Details' Pill Button
 * Matches the reference design with near-black charcoal background,
 * subtle gold accent border, tactile 3D elevation, smooth hover lift,
 * subtle gold ambient glow, and animated right arrow.
 */
export const ViewDetailsButton = ({
  onClick,
  className = '',
  label = 'View Details',
  ariaLabel,
  title = 'View Job Details'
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
