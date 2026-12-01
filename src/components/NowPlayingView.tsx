import { useEffect, useRef, type FC } from 'react';
import * as THREE from 'three';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  ListMusic,
  Music,
  AlertCircle,
  Mic2,
  Upload,
  Loader2,
  Code2,
} from 'lucide-react';
import { useMemo } from 'react';
import { usePlayer } from '../context/PlayerContext';
import { useTheme } from '../context/ThemeContext';
import { Track } from '../types/music';
import { ViewWatermark } from './ViewWatermark';
import { formatLyricToSyntax } from '../utils/syntaxLyrics';

function formatTime(seconds: number): string {
  if (!seconds || isNaN(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

interface NowPlayingViewProps {
  onBackToLibrary?: () => void;
  onOpenAddToPlaylist?: (track: Track) => void;
  isRightPanelOpen?: boolean;
}

const LyricsView: FC = () => {
  const { lyricsData, currentTime, isLyricsLoading, seekTo, importLrcFile, currentTrack, lyricsStyle, setLyricsStyle } = usePlayer();
  const { themeMode } = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const activeLineRef = useRef<HTMLDivElement>(null);

  const isDark = themeMode === 'dark';

  const activeIndex = useMemo(() => {
    if (!lyricsData || !lyricsData.synced || lyricsData.lines.length === 0) return -1;
    return lyricsData.lines.findIndex((line, i) => {
      const nextLine = lyricsData.lines[i + 1];
      return line.time <= currentTime && (!nextLine || currentTime < nextLine.time);
    });
  }, [lyricsData, currentTime]);

  useEffect(() => {
    if (activeLineRef.current && containerRef.current) {
      const container = containerRef.current;
      const activeEl = activeLineRef.current;
      // Scroll target positioning to center active line smoothly in viewport
      const targetScrollTop = activeEl.offsetTop - container.clientHeight / 2 + activeEl.clientHeight / 2;
      container.scrollTo({ top: Math.max(0, targetScrollTop), behavior: 'smooth' });
    }
  }, [activeIndex]);

  if (isLyricsLoading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center space-y-4 w-full h-full bg-[var(--color-bg)]">
        <Loader2 className="w-10 h-10 animate-spin text-[var(--color-primary)]" />
        <p className="text-sm font-medium text-[var(--color-text-muted)] animate-pulse">Syncing lyrics...</p>
      </div>
    );
  }

  if (!lyricsData || lyricsData.lines.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-6 w-full h-full bg-[var(--color-bg)]">
        <div className="w-16 h-16 rounded-full bg-[var(--color-surface-elevated)] border border-[var(--color-border)] flex items-center justify-center shadow-sm">
          <Mic2 className="w-8 h-8 text-[var(--color-text-dim)]" />
        </div>
        <div className="space-y-2">
          <h3 className="text-xl font-bold text-[var(--color-text-primary)]">No Lyrics Found</h3>
          <p className="text-sm text-[var(--color-text-muted)] max-w-xs mx-auto">
            We couldn't find any lyrics for this track automatically.
          </p>
        </div>
        <button
          onClick={importLrcFile}
          className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[var(--color-primary)] text-[var(--color-on-primary)] font-bold text-sm shadow-lg hover:opacity-90 active:scale-95 transition-all"
        >
          <Upload className="w-4 h-4" />
          Import .lrc file
        </button>
      </div>
    );
  }

  const syntaxLines = lyricsStyle === 'syntax'
    ? lyricsData.lines.map((line, i) => formatLyricToSyntax(line, i))
    : [];

  return (
    <div className="flex-1 flex flex-col h-full w-full overflow-hidden relative bg-transparent p-4 md:p-8">
      {lyricsStyle === 'original' ? (
        /* Original Mode - Unaltered Layout */
        <div className="flex-1 flex flex-col h-full w-full overflow-hidden relative">
          {/* Mini Mode Toggle Overlay */}
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-40 flex items-center p-1 bg-[var(--color-surface)]/80 backdrop-blur-md border border-[var(--color-border)] rounded-full shadow-lg">
            <button
              onClick={() => setLyricsStyle('original')}
              className="flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-sm"
            >
              Original
            </button>
            <button
              onClick={() => setLyricsStyle('syntax')}
              className="flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-all"
            >
              <Code2 className="w-3 h-3" />
              Syntax
            </button>
          </div>

          <div
            ref={containerRef}
            className="flex-1 overflow-y-auto pl-12 pr-8 md:pl-16 md:pr-12 pt-32 pb-40 scrollbar-hide scroll-smooth"
          >
            <div className="w-full max-w-3xl flex flex-col space-y-4 md:space-y-5 mx-auto">
              {currentTrack && (
                <div className="pb-8 border-b border-[var(--color-border)]/50 mb-4">
                  <h2 className="text-3xl md:text-5xl font-black text-[var(--color-text-primary)] tracking-tight">
                    {currentTrack.title}
                  </h2>
                  <p className="text-lg md:text-xl font-semibold text-[var(--color-text-secondary)] mt-2">
                    {currentTrack.artist}
                  </p>
                </div>
              )}

              {lyricsData.lines.map((line, index) => {
                const isActive = index === activeIndex;
                const isPast = activeIndex !== -1 && index < activeIndex;

                return (
                  <div
                    key={index}
                    ref={isActive ? activeLineRef : null}
                    onClick={() => lyricsData.synced && seekTo(line.time)}
                    className="relative group text-left cursor-pointer py-1 select-none transition-all duration-300"
                  >
                    {lyricsData.synced && (
                      <div className="absolute -left-7 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 text-[11px] font-mono text-[var(--color-text-muted)] pointer-events-none">
                        <Play className="w-3 h-3 fill-current text-[var(--color-primary)]" />
                      </div>
                    )}

                    <span
                      className={`
                        block font-bold tracking-tight text-2xl md:text-3xl leading-snug md:leading-relaxed transition-all duration-300
                        ${isActive
                          ? isDark
                            ? 'text-white font-extrabold text-3xl md:text-4xl drop-shadow-[0_0_20px_rgba(255,255,255,0.35)]'
                            : 'text-zinc-950 font-extrabold text-3xl md:text-4xl'
                          : isPast
                            ? isDark
                              ? 'text-white/30 font-bold group-hover:text-white/70'
                              : 'text-zinc-400/60 font-bold group-hover:text-zinc-600'
                            : isDark
                              ? 'text-white/50 font-bold group-hover:text-white/80'
                              : 'text-zinc-400 font-bold group-hover:text-zinc-700'
                        }
                        ${!lyricsData.synced ? 'text-[var(--color-text-primary)] font-bold text-2xl md:text-3xl opacity-100' : ''}
                      `}
                    >
                      {line.text}
                    </span>
                  </div>
                );
              })}

              <div className="h-64" />
            </div>
          </div>
        </div>
      ) : (
        /* Syntax Mode - Floating on Canvas (no IDE box) */
        <div className="flex-1 flex flex-col h-full w-full overflow-hidden relative">
          {/* Minimal Toggle Overlay - same position as Original Mode */}
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-40 flex items-center p-1 bg-[var(--color-surface)]/80 backdrop-blur-md border border-[var(--color-border)] rounded-full shadow-lg">
            <button
              onClick={() => setLyricsStyle('original')}
              className="flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-all"
            >
              Original
            </button>
            <button
              onClick={() => setLyricsStyle('syntax')}
              className="flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-sm"
            >
              <Code2 className="w-3 h-3" />
              Syntax
            </button>
          </div>

          {/* Scrollable Lyric Canvas - same layout as Original Mode */}
          <div
            ref={containerRef}
            className="flex-1 overflow-y-auto pl-12 pr-8 md:pl-16 md:pr-12 pt-32 pb-40 scrollbar-hide scroll-smooth"
          >
            <div className="w-full max-w-3xl flex flex-col space-y-4 md:space-y-5 mx-auto">
              {/* Header Track Context Info */}
              {currentTrack && (
                <div className="pb-8 border-b border-[var(--color-border)]/50 mb-4">
                  <h2 className="text-3xl md:text-5xl font-black text-[var(--color-text-primary)] tracking-tight">
                    {currentTrack.title}
                  </h2>
                  <p className="text-lg md:text-xl font-semibold text-[var(--color-text-secondary)] mt-2">
                    {currentTrack.artist}
                  </p>
                </div>
              )}

              {/* Syntax Lyrics - Large, Readable, Floating */}
              {syntaxLines.map((line, index) => {
                const isActive = index === activeIndex;
                const isPast = activeIndex !== -1 && index < activeIndex;
                const nextLine = lyricsData.lines[index + 1];
                const gap = nextLine ? Math.max(0.4, nextLine.time - line.time) : 3;

                // Fast, snappy kinetic typing reveal duration capped at 1.8s
                const typingDuration = Math.min(gap * 0.65, 1.8);

                const isCommentLine = line.tokens.length === 1 && line.tokens[0].type === 'comment';

                let progress = 1;
                if (isActive && !isCommentLine) {
                  progress = Math.min(1, Math.max(0, (currentTime - line.time) / typingDuration));
                }

                return (
                  <div
                    key={index}
                    ref={isActive ? activeLineRef : null}
                    onClick={() => seekTo(line.time)}
                    className={`relative group text-left cursor-pointer py-1 select-none transition-all duration-300 ${
                      isActive
                        ? 'opacity-100'
                        : isPast
                          ? 'opacity-30 group-hover:opacity-60'
                          : 'opacity-25 group-hover:opacity-50'
                    }`}
                  >
                    {/* Tokens with IDE Syntax Highlighting - Large & Readable */}
                    <span
                      className={`
                        block font-mono leading-relaxed tracking-wide transition-all duration-300
                        ${isActive
                          ? 'text-2xl md:text-3xl font-bold drop-shadow-[0_0_20px_rgba(168,85,247,0.4)]'
                          : isPast
                            ? 'text-lg md:text-xl font-medium'
                            : 'text-lg md:text-xl font-medium'
                        }
                      `}
                    >
                      {line.tokens.map((token, tIdx) => {
                        const allTokensText = line.tokens.map((t) => t.text).join('');
                        const tokenStartIndex = line.tokens.slice(0, tIdx).map((t) => t.text).join('').length;
                        const tokenEndIndex = tokenStartIndex + token.text.length;
                        const charCount = allTokensText.length;
                        const revealedChars = Math.floor(progress * charCount);

                        let displayValue = token.text;
                        let showCursor = false;

                        if (isActive && !isCommentLine && progress < 1) {
                          if (revealedChars < tokenStartIndex) {
                            displayValue = '';
                          } else if (revealedChars < tokenEndIndex) {
                            displayValue = token.text.slice(0, revealedChars - tokenStartIndex);
                            showCursor = true;
                          }
                        }

                        let colorClass = '';
                        if (token.type === 'keyword') colorClass = 'text-[var(--color-accent)] font-bold';
                        else if (token.type === 'method') colorClass = 'text-[#A78BFA] dark:text-[#A78BFA] light:text-[#7C3AED]';
                        else if (token.type === 'string') colorClass = 'text-[#FBBF24] dark:text-[#FBBF24] light:text-[#D97706]';
                        else if (token.type === 'comment') colorClass = 'text-[var(--color-text-dim)] italic font-normal';
                        else if (token.type === 'punctuation' || token.type === 'number') colorClass = 'text-[var(--color-text-dim)]';
                        else colorClass = isDark ? 'text-white' : 'text-zinc-900';

                        return (
                          <span
                            key={tIdx}
                            className={`relative whitespace-pre ${colorClass} ${
                              isActive && token.type !== 'comment' ? 'drop-shadow-[0_0_8px_rgba(168,85,247,0.3)]' : ''
                            }`}
                          >
                            {displayValue}
                            {showCursor && (
                              <span className="inline-block w-[2px] h-5 ml-0.5 bg-[var(--color-accent)] animate-pulse align-middle shadow-[0_0_8px_var(--color-accent)]" />
                            )}
                          </span>
                        );
                      })}
                    </span>
                  </div>
                );
              })}

              <div className="h-64" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const NowPlayingView: FC<NowPlayingViewProps> = ({
  isRightPanelOpen: propIsRightPanelOpen,
}) => {
  const { themeMode } = useTheme();
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    shuffle,
    repeat,
    autoplay,
    queue,
    queueIndex,
    audioState,
    isRightPanelOpen: contextIsRightPanelOpen,
    toggleRightPanel,
    playTrack,
    togglePlayPause,
    nextTrack,
    prevTrack,
    seekTo,
    toggleShuffle,
    toggleRepeat,
    showLyrics,
    toggleLyrics,
  } = usePlayer();

  const isRightPanelOpen = propIsRightPanelOpen !== undefined ? propIsRightPanelOpen : contextIsRightPanelOpen;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isDark = themeMode === 'dark';

  // Three.js Studio Turntable + Full-Bleed 3D Particle-Wave Visualizer
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // 1. Scene, Camera, WebGL Renderer
    const width = container.clientWidth || 400;
    const height = container.clientHeight || 400;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    camera.position.set(0, 11.5, 14.5);
    camera.lookAt(0, -0.2, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isDark ? 1.2 : 1.15;

    // Transparent WebGL background so main workspace watermark renders cleanly behind stage
    renderer.setClearColor(0x000000, 0);

    container.innerHTML = '';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    // 2. Studio Lighting (soft ambient + warm directional key + cool fill + edge rim)
    const ambientLight = new THREE.AmbientLight(0xffffff, isDark ? 0.75 : 0.65);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xfff6ed, isDark ? 1.8 : 1.6);
    keyLight.position.set(-7, 15, 9);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe5f0ff, isDark ? 0.85 : 0.45);
    fillLight.position.set(8, 11, -7);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, isDark ? 0.7 : 0.6);
    rimLight.position.set(0, 4, -12);
    scene.add(rimLight);

    // 3. Soft Ground Contact Shadow (grounded underneath the plinth)
    const createContactShadowTexture = () => {
      const sCanvas = document.createElement('canvas');
      sCanvas.width = 512;
      sCanvas.height = 512;
      const sCtx = sCanvas.getContext('2d');
      if (sCtx) {
        sCtx.clearRect(0, 0, 512, 512);
        const grad = sCtx.createRadialGradient(256, 256, 45, 256, 256, 245);
        grad.addColorStop(0, 'rgba(0, 0, 0, 0.45)');
        grad.addColorStop(0.35, 'rgba(0, 0, 0, 0.28)');
        grad.addColorStop(0.68, 'rgba(0, 0, 0, 0.10)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
        sCtx.fillStyle = grad;
        sCtx.fillRect(0, 0, 512, 512);
      }
      const tex = new THREE.CanvasTexture(sCanvas);
      return tex;
    };
    const shadowTexture = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(13.8, 12.8);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      opacity: isDark ? 0.35 : 0.45,
      depthWrite: false,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.set(0, -0.62, 0.2);
    scene.add(shadowMesh);

    // 4. 3D Architectural Particle-Wave Field (THREE.Points) - Full-Bleed with No Cutoff Box
    const createCircleTexture = () => {
      const pCanvas = document.createElement('canvas');
      pCanvas.width = 64;
      pCanvas.height = 64;
      const pCtx = pCanvas.getContext('2d');
      if (pCtx) {
        pCtx.clearRect(0, 0, 64, 64);
        const grad = pCtx.createRadialGradient(32, 32, 0, 32, 32, 30);
        grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
        grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.7)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
        pCtx.fillStyle = grad;
        pCtx.beginPath();
        pCtx.arc(32, 32, 30, 0, Math.PI * 2);
        pCtx.fill();
      }
      const tex = new THREE.CanvasTexture(pCanvas);
      tex.minFilter = THREE.LinearFilter;
      return tex;
    };
    const particleTexture = createCircleTexture();

    // Broad lateral and depth spread so particles extend seamlessly across the entire view
    const GRID_X = 64;
    const GRID_Z = 52;
    const pointCount = GRID_X * GRID_Z;
    const positions = new Float32Array(pointCount * 3);
    const basePositions = new Float32Array(pointCount * 3);
    const colors = new Float32Array(pointCount * 3);

    const bgCol = isDark ? new THREE.Color(0x141414) : new THREE.Color(0xf7f7f5);
    const dotCol = isDark ? new THREE.Color(0xf4f4f2) : new THREE.Color(0x1c1c1c);

    let idx = 0;
    for (let r = 0; r < GRID_Z; r++) {
      // z spans from -46 (horizon) to +22 (foreground)
      const z = -46 + (r / (GRID_Z - 1)) * 68;

      // Smooth cosine distance fade towards near & far horizon boundaries
      const edgeZFar = z < 0 ? Math.cos((Math.PI / 2) * Math.min(1, Math.abs(z) / 44)) : 1.0;
      const edgeZNear = z > 0 ? Math.cos((Math.PI / 2) * Math.min(1, z / 20)) : 1.0;

      for (let c = 0; c < GRID_X; c++) {
        // x spans from -54 to +54
        const x = -54 + (c / (GRID_X - 1)) * 108;
        const edgeX = Math.cos((Math.PI / 2) * Math.min(1, Math.abs(x) / 52));

        const boundaryFade = Math.max(0, edgeX * edgeZFar * edgeZNear);

        // Gentle vignette directly under the center turntable
        const centerDist = Math.sqrt(Math.pow(x * 0.28, 2) + Math.pow(z * 0.3, 2));
        const centerVignette = Math.min(1.0, 0.35 + 0.65 * centerDist);
        const combinedFade = Math.max(0, Math.min(1.0, boundaryFade * centerVignette));

        positions[idx * 3] = x;
        positions[idx * 3 + 1] = -1.65;
        positions[idx * 3 + 2] = z;

        basePositions[idx * 3] = x;
        basePositions[idx * 3 + 1] = -1.65;
        basePositions[idx * 3 + 2] = z;

        // Smoothly lerp vertex color from background color to dot color
        const ptCol = bgCol.clone().lerp(dotCol, combinedFade);
        colors[idx * 3] = ptCol.r;
        colors[idx * 3 + 1] = ptCol.g;
        colors[idx * 3 + 2] = ptCol.b;

        idx++;
      }
    }

    const particlesGeo = new THREE.BufferGeometry();
    particlesGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    particlesGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    // Material configured with user-specified opacities: 0.25 on #F7F7F5 in Light Mode, 0.22 on #141414 in Dark Mode
    const particlesMat = new THREE.PointsMaterial({
      size: isDark ? 0.26 : 0.25,
      map: particleTexture,
      transparent: true,
      opacity: isDark ? 0.22 : 0.25,
      vertexColors: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });

    const particleField = new THREE.Points(particlesGeo, particlesMat);
    scene.add(particleField);

    // 5. Studio-Grade Industrial Turntable Deck (Dieter Rams / Teenage Engineering inspired)
    const turntableGroup = new THREE.Group();
    turntableGroup.position.set(0, 0, 0);
    scene.add(turntableGroup);

    // Plinth (Base Deck):
    // Dark Mode: sleek dark matte obsidian (#181818, roughness: 0.38, metalness: 0.18)
    // Light Mode: crisp warm-white / light-ceramic (#EAEAE6, roughness: 0.35, metalness: 0.12)
    const plinthGeo = new THREE.BoxGeometry(10.6, 0.62, 9.8);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x181818 : 0xeaeae6,
      roughness: isDark ? 0.38 : 0.35,
      metalness: isDark ? 0.18 : 0.12,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -0.05;
    turntableGroup.add(plinth);

    // Chamfered lower bevel deck:
    // Dark Mode: dark obsidian (#111111)
    // Light Mode: dark anodized charcoal trim/bevel (#222224)
    const bevelGeo = new THREE.BoxGeometry(10.9, 0.16, 10.1);
    const bevelMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x111111 : 0x222224,
      roughness: isDark ? 0.5 : 0.42,
      metalness: isDark ? 0.2 : 0.45,
    });
    const bevelDeck = new THREE.Mesh(bevelGeo, bevelMat);
    bevelDeck.position.y = -0.4;
    turntableGroup.add(bevelDeck);

    // 4 Dampening Rubber Feet
    const footGeo = new THREE.CylinderGeometry(0.42, 0.38, 0.22, 24);
    const footMat = new THREE.MeshStandardMaterial({
      color: 0x111111,
      roughness: 0.9,
      metalness: 0.05,
    });
    const footCoords = [
      [-4.5, -4.1],
      [4.5, -4.1],
      [-4.5, 4.1],
      [4.5, 4.1],
    ];
    footCoords.forEach(([fx, fz]) => {
      const foot = new THREE.Mesh(footGeo, footMat);
      foot.position.set(fx, -0.5, fz);
      turntableGroup.add(foot);
    });

    // Recessed Matte Obsidian Platter Well
    const wellGeo = new THREE.CylinderGeometry(4.55, 4.55, 0.04, 64);
    const wellMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x121212 : 0x222224,
      roughness: isDark ? 0.7 : 0.55,
      metalness: isDark ? 0.1 : 0.25,
    });
    const platterWell = new THREE.Mesh(wellGeo, wellMat);
    platterWell.position.set(-0.6, 0.26, 0);
    turntableGroup.add(platterWell);

    // Machined Power / Pitch Knurled Dial
    const dialGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.16, 32);
    const dialMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0xeeeeee : 0x28282a,
      metalness: isDark ? 0.95 : 0.85,
      roughness: isDark ? 0.12 : 0.22,
    });
    const dial = new THREE.Mesh(dialGeo, dialMat);
    dial.position.set(-4.2, 0.34, 3.8);
    turntableGroup.add(dial);

    // Minimalist Studio Status LED
    const ledGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.04, 16);
    const ledMat = new THREE.MeshBasicMaterial({
      color: isPlaying ? (isDark ? 0xffffff : 0x111111) : 0x777777,
    });
    const led = new THREE.Mesh(ledGeo, ledMat);
    led.position.set(-4.2, 0.3, 4.3);
    turntableGroup.add(led);

    // Tonearm Mounting Base Plate (dark charcoal in light mode, dark metallic in dark mode)
    const armPlateGeo = new THREE.CylinderGeometry(1.6, 1.6, 0.04, 48);
    const armPlateMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x222222 : 0x28282a,
      metalness: isDark ? 0.85 : 0.65,
      roughness: isDark ? 0.22 : 0.32,
    });
    const armPlate = new THREE.Mesh(armPlateGeo, armPlateMat);
    armPlate.position.set(3.8, 0.28, -2.5);
    turntableGroup.add(armPlate);

    // Tonearm Rest Post
    const restPostGeo = new THREE.CylinderGeometry(0.07, 0.09, 0.5, 16);
    const restPostMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0xcccccc : 0x333336,
      metalness: 0.9,
      roughness: 0.2,
    });
    const restPost = new THREE.Mesh(restPostGeo, restPostMat);
    restPost.position.set(3.0, 0.48, 1.2);
    turntableGroup.add(restPost);

    // Platter Ring:
    // Dark Mode: 0x262626
    // Light Mode: silver metallic platter ring (#B8B8B4, metalness: 0.85, roughness: 0.18)
    const platterGeo = new THREE.CylinderGeometry(4.35, 4.35, 0.38, 64);
    const platterMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x262626 : 0xb8b8b4,
      roughness: 0.18,
      metalness: isDark ? 0.8 : 0.85,
    });
    const platter = new THREE.Mesh(platterGeo, platterMat);
    platter.position.set(-0.6, 0.22, 0);
    turntableGroup.add(platter);

    // Recessed Dark Anti-Static Slipmat
    const matGeo = new THREE.CylinderGeometry(4.18, 4.18, 0.04, 64);
    const matMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x121212 : 0x1a1a1c,
      roughness: 0.95,
      metalness: 0.05,
    });
    const slipmat = new THREE.Mesh(matGeo, matMat);
    slipmat.position.set(-0.6, 0.42, 0);
    turntableGroup.add(slipmat);

    // Spinning Vinyl Group
    const vinylGroup = new THREE.Group();
    vinylGroup.position.set(-0.6, 0.45, 0);
    turntableGroup.add(vinylGroup);

    // Deep Glossy Black Vinyl Record
    const vinylGeo = new THREE.CylinderGeometry(3.96, 3.96, 0.06, 64);
    const vinylMat = new THREE.MeshStandardMaterial({
      color: 0x090909,
      roughness: 0.22,
      metalness: 0.65,
    });
    const vinylMesh = new THREE.Mesh(vinylGeo, vinylMat);
    vinylGroup.add(vinylMesh);

    // Concentric Reflective Groove Rings
    const grooveRadii = [1.72, 2.15, 2.58, 3.02, 3.45, 3.88];
    grooveRadii.forEach((r) => {
      const ringGeo = new THREE.RingGeometry(r, r + 0.035, 64);
      const ringMat = new THREE.MeshStandardMaterial({
        color: isDark ? 0x181818 : 0x1e1e1e,
        roughness: 0.14,
        metalness: 0.82,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.032;
      vinylGroup.add(ring);
    });

    // Chrome Center Spindle
    const spindleGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.44, 32);
    const spindleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.98,
      roughness: 0.06,
    });
    const spindle = new THREE.Mesh(spindleGeo, spindleMat);
    spindle.position.y = 0.22;
    vinylGroup.add(spindle);

    // Crisp Center Label Texture via 512x512 Canvas
    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 512;
    labelCanvas.height = 512;
    const ctx = labelCanvas.getContext('2d');
    const labelTexture = new THREE.CanvasTexture(labelCanvas);

    const updateLabelCanvas = () => {
      if (!ctx) return;
      ctx.fillStyle = isDark ? '#181818' : '#f2f2f0';
      ctx.fillRect(0, 0, 512, 512);

      ctx.strokeStyle = isDark ? '#333333' : '#cececa';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(256, 256, 240, 0, Math.PI * 2);
      ctx.stroke();

      const artworkUri = currentTrack?.thumbnail || currentTrack?.local_artwork_uri;
      if (artworkUri) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = artworkUri;
        img.onload = () => {
          ctx.save();
          ctx.beginPath();
          ctx.arc(256, 256, 175, 0, Math.PI * 2);
          ctx.clip();
          ctx.drawImage(img, 256 - 175, 256 - 175, 350, 350);
          ctx.restore();
          labelTexture.needsUpdate = true;
        };
      } else {
        ctx.font = 'bold 20px "JetBrains Mono", monospace';
        ctx.fillStyle = isDark ? '#888888' : '#777777';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('JSTREAM • 33⅓ RPM', 256, 336);

        const logoImg = new Image();
        logoImg.src = isDark ? '/logo-dark.png' : '/logo-light.png';
        logoImg.onload = () => {
          ctx.save();
          ctx.drawImage(logoImg, 256 - 72, 162, 144, 144);
          ctx.fillStyle = '#0a0a0a';
          ctx.beginPath();
          ctx.arc(256, 256, 24, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          labelTexture.needsUpdate = true;
        };
        labelTexture.needsUpdate = true;
      }

      // Center hole cutout in canvas
      ctx.fillStyle = '#0a0a0a';
      ctx.beginPath();
      ctx.arc(256, 256, 24, 0, Math.PI * 2);
      ctx.fill();
      labelTexture.needsUpdate = true;
    };

    updateLabelCanvas();

    const labelGeo = new THREE.CylinderGeometry(1.42, 1.42, 0.065, 48);
    const labelMat = new THREE.MeshStandardMaterial({
      map: labelTexture,
      roughness: 0.35,
      metalness: 0.1,
    });
    const labelMesh = new THREE.Mesh(labelGeo, labelMat);
    vinylGroup.add(labelMesh);

    // Detailed Articulated Tonearm Assembly
    const tonearmPivot = new THREE.Group();
    tonearmPivot.position.set(3.8, 0.54, -2.5);
    turntableGroup.add(tonearmPivot);

    // Gimbal housing
    const gimbalGeo = new THREE.CylinderGeometry(0.5, 0.56, 0.54, 32);
    const gimbalMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0xdddddd : 0xe8e8e8,
      metalness: 0.95,
      roughness: 0.12,
    });
    const gimbal = new THREE.Mesh(gimbalGeo, gimbalMat);
    tonearmPivot.add(gimbal);

    // Counterweight cylinder
    const counterweightGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.62, 32);
    const counterweightMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x333333 : 0x242426,
      metalness: 0.92,
      roughness: 0.22,
    });
    const counterweight = new THREE.Mesh(counterweightGeo, counterweightMat);
    counterweight.rotation.x = Math.PI / 2;
    counterweight.position.set(0, 0.14, -1.1);
    tonearmPivot.add(counterweight);

    // Precision chrome arm tube
    const armTubeGeo = new THREE.CylinderGeometry(0.042, 0.042, 4.7, 16);
    const armTubeMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0xf5f5f5 : 0xd8d8d8,
      metalness: 0.96,
      roughness: 0.08,
    });
    const armTube = new THREE.Mesh(armTubeGeo, armTubeMat);
    armTube.rotation.x = Math.PI / 2;
    armTube.position.set(-1.8, 0.26, 2.0);
    armTube.rotation.z = 0.44;
    tonearmPivot.add(armTube);

    // Angled Headshell & Stylus Cartridge
    const headshellGeo = new THREE.BoxGeometry(0.28, 0.14, 0.52);
    const headshellMat = new THREE.MeshStandardMaterial({
      color: 0x111111,
      roughness: 0.3,
      metalness: 0.6,
    });
    const headshell = new THREE.Mesh(headshellGeo, headshellMat);
    headshell.position.set(-3.4, 0.22, 3.8);
    headshell.rotation.y = 0.36;
    tonearmPivot.add(headshell);

    // 6. Smooth Camera, Motor Inertia & Wave Animation Loop
    let animationFrameId: number;
    let vinylSpeed = 0;
    const targetSpeed = 0.035; // 33.3 RPM aesthetic rotation
    let armAngle = 0; // 0 = rest post, 0.37 = on outer vinyl groove
    let wavePhase = 0;

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);

      // Smooth vinyl disc spin-up / deceleration
      if (isPlaying) {
        vinylSpeed = THREE.MathUtils.lerp(vinylSpeed, targetSpeed, 0.045);
      } else {
        vinylSpeed = THREE.MathUtils.lerp(vinylSpeed, 0, 0.035);
      }
      vinylGroup.rotation.y += vinylSpeed;

      // Smooth tonearm motion
      const targetArm = isPlaying ? 0.37 : 0.0;
      armAngle = THREE.MathUtils.lerp(armAngle, targetArm, 0.04);
      tonearmPivot.rotation.y = armAngle;

      // 3D Particle-Wave Terrain Animation
      wavePhase += isPlaying ? 0.022 : 0.014;
      const amp1 = isPlaying ? 0.42 : 0.26;
      const amp2 = isPlaying ? 0.22 : 0.14;

      const posAttr = particlesGeo.attributes.position as THREE.BufferAttribute;
      const posArr = posAttr.array as Float32Array;

      for (let i = 0; i < pointCount; i++) {
        const bx = basePositions[i * 3];
        const bz = basePositions[i * 3 + 2];
        const w1 = Math.sin(bx * 0.22 + wavePhase * 1.1) * Math.cos(bz * 0.2 + wavePhase * 0.7) * amp1;
        const w2 = Math.sin((bx + bz) * 0.16 + wavePhase * 0.9) * amp2;
        posArr[i * 3 + 1] = -1.65 + w1 + w2;
      }
      posAttr.needsUpdate = true;

      renderer.render(scene, camera);
    };

    animate();

    // 7. Responsive Resize Handling via ResizeObserver
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width: w, height: h } = entry.contentRect;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        }
      }
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      cancelAnimationFrame(animationFrameId);
      labelTexture.dispose();
      particleTexture.dispose();
      shadowTexture.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      particlesGeo.dispose();
      particlesMat.dispose();
      renderer.dispose();
      if (container && renderer.domElement) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [isPlaying, isDark, currentTrack, isRightPanelOpen, showLyrics]);

  // Scrub slider click/drag handler
  const scrubBarRef = useRef<HTMLDivElement | null>(null);
  const handleScrubClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!scrubBarRef.current || duration <= 0) return;
    const rect = scrubBarRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const newPercent = Math.max(0, Math.min(1, clickX / rect.width));
    seekTo(newPercent * duration);
  };

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden select-none relative">
      {/* Floating Top-Right Action Bar (Lyrics & Queue Controls) */}
      <div className="absolute top-4 right-5 z-30 flex items-center gap-2">
        <button
          onClick={toggleLyrics}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all shadow-sm border ${
            showLyrics
              ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] border-transparent shadow-md'
              : 'bg-[var(--color-surface)]/90 backdrop-blur-md border-[var(--color-border)] text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)]'
          }`}
          title={showLyrics ? 'Hide Synced Lyrics' : 'Show Synced Lyrics'}
        >
          <Mic2 className="w-3.5 h-3.5" />
          <span>Lyrics</span>
        </button>

        <button
          onClick={toggleRightPanel}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all shadow-sm border ${
            isRightPanelOpen
              ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] border-transparent shadow-md'
              : 'bg-[var(--color-surface)]/90 backdrop-blur-md border-[var(--color-border)] text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)]'
          }`}
          title={isRightPanelOpen ? 'Close Queue Inspector (Ctrl+I)' : 'Open Queue Inspector (Ctrl+I)'}
        >
          <ListMusic className="w-3.5 h-3.5" />
          <span>Queue ({queue.length})</span>
        </button>
      </div>

      {/* Main Workspace */}
      {isRightPanelOpen ? (
        /* Collapsed Clean 1-Column Layout: Centered 3D Turntable / Lyrics + Track Title */
        <div className="flex-1 relative flex flex-col items-center justify-center overflow-hidden">
          {/* Full-Bleed 3D Turntable or Synced Lyrics Stage */}
          <div className="absolute inset-0 w-full h-full pb-20">
            {showLyrics ? (
              <LyricsView />
            ) : (
              <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
            )}
          </div>

          {/* Centered Track Info Floating Cleanly at Bottom */}
          <div className="absolute bottom-8 left-0 right-0 text-center space-y-1.5 z-20 max-w-lg mx-auto px-4 pointer-events-none">
            {audioState === 'error' && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider border mb-1 pointer-events-auto bg-rose-500/10 border-rose-500/20 text-[#E5484D]">
                <AlertCircle className="w-3 h-3 text-[#E5484D]" />
                <span>Audio Error</span>
              </div>
            )}

            <h1 className="text-2xl sm:text-3xl font-black text-[var(--color-text-primary)] tracking-tight leading-tight line-clamp-1 pointer-events-auto">
              {currentTrack?.title || 'No Track Selected'}
            </h1>
            <p className="text-sm font-medium text-[var(--color-text-secondary)] line-clamp-1 pointer-events-auto">
              {currentTrack?.artist || 'Choose a song to begin playback'}
            </p>
          </div>
        </div>
      ) : (
        /* 2-Column Studio Workspace when Right Inspector is closed */
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden relative">
          {/* Left Column: Stage Area (3D Turntable or Synced Lyrics) */}
          <div className="flex-1 relative flex items-center justify-center min-h-[300px] lg:min-h-0 overflow-hidden">
            {showLyrics ? (
              <LyricsView />
            ) : (
              <div ref={containerRef} className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing" />
            )}
          </div>

          {/* Right Column: Tactile Playback Console - Crisp Studio Surface */}
          <div className="relative w-full lg:w-[460px] xl:w-[500px] border-t lg:border-t-0 lg:border-l border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col flex-shrink-0 overflow-hidden text-center z-10 shadow-[-4px_0_24px_rgba(0,0,0,0.02)]">
            <ViewWatermark />
            <div className="relative z-10 flex-1 flex flex-col items-center justify-between p-6 lg:p-8 overflow-y-auto">
            {/* Centered Track Details, Artwork, Scrubber & Controls */}
            <div className="w-full max-w-sm flex flex-col items-center justify-center text-center space-y-5 my-auto">
              {/* Crisp Song / Album Artwork Card */}
              <div className="relative w-44 h-44 sm:w-48 sm:h-48 rounded-2xl overflow-hidden bg-[var(--color-surface-elevated)] border border-[var(--color-border)] shadow-xl flex items-center justify-center flex-shrink-0 mx-auto">
                <Music className="w-12 h-12 text-[var(--color-text-dim)] stroke-[1]" />
                {currentTrack?.local_artwork_uri && (
                  <img
                    src={currentTrack.local_artwork_uri}
                    alt={currentTrack.title}
                    className="absolute inset-0 w-full h-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                )}
              </div>

              {/* Error Pill only if active */}
              {audioState === 'error' && (
                <div className="flex items-center justify-center">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider border bg-rose-500/10 border-rose-500/20 text-[#E5484D]">
                    <AlertCircle className="w-3 h-3 text-[#E5484D]" />
                    <span>Audio Error</span>
                  </span>
                </div>
              )}

              {/* Title & Artist */}
              <div className="space-y-1 px-2">
                <h1 className="text-2xl font-extrabold text-[var(--color-text-primary)] tracking-tight leading-tight line-clamp-2">
                  {currentTrack?.title || 'No Track Selected'}
                </h1>
                <p className="text-sm font-medium text-[var(--color-text-secondary)] line-clamp-1">
                  {currentTrack?.artist || 'Choose a song to begin playback'}
                </p>
              </div>

              {/* Timeline Scrubber */}
              <div className="w-full pt-1 space-y-2">
                <div
                  ref={scrubBarRef}
                  onClick={handleScrubClick}
                  className="group relative w-full h-2 rounded-full bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)] cursor-pointer overflow-hidden py-1"
                >
                  <div
                    className="absolute left-0 top-0 bottom-0 bg-[var(--color-primary)] rounded-full transition-all duration-75"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono text-[var(--color-text-dim)] tabular-nums">
                  <span>{formatTime(currentTime)}</span>
                  <span>{formatTime(duration)}</span>
                </div>
              </div>

              {/* Primary Studio Playback Controls */}
              <div className="flex items-center justify-center gap-5 pt-1">
                <button
                  onClick={toggleShuffle}
                  className={`p-2.5 rounded-full transition-colors ${
                    shuffle
                      ? 'text-[var(--color-text)] bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)]'
                      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                  }`}
                  title={`Shuffle: ${shuffle ? 'On' : 'Off'}`}
                >
                  <Shuffle className="w-4 h-4" />
                </button>

                <button
                  onClick={prevTrack}
                  className="p-3 rounded-full text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] active:scale-95 transition-all"
                  title="Previous track"
                >
                  <SkipBack className="w-5 h-5 fill-current" />
                </button>

                <button
                  onClick={togglePlayPause}
                  className="w-14 h-14 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] flex items-center justify-center hover:opacity-90 active:scale-95 transition-all shadow-md"
                  title={isPlaying ? 'Pause' : 'Play'}
                >
                  {isPlaying ? (
                    <Pause className="w-6 h-6 fill-current" />
                  ) : (
                    <Play className="w-6 h-6 fill-current ml-0.5" />
                  )}
                </button>

                <button
                  onClick={nextTrack}
                  className="p-3 rounded-full text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] active:scale-95 transition-all"
                  title="Next track"
                >
                  <SkipForward className="w-5 h-5 fill-current" />
                </button>

                <button
                  onClick={toggleRepeat}
                  className={`p-2.5 rounded-full transition-colors ${
                    repeat !== 'off'
                      ? 'text-[var(--color-text)] bg-[var(--color-surface-elevated)] border border-[var(--color-hairline)]'
                      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                  }`}
                  title={`Repeat: ${repeat}`}
                >
                  {repeat === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Up Next Preview & Info */}
            <div className="w-full max-w-sm pt-4 border-t border-[var(--color-hairline)] space-y-2.5 text-left">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)]">
                  Up Next ({queue.slice(queueIndex + 1).length})
                </span>
                <button
                  onClick={toggleRightPanel}
                  className="text-[11px] font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors"
                >
                  View in Inspector
                </button>
              </div>

              {queue.slice(queueIndex + 1).length > 0 ? (
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
                  {queue.slice(queueIndex + 1, queueIndex + 4).map((t, idx) => (
                    <div
                      key={`${t.id}_${idx}`}
                      onClick={() => playTrack(t, queue, queueIndex + 1 + idx)}
                      className="group flex items-center justify-between p-2.5 rounded-xl bg-[var(--color-surface-card)] border border-[var(--color-hairline)] hover:border-[var(--color-hairline-hover)] hover:bg-[var(--color-surface-hover)] cursor-pointer transition-all shadow-[0_1px_3px_rgba(0,0,0,0.03)] dark:shadow-none"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span className="text-[10px] font-mono text-[var(--color-text-dim)] w-4 text-center tabular-nums">
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[var(--color-text)] truncate group-hover:underline">
                            {t.title}
                          </p>
                          <p className="text-[10px] text-[var(--color-text-muted)] truncate">
                            {t.artist}
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-[var(--color-text-dim)] pl-2 flex-shrink-0">
                        {formatTime(t.duration)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-[var(--color-surface-card)] border border-[var(--color-hairline)] text-center text-xs text-[var(--color-text-muted)] space-y-0.5 shadow-[0_1px_3px_rgba(0,0,0,0.03)] dark:shadow-none">
                  <p className="font-semibold text-[var(--color-text)]">
                    {autoplay ? 'Continuous Autoplay Radio Active' : 'End of Play Queue'}
                  </p>
                  <p className="text-[11px] text-[var(--color-text-dim)]">
                    {autoplay
                      ? 'Similar tracks will automatically load when this track finishes.'
                      : 'Enable Autoplay or queue tracks from Search.'}
                  </p>
                </div>
              )}
            </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
