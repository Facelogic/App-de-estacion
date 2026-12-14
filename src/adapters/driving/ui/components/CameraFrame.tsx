/**
 * Where the camera's image goes: the live image of the real camera, or (with the simulator) the
 * wireframe's frame. Over it, an oval while waiting and the result in words once a face is settled.
 */
import { useEffect, useRef } from 'react';
import type { CameraView } from '@/adapters/driven/face/human-camera';
import { es } from '@/adapters/i18n/es';
import type { CameraVariant } from '../presenters/event-view';
import { useCameraStatus } from '../hooks/station-context';

/** The real camera's image, placed in the frame while it is shown. */
function LiveImage({ camera }: { readonly camera: CameraView }) {
  const box = useRef<HTMLDivElement>(null);
  const { status } = useCameraStatus(camera);
  useEffect(() => {
    const element = box.current;
    if (!element) return undefined;
    element.append(camera.video);
    return () => camera.video.remove();
  }, [camera]);
  return (
    <>
      <div ref={box} className="camera-live" />
      {status === 'ready' ? null : <p className="camera-status">{es.liveCamera[status]}</p>}
    </>
  );
}

export function CameraFrame({
  variant,
  label,
  live = null,
}: {
  readonly variant: CameraVariant;
  readonly label?: string | undefined;
  readonly live?: CameraView | null;
}) {
  return (
    <div
      className="camera"
      data-variant={variant}
      data-live={live ? true : undefined}
      aria-hidden={variant === 'idle' && !live ? true : undefined}
    >
      {live ? <LiveImage camera={live} /> : null}
      {variant === 'idle' ? <div className="oval" /> : null}
      {variant === 'twoFaces' ? (
        <div className="ovals">
          <div className="oval" />
          <div className="oval" />
        </div>
      ) : null}
      {label ? <span>{label}</span> : null}
    </div>
  );
}
