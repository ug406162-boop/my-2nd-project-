import React from 'react';
import { ArrowLeft } from 'lucide-react';

/**
 * Reusable Premium 3D 'Back' Pill Button
 *
 * Style requirements:
 * - Background: pure black (#000000)
 * - Text: white (#FFFFFF)
 * - Back arrow: white, positioned before the text
 * - Rounded pill shape (border-radius: 9999px)
 * - Padding: ~12px 22px
 * - Font weight: 500-600
 * - Subtle muted-gold border (#B59A63)
 * - Soft layered 3D shadow: 0 5px 12px rgba(0, 0, 0, 0.25)
 * - 3D Hover: lift upward ~3px, deeper shadow, subtle gold highlight
 * - Active / Click: gently press down ~1px
 * - Reduced motion respected
 */
export const BackButton = ({
  onClick,
  children = 'Back',
  className = '',
  ariaLabel,
  type = 'button',
  ...rest
}) => {
  const handleClick = (e) => {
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
