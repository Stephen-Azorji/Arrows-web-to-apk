import React from 'react';

interface ArrowsLogoProps {
  size?: 'sm' | 'md' | 'lg';
}

export const ArrowsLogo: React.FC<ArrowsLogoProps> = ({ size = 'lg' }) => {
  const iconDim = size === 'sm' ? 32 : size === 'md' ? 40 : 52;
  const textClass =
    size === 'sm'
      ? 'text-xl tracking-tight'
      : size === 'md'
        ? 'text-2xl tracking-tight'
        : 'text-4xl sm:text-5xl tracking-[-0.03em]';

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <svg
        width={iconDim}
        height={iconDim}
        viewBox="0 0 56 56"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 drop-shadow-sm"
      >
        <rect width="56" height="56" rx="16" fill="#0F172A" />
        <rect
          x="1.5"
          y="1.5"
          width="53"
          height="53"
          rx="14.5"
          stroke="#334155"
          strokeWidth="1.5"
        />
        {/* Electric Blue Upward Arrow */}
        <path
          d="M21 38V17M21 17L14.5 23.5M21 17L27.5 23.5"
          stroke="#3B82F6"
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Bright Orange Rightward Arrow */}
        <path
          d="M27 36H41M41 36L35.5 30.5M41 36L35.5 41.5"
          stroke="#F97316"
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Subtle Corner Accent Dot */}
        <circle cx="40" cy="17" r="3" fill="#38BDF8" />
      </svg>

      <span className={`font-display font-extrabold text-[#0F172A] ${textClass}`}>
        ARROWS
      </span>
    </div>
  );
};
