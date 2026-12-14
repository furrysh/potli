import {useEffect, useRef, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {t} from '../i18n';

type Detector = {detect(source: CanvasImageSource): Promise<Array<{rawValue: string}>>};

/**
 * Reads a QR code with the back camera. Nothing leaves the phone: frames are read
 * on the phone, by the browser's own reader where there is one, else by jsQR.
 * Calls `onCode` with the first text that `accept` likes.
 */
export function QrScanner({
  onCode,
  accept,
  onClose,
  hint,
  wrongCode,
}: {
  onCode(text: string): void;
  accept(text: string): boolean;
  onClose(): void;
  /** What to point at; the invite on a family phone unless given. */
  hint?: string;
  /** Shown when a QR code is read that `accept` refuses. */
  wrongCode?: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [wrong, setWrong] = useState(false);
  const done = useRef(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer = 0;
    let stopped = false;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', {willReadFrequently: true});

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setProblem(t('This phone does not let Potli use the camera here. Paste the code instead.'));
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment', width: {ideal: 1920}, height: {ideal: 1080}}, audio: false});
      } catch {
        setProblem(t('Potli could not open the camera. Allow the camera for Potli in your phone settings, or paste the code instead.'));
        return;
      }
      if (stopped) return stream.getTracks().forEach(t => t.stop());
      const v = video.current!;
      v.srcObject = stream;
      await v.play().catch(() => {});

      const BD = (globalThis as {BarcodeDetector?: new (o: {formats: string[]}) => Detector}).BarcodeDetector;
      let detector: Detector | null = null;
      try {
        detector = BD ? new BD({formats: ['qr_code']}) : null;
      } catch {
        detector = null;
      }
      const jsQR = detector ? null : (await import('jsqr')).default;

      const tick = async () => {
        if (stopped || done.current) return;
        let text: string | null = null;
        if (v.readyState >= 2 && v.videoWidth) {
          if (detector) text = (await detector.detect(v).catch(() => []))[0]?.rawValue ?? null;
          else if (jsQR && ctx) {
            // Read the middle square of the picture at good detail: the code is usually held there.
            const side = Math.min(v.videoWidth, v.videoHeight);
            const out = Math.min(side, 960);
            canvas.width = canvas.height = out;
            ctx.drawImage(v, (v.videoWidth - side) / 2, (v.videoHeight - side) / 2, side, side, 0, 0, out, out);
            const img = ctx.getImageData(0, 0, out, out);
            text = jsQR(img.data, out, out, {inversionAttempts: 'attemptBoth'})?.data ?? null;
          }
        }
        if (text) {
          if (accept(text)) {
            done.current = true;
            onCode(text);
            return;
          }
          setWrong(true);
        }
        timer = window.setTimeout(() => void tick(), 200);
      };
      void tick();
    };
    void start();
    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach(t => t.stop());
    };
  }, [accept, onCode]);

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
            aria-label={t('Camera view')}
            style={{width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 'var(--radius-container)', background: 'var(--color-background-inverted)'}}
          />
          <Text justify="center">{hint ?? t('Point the camera at the code on your family member\'s phone.')}</Text>
          {wrong && <Banner status="warning" title={wrongCode ?? t('That is not a Potli invite code. Ask them to open Add a phone again.')} />}
        </>
      )}
      <Button label={t('Stop the camera')} variant="secondary" size="lg" width="100%" onClick={onClose} />
    </VStack>
  );
}
