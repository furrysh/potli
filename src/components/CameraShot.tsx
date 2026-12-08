import {useEffect, useRef, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Icon} from '@astryxdesign/core/Icon';
import {CameraIcon} from '@heroicons/react/24/outline';

/**
 * The back camera inside Potli, for scanning papers. Only the camera: no photo
 * library, so papers are always photographed fresh. The picture stays on the phone.
 */
export function CameraShot({onShot, onClose, isBusy}: {onShot(c: HTMLCanvasElement): void; onClose(): void; isBusy?: boolean}) {
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let stopped = false;
    void (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setProblem('This phone does not let Potli use the camera here.');
      try {
        stream = await navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment', width: {ideal: 3840}, height: {ideal: 2160}}, audio: false});
      } catch {
        return setProblem('Potli could not open the camera. Allow the camera for Potli in your phone settings.');
      }
      if (stopped) return stream.getTracks().forEach(t => t.stop());
      const v = video.current!;
      v.srcObject = stream;
      await v.play().catch(() => {});
      setReady(true);
    })();
    return () => {
      stopped = true;
      stream?.getTracks().forEach(t => t.stop());
    };
  }, []);

  const take = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d')!.drawImage(v, 0, 0);
    onShot(c);
  };

  return (
    <VStack gap={3} width="100%">
      {problem ? (
        <Banner status="error" title={problem} />
      ) : (
        <>
          <video
            ref={video}
            muted
            playsInline
            aria-label="Camera view"
            style={{width: '100%', aspectRatio: '3 / 4', objectFit: 'cover', borderRadius: 'var(--radius-container)', background: 'var(--color-background-inverted)'}}
          />
          <Text color="secondary">Put the whole paper in view, on a dark table, in good light.</Text>
          <Button label="Take photo" variant="primary" size="lg" width="100%" icon={<Icon icon={CameraIcon} />} isDisabled={!ready} isLoading={isBusy} onClick={take} />
        </>
      )}
      <Button label="Close the camera" variant="ghost" size="lg" width="100%" onClick={onClose} />
    </VStack>
  );
}
