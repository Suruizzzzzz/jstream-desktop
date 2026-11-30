import type { FC } from 'react';
import { useTheme } from '../context/ThemeContext';

interface ViewWatermarkProps {
  theme?: 'dark' | 'light';
  variant?: 'auto' | 'light-on-dark';
  className?: string;
}

/**
 * Subtle engraved bottom-right transparent geometric cat logo watermark for main views and onboarding.
 */
export const ViewWatermark: FC<ViewWatermarkProps> = ({
  theme: overrideTheme,
  variant = 'auto',
  className = '',
}) => {
  const { themeMode: activeTheme } = useTheme();
  const isDark =
    variant === 'light-on-dark' ? true : (overrideTheme ?? activeTheme) === 'dark';

  return (
    <img
      src="/logo-transparent.png"
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`pointer-events-none select-none absolute -bottom-10 -right-10 w-72 h-72 xl:w-80 xl:h-80 object-contain z-0 opacity-[0.045] ${
        isDark ? 'brightness-0 invert' : 'brightness-0'
      } ${className}`}
    />
  );
};
