/**
 * The real camera with Human (@vladmandic/human 3.3.6), configured like the panel's enrollment
 * (and MKB in production), so the descriptors compare with the ones the panel stored.
 *
 * - The camera turns on while somebody listens (the door screen) and off when nobody does.
 * - The library and its models load on demand, the first time the camera turns on.
 * - Backends: GPU (WebGL), then WebAssembly, then CPU. Without a GPU it works, only slower.
 * - The images never leave the device: only the descriptor travels, with the punch.
 */
import type { Config, FaceResult, Human } from '@vladmandic/human';
import type { FaceGallery, FaceScanner } from '@/application/ports';
import type { FaceObservation } from '@/domain/recognition/recognition-policy';
import { ENGINE, observe, sameEngine, type FaceReading } from './face-observation';

/** The models of the pinned version. Production should serve its own copy (`modelBasePath`). */
export const DEFAULT_MODELS_URL = `https://cdn.jsdelivr.net/npm/@vladmandic/human@${ENGINE.version}/models/`;

/** Time between two analyzed frames, at most (a slow device takes longer). */
const FRAME_MS = 150;
/** Leaving the door screen and coming back at once (a re-render) does not restart the camera. */
const STOP_DELAY_MS = 1500;
/** Resolution asked of the camera: more pixels on the face give a better descriptor. */
const VIDEO: MediaTrackConstraints = {
  width: { ideal: 1280 },
  height: { ideal: 720 },
  facingMode: 'user',
};

export type CameraStatus =
  | 'off'
  | 'starting'
  | 'ready'
  /** The browser did not give permission to use the camera. */
  | 'denied'
  | 'noCamera'
  /** Another application is using it. */
  | 'busy'
  | 'unsupported'
  | 'failed';

/** What the screen needs to show the camera: its image and how it is doing. */
export interface CameraView {
  /** The live image; the screen places it where it wants. */
  readonly video: HTMLVideoElement;
  status(): CameraStatus;
  subscribeStatus(listener: () => void): () => void;
  /** Whether the faces it recognizes came from the server (false: it recognizes nobody yet). */
  hasGallery(): boolean;
}

export interface HumanCamera extends FaceScanner, CameraView {}

type Backend = 'webgl' | 'wasm' | 'cpu';

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };

function configFor(backend: Backend, modelBasePath: string): DeepPartial<Config> {
  return {
    backend,
    modelBasePath,
    debug: false,
    async: true,
    warmup: 'face',
    // No cache: Human would otherwise reuse the previous person's descriptor for a while.
    cacheSensitivity: 0,
    filter: { enabled: true, equalization: true, flip: false },
    face: {
      enabled: true,
      detector: {
        rotation: true,
        maxDetected: 3,
        minConfidence: 0.5,
        skipFrames: 0,
        skipTime: 0,
        return: false,
        mask: false,
      },
      mesh: { enabled: true },
      attention: { enabled: false },
      iris: { enabled: false },
      emotion: { enabled: false },
      gear: { enabled: false },
      description: { enabled: true, skipFrames: 0, skipTime: 0, minConfidence: 0.1 },
      antispoof: { enabled: true, skipFrames: 0, skipTime: 0 },
      liveness: { enabled: true, skipFrames: 0, skipTime: 0 },
    },
    body: { enabled: false },
    hand: { enabled: false },
    object: { enabled: false },
    gesture: { enabled: false },
    segmentation: { enabled: false },
  };
}

function webglAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

async function startHuman(modelBasePath: string): Promise<{ human: Human; backend: Backend }> {
  const { Human: HumanClass } = await import('@vladmandic/human');
  const backends: readonly Backend[] = webglAvailable()
    ? ['webgl', 'wasm', 'cpu']
    : ['wasm', 'cpu'];
  let lastError: unknown = null;
  for (const backend of backends) {
    try {
      // Human merges the nested defaults, so a partial configuration is enough.
      const human = new HumanClass(configFor(backend, modelBasePath) as Partial<Config>);
      if (human.version !== ENGINE.version)
        throw new Error(`Human ${human.version} instead of ${ENGINE.version}`);
      await human.load();
      await human.warmup();
      return { human, backend };
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError ?? new Error('Human could not start with any backend.');
}

/** Small copy of the face to measure its light: enough for an average and cheap per frame. */
const LIGHT_SAMPLE = 24;

/** Average luminance (0..255) of the face, or null if the browser cannot read the pixels. */
function brightnessOf(
  video: HTMLVideoElement,
  face: FaceResult,
  canvas: HTMLCanvasElement,
): number | null {
  const [x, y, width, height] = face.box;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context || width < 2 || height < 2) return null;
  try {
    context.drawImage(video, x, y, width, height, 0, 0, LIGHT_SAMPLE, LIGHT_SAMPLE);
    const pixels = context.getImageData(0, 0, LIGHT_SAMPLE, LIGHT_SAMPLE).data;
    let sum = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      sum += 0.299 * (pixels[i] ?? 0) + 0.587 * (pixels[i + 1] ?? 0) + 0.114 * (pixels[i + 2] ?? 0);
    }
    return sum / (pixels.length / 4);
  } catch {
    return null;
  }
}

function toReading(face: FaceResult, brightness: number | null): FaceReading {
  const angle = face.rotation?.angle;
  return {
    detectionScore: face.boxScore,
    faceWidth: face.boxRaw[2],
    yaw: angle ? (angle.yaw * 180) / Math.PI : null,
    brightness,
    real: face.real ?? null,
    live: face.live ?? null,
    descriptor: face.embedding?.length ? face.embedding : null,
  };
}

function statusOfError(e: unknown): CameraStatus {
  const name = e instanceof DOMException ? e.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'noCamera';
  if (name === 'NotReadableError') return 'busy';
  return 'failed';
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function humanCamera({ modelBasePath = DEFAULT_MODELS_URL } = {}): HumanCamera {
  const listeners = new Set<(o: FaceObservation) => void>();
  const statusListeners = new Set<() => void>();
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.setAttribute('aria-hidden', 'true');
  const light = document.createElement('canvas');
  light.width = LIGHT_SAMPLE;
  light.height = LIGHT_SAMPLE;

  let status: CameraStatus = 'off';
  let gallery: FaceGallery | null = null;
  let engine: Promise<{ human: Human; backend: Backend }> | null = null;
  let backend: Backend | null = null;
  let stream: MediaStream | null = null;
  /** Each start gets a number; a loop of an older start stops by itself. */
  let run = 0;
  let stopTimer: ReturnType<typeof setTimeout> | null = null;

  const setStatus = (next: CameraStatus) => {
    status = next;
    statusListeners.forEach((l) => l());
  };
  const emit = (o: FaceObservation) => listeners.forEach((l) => l(o));

  function loadEngine() {
    engine ??= startHuman(modelBasePath).then(
      (loaded) => {
        backend = loaded.backend;
        return loaded;
      },
      (e: unknown) => {
        engine = null; // the next start tries again
        throw e;
      },
    );
    return engine;
  }

  async function loop(id: number, human: Human) {
    while (id === run) {
      const startedAt = performance.now();
      if (!document.hidden && video.readyState >= 2) {
        try {
          const result = await human.detect(video);
          if (id !== run) return;
          const readings = result.face.map((f) => toReading(f, brightnessOf(video, f, light)));
          emit(observe(readings, gallery, (a, b) => human.match.similarity([...a], [...b])));
        } catch {
          // A frame that could not be analyzed: the next one will.
        }
      }
      await pause(Math.max(0, FRAME_MS - (performance.now() - startedAt)));
    }
  }

  function release() {
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    video.srcObject = null;
  }

  async function start() {
    const id = (run += 1);
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('unsupported');
      return;
    }
    setStatus('starting');
    try {
      const [{ human }, media] = await Promise.all([
        loadEngine(),
        navigator.mediaDevices.getUserMedia({ video: VIDEO, audio: false }),
      ]);
      if (id !== run) {
        media.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = media;
      video.srcObject = media;
      await video.play();
      setStatus('ready');
      void loop(id, human);
    } catch (e) {
      if (id !== run) return;
      release();
      setStatus(statusOfError(e));
    }
  }

  function stop() {
    run += 1;
    release();
    setStatus('off');
  }

  return {
    video,
    status: () => status,
    subscribeStatus(listener) {
      statusListeners.add(listener);
      return () => statusListeners.delete(listener);
    },
    hasGallery: () => Boolean(gallery && sameEngine(gallery) && gallery.faces.length > 0),
    subscribe(listener) {
      listeners.add(listener);
      if (stopTimer) clearTimeout(stopTimer);
      stopTimer = null;
      // A camera that failed (no permission…) tries again when the screen comes back.
      if (status !== 'starting' && status !== 'ready') void start();
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) stopTimer = setTimeout(stop, STOP_DELAY_MS);
      };
    },
    useGallery(next) {
      gallery = next;
      statusListeners.forEach((l) => l());
    },
    describe: () => ({
      engine: `Human ${ENGINE.version}${backend ? ` (${backend})` : ''}`,
      resolution: video.videoWidth
        ? `${String(video.videoWidth)} × ${String(video.videoHeight)}`
        : 'Sin imagen',
    }),
  };
}
