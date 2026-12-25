import React from 'react';
import { Star } from 'lucide-react';

interface StarRatingProps {
  size?: number;
  className?: string;
}

/**
 * Renders a single filled star icon for use next to a numeric rating.
 */
export function StarRating({ size = 14, className = '' }: StarRatingProps) {
  return (
    <Star
      className={className}
      style={{ width: size, height: size, color: 'var(--color-star)' }}
      fill="var(--color-star)"
      strokeWidth={0}
    />
  );
}
