import { DURATION } from '../core/CircuitPhysics';

export interface MinimalControls {
  updateProgress: (time: number) => void;
}

/**
 * Pure 70mm Cinema Viewport Controls:
 *  - ZERO on-screen buttons, ZERO on-screen text!
 *  - Only a 2px bottom hairline progress indicator + silent keyboard shortcuts (Space, R, F).
 */
export function createMinimalControls(callbacks: {
  onTogglePlay: () => void;
  onRestart: () => void;
}): MinimalControls {
  const fill = document.getElementById('mini-progress-fill') as HTMLDivElement | null;

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      callbacks.onTogglePlay();
    } else if (e.code === 'KeyR') {
      e.preventDefault();
      callbacks.onRestart();
    } else if (e.code === 'KeyF') {
      e.preventDefault();
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    }
  });

  return {
    updateProgress: (time: number) => {
      if (fill) {
        fill.style.width = `${Math.max(0, Math.min(100, (time / DURATION) * 100)).toFixed(3)}%`;
      }
    }
  };
}
