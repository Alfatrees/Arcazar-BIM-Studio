/**
 * B0.6 module J: lines another module asks the 3D window to draw over the model, such as the
 * rule sheet's envelope. The module gives closed loops of points the core worked out and a
 * colour token; the 3D window draws them on their layer. Three.js stays in this folder.
 */
import { create } from "zustand";

export interface Overlay {
  /** The layer it is shown and hidden with. */
  layer: string;
  /** A colour token, such as `--sel` or `--warn`. */
  colour: string;
  /** Closed loops of points, in metres. */
  loops: [number, number, number][][];
}

interface OverlayState {
  overlays: Record<string, Overlay>;
  set: (name: string, overlay: Overlay | null) => void;
}

export const useOverlays = create<OverlayState>((set) => ({
  overlays: {},
  set: (name, overlay) => {
    set((s) => ({
      overlays: Object.fromEntries([
        ...Object.entries(s.overlays).filter(([n]) => n !== name),
        ...(overlay === null ? [] : [[name, overlay] as const]),
      ]),
    }));
  },
}));
