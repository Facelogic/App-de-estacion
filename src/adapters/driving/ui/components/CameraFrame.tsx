/**
 * Where the camera's image goes. Until the real camera is in, it shows the wireframe's frame:
 * an oval while waiting, and the result in words once a face is settled.
 */
import type { CameraVariant } from '../presenters/event-view';

export function CameraFrame({
  variant,
  label,
}: {
  readonly variant: CameraVariant;
  readonly label?: string | undefined;
}) {
  return (
    <div
      className="camera"
      data-variant={variant}
      aria-hidden={variant === 'idle' ? true : undefined}
    >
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
