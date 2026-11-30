import React from 'react';
import { useTheme } from '../context/ThemeContext';

interface LogoProps {
  size?: number;
  className?: string;
  showText?: boolean;
  theme?: 'dark' | 'light';
  variant?: 'auto' | 'light-on-dark';
}

/**
 * Theme-adaptive transparent JStream Geometric Cat Logo.
 * Renders crisp white lines in Dark mode (or when variant="light-on-dark")
 * and dark lines in Light mode, with no square box wrapper.
 */
export const Logo: React.FC<LogoProps> = ({
  size = 32,
  className = '',
  showText = false,
  theme: overrideTheme,
  variant = 'auto',
}) => {
  const { themeMode: contextTheme } = useTheme();
  const isDark =
    variant === 'light-on-dark' ? true : (overrideTheme ?? contextTheme) === 'dark';

  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <img
        src="/logo.png"
        alt="JStream"
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className={`shrink-0 object-contain select-none transition-all duration-200 ${
          isDark ? 'brightness-0 invert' : 'brightness-0'
        }`}
      />

      {showText && (
        <div className="flex flex-col text-left leading-none">
          <span className="font-extrabold tracking-tight text-base text-[var(--color-text)]">
            JStream
          </span>
          <span className="text-[9px] tracking-[0.22em] font-bold uppercase text-[var(--color-text-muted)] mt-0.5">
            Desktop
          </span>
        </div>
      )}
    </div>
  );
};
