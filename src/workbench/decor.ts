import { CanvasTexture, type Object3D, SRGBColorSpace } from 'three';

export const TITLE_FONT = "'Bricolage Grotesque', 'Arial Narrow', system-ui, sans-serif";
export const BODY_FONT = "'Atkinson Hyperlegible Next', system-ui, sans-serif";
export const INK = '#1F2A2E';
export const PAPER = '#F6F5F0';
export const AMBER = '#E8A317';
export const TEAL = '#2F7F7A';
export const MUTED = '#6B7A7F';

export type Paint = (g: CanvasRenderingContext2D) => void;

interface Disposable {
  dispose(): void;
}

export interface DecorKit {
  keep<T extends Disposable>(thing: T): T;
  painted(width: number, height: number, paint: Paint): CanvasTexture;
  hang(obj: Object3D, parent: Object3D): void;
  dispose(): void;
}

let fontsLoaded: Promise<unknown> | null = null;

function loadFonts() {
  fontsLoaded ??= Promise.all(
    [`800 40px ${TITLE_FONT}`, `italic 800 40px ${TITLE_FONT}`, `400 30px ${BODY_FONT}`, `700 30px ${BODY_FONT}`].map((font) =>
      document.fonts.load(font),
    ),
  ).catch(() => undefined);
  return fontsLoaded;
}

export function createDecorKit(): DecorKit {
  const disposables: Disposable[] = [];
  const hung: Object3D[] = [];
  let disposed = false;

  const keep = <T extends Disposable>(thing: T): T => {
    disposables.push(thing);
    return thing;
  };

  return {
    keep,
    painted(width, height, paint) {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const texture = keep(new CanvasTexture(canvas));
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = 4;
      const g = canvas.getContext('2d');
      if (!g) return texture;
      const repaint = () => {
        if (disposed) return;
        g.save();
        g.clearRect(0, 0, width, height);
        paint(g);
        g.restore();
        texture.needsUpdate = true;
      };
      repaint();
      void loadFonts().then(repaint);
      return texture;
    },
    hang(obj, parent) {
      parent.attach(obj);
      hung.push(obj);
    },
    dispose() {
      disposed = true;
      for (const obj of hung) obj.removeFromParent();
      for (const thing of disposables) thing.dispose();
    },
  };
}
