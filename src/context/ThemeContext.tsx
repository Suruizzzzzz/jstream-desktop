import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { storageService } from '../services/storageService';
import { type ThemeMode, type ThemeFlavor, getPalette, applyPaletteToDocument } from '../constants/themes';

interface ThemeContextType {
  themeMode: ThemeMode;
  themeFlavor: ThemeFlavor;
  toggleThemeMode: (e?: React.MouseEvent) => void;
  setThemeMode: (mode: ThemeMode) => void;
  setThemeFlavor: (flavor: ThemeFlavor) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    try {
      const explicit = localStorage.getItem('jstream_theme_mode');
      if (explicit === 'dark' || explicit === 'light') return explicit;
      // Migration from old single theme key
      const legacy = localStorage.getItem('jstream_theme');
      if (legacy === 'dark' || legacy === 'light') return legacy;
      return storageService.getSettings().themeMode || 'dark';
    } catch {
      return 'dark';
    }
  });

  const [themeFlavor, setThemeFlavorState] = useState<ThemeFlavor>(() => {
    try {
      return (localStorage.getItem('jstream_theme_flavor') as ThemeFlavor) || storageService.getSettings().themeFlavor || 'default';
    } catch {
      return 'default';
    }
  });

  // Apply theme palette to document whenever mode or flavor changes
  useEffect(() => {
    const root = document.documentElement;
    const palette = getPalette(themeMode, themeFlavor);
    applyPaletteToDocument(palette, themeMode);

    // Maintain .light class for backward compatibility with existing CSS
    if (themeMode === 'light') {
      root.classList.add('light');
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
      root.classList.remove('light');
    }

    // Persist to localStorage
    try {
      localStorage.setItem('jstream_theme_mode', themeMode);
      localStorage.setItem('jstream_theme_flavor', themeFlavor);
    } catch {}
    storageService.saveSettings({ themeMode, themeFlavor });
  }, [themeMode, themeFlavor]);

  const toggleThemeMode = (e?: React.MouseEvent) => {
    const nextMode: ThemeMode = themeMode === 'dark' ? 'light' : 'dark';

    // Type definition for modern browser View Transitions API
    const doc = document as Document & {
      startViewTransition?: (callback: () => void | Promise<void>) => {
        ready: Promise<void>;
        finished: Promise<void>;
        updateCallbackDone: Promise<void>;
      };
    };

    // Fallback if View Transitions API not supported or prefers-reduced-motion
    if (
      !doc.startViewTransition ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      document.documentElement.classList.add('theme-transitioning');
      setThemeModeState(nextMode);
      setTimeout(() => {
        document.documentElement.classList.remove('theme-transitioning');
      }, 400);
      return;
    }

    // Origin coordinates for the expanding circular ripple
    const x = e ? e.clientX : window.innerWidth / 2;
    const y = e ? e.clientY : 0;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const transition = doc.startViewTransition(() => {
      setThemeModeState(nextMode);
    });

    transition.ready.then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 480,
          easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
          pseudoElement: '::view-transition-new(root)',
        }
      );
    });
  };

  const setThemeMode = (mode: ThemeMode) => {
    setThemeModeState(mode);
  };

  const setThemeFlavor = (flavor: ThemeFlavor) => {
    setThemeFlavorState(flavor);
  };

  return (
    <ThemeContext.Provider value={{ themeMode, themeFlavor, toggleThemeMode, setThemeMode, setThemeFlavor }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

// Backward compatibility hook - returns theme mode as 'theme' for existing components
export const useThemeMode = (): { theme: ThemeMode; toggleTheme: (e?: React.MouseEvent) => void; setTheme: (t: ThemeMode) => void } => {
  const { themeMode, toggleThemeMode, setThemeMode } = useTheme();
  return {
    theme: themeMode,
    toggleTheme: toggleThemeMode,
    setTheme: setThemeMode,
  };
};