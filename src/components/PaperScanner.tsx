import {useCallback, useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {ArrowPathIcon, CameraIcon, CheckIcon, LightBulbIcon, XMarkIcon} from '@heroicons/react/24/outline';
import type {Corners, ScannedPage} from '../docs/scan';
import {blend, createSteadier, moved, STEADY} from '../docs/steady';

export interface KeptPage {
  page: string;
}

type Torch = 'none' | 'off' | 'on';

const ink = '#FFF4E8';
const hintStyle = {color: ink, fontSize: 20, lineHeight: 1.35, margin: 0, textAlign: 'center' as const, minHeight: 54};

/** Average brightness (0-255) of a small picture. */
/** Seconds without a paper before Potli suggests just pressing Take photo. */
const LOST_HINT_MS = 6000;

/** Area of the outline as a share of the picture: a tiny outline is not a paper held up to the camera. */
function share(c: Corners, w: number, h: number): number {
  const p = [c.topLeft, c.topRight, c.bottomRight, c.bottomLeft];
  let a = 0;
  for (let i = 0; i < 4; i++) a += p[i].x * p[(i + 1) % 4].y - p[(i + 1) % 4].x * p[i].y;
  return Math.abs(a) / 2 / (w * h);
}

function brightness(c: HTMLCanvasElement): number {
  const d = c.getContext('2d', {willReadFrequently: true})!.getImageData(0, 0, c.width, c.height).data;
  let s = 0;
  for (let i = 0; i < d.length; i += 16) s += (d[i] * 54 + d[i + 1] * 183 + d[i + 2] * 19) >> 8;
  return s / (d.length / 16);
}

/**
 * Scanning papers, full screen, one big button. The live view outlines the
 * paper when it finds it; the light comes on by itself in a dim room. Each
 * photo is shown straightened, with Keep or Retake. No corner dragging: the
 * page is a visual record, and the whole photo is kept when no edges are found.
 */
export function PaperScanner({onDone, onClose, already = 0, max = 30}: {onDone(pages: KeptPage[]): void; onClose(): void; already?: number; max?: number}) {
  const video = useRef<HTMLVideoElement>(null);
  const track = useRef<MediaStreamTrack | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [size, setSize] = useState({w: 0, h: 0});
  const [corners, setCorners] = useState<Corners | null>(null);
  const seen = useRef<{c: Corners | null; misses: number}>({c: null, misses: 0});
  const [dim, setDim] = useState(false);
  const [torch, setTorch] = useState<Torch>('none');
  const torchByHand = useRef(false);
  const [review, setReview] = useState<(ScannedPage & {showWhole: boolean}) | null>(null);
  const [busy, setBusy] = useState(false);
  const [kept, setKept] = useState<KeptPage[]>([]);
  const [isLeaving, setLeaving] = useState(false);
  // Taking the photo by itself once the paper sits still. After a photo it waits
  // for the paper to leave the picture (the next page), or for Retake.
  const [steady, setSteady] = useState(0);
  const armed = useRef(true);
  const steadyLooks = useRef(0);
  const [isWaitingNext, setWaitingNext] = useState(false);
  const takeRef = useRef<() => void>(() => {});
  const steadier = useRef<{w: number; h: number; s: ReturnType<typeof createSteadier>} | null>(null);
  const lastFound = useRef(0);
  const [isLost, setLost] = useState(false);
  // The outline glides to each new look instead of jumping (60 frames a second between looks).
  const [drawn, setDrawn] = useState<Corners | null>(null);
  useEffect(() => {
    let frame = 0;
    if (!corners) {
      frame = requestAnimationFrame(() => setDrawn(null));
      return () => cancelAnimationFrame(frame);
    }
    const step = () => {
      let done = false;
      setDrawn(d => {
        if (!d) {
          done = true;
          return corners;
        }
        const next = blend(d, corners, 0.25);
        done = moved(next, corners, 1, 1) < 0.5;
        return done ? corners : next;
      });
      if (!done) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [corners]);

  // Full screen: the page under it must not scroll.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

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
      track.current = stream.getVideoTracks()[0] ?? null;
      const caps = (track.current?.getCapabilities?.() ?? {}) as {torch?: boolean};
      if (caps.torch) setTorch('off');
      const v = video.current!;
      v.srcObject = stream;
      await v.play().catch(() => {});
      setSize({w: v.videoWidth, h: v.videoHeight});
      setReady(true);
    })();
    return () => {
      stopped = true;
      stream?.getTracks().forEach(t => t.stop());
    };
  }, []);

  const setLight = useCallback(async (on: boolean) => {
    const t = track.current;
    if (!t) return;
    try {
      await t.applyConstraints({advanced: [{torch: on} as MediaTrackConstraintSet]});
      setTorch(on ? 'on' : 'off');
    } catch {
      setTorch('none');
    }
  }, []);

  // Live: look for the paper a few times a second, and check the light.
  useEffect(() => {
    if (!ready || review) return;
    let alive = true;
    let working = false;
    let darkTicks = 0;
    lastFound.current = Date.now();
    const small = document.createElement('canvas');
    const tick = async () => {
      const v = video.current;
      if (!alive || working || !v?.videoWidth) return;
      working = true;
      try {
        const k = 480 / Math.max(v.videoWidth, v.videoHeight);
        small.width = Math.round(v.videoWidth * k);
        small.height = Math.round(v.videoHeight * k);
        small.getContext('2d', {willReadFrequently: true})!.drawImage(v, 0, 0, small.width, small.height);
        const isDim = brightness(small) < 70;
        darkTicks = isDim ? darkTicks + 1 : 0;
        if (alive) setDim(isDim);
        if (darkTicks === 2 && !torchByHand.current && track.current && torch === 'off') void setLight(true);
        const {findPaper} = await import('../docs/scan');
        const c = await findPaper(small);
        if (!alive) return;
        const back = (p: {x: number; y: number}) => ({x: p.x / k, y: p.y / k});
        const full = c ? {topLeft: back(c.topLeft), topRight: back(c.topRight), bottomRight: back(c.bottomRight), bottomLeft: back(c.bottomLeft)} : null;
        // Calm the detector's guesses: smoothed outline, single wild guesses ignored,
        // short misses bridged, a shaky hand still counts as still (docs/steady.ts).
        const W = v.videoWidth;
        const H = v.videoHeight;
        if (!steadier.current || steadier.current.w !== W || steadier.current.h !== H) steadier.current = {w: W, h: H, s: createSteadier(W, H)};
        const look = steadier.current.s.look(full && share(full, W, H) > 0.12 ? full : null);
        seen.current = {c: look.shown, misses: 0};
        setCorners(look.shown);
        if (look.shown) lastFound.current = Date.now();
        if (!look.shown && !armed.current) {
          armed.current = true;
          setWaitingNext(false);
        }
        // Held still and big enough: count up, then take the photo by itself.
        const still = !!look.shown && armed.current && share(look.shown, W, H) > 0.2 ? look.steady : 0;
        steadyLooks.current = still;
        if (still >= STEADY.looks) {
          steadyLooks.current = 0;
          armed.current = false;
          steadier.current.s.reset();
          setWaitingNext(true);
          takeRef.current();
        }
        setSteady(steadyLooks.current);
        setLost(Date.now() - lastFound.current > LOST_HINT_MS);
      } finally {
        working = false;
      }
    };
    const t = setInterval(() => void tick(), 300);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [ready, review, torch, setLight]);

  const take = async () => {
    const v = video.current;
    if (!v?.videoWidth || busy) return;
    setBusy(true);
    try {
      const c = document.createElement('canvas');
      c.width = v.videoWidth;
      c.height = v.videoHeight;
      c.getContext('2d')!.drawImage(v, 0, 0);
      const {scanPhoto} = await import('../docs/scan');
      const r = await scanPhoto(c, seen.current.c);
      setReview({...r, showWhole: false});
    } catch {
      setProblem('That photo could not be used. Try again.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    takeRef.current = () => void take();
  });

  const keep = () => {
    if (!review) return;
    const page = review.showWhole ? review.whole : review.page;
    const next = [...kept, {page}];
    setKept(next);
    setReview(null);
    if (already + next.length >= max) onDone(next);
  };

  const close = () => (kept.length ? setLeaving(true) : onClose());
  const count = already + kept.length;
  const pts = drawn ? [drawn.topLeft, drawn.topRight, drawn.bottomRight, drawn.bottomLeft].map(p => `${p.x},${p.y}`).join(' ') : '';
  const hint = problem
    ? problem
    : busy
      ? 'Straightening the page…'
      : review
        ? review.straightened
          ? 'Is the page clear? Keep it, or take it again.'
          : 'Potli could not find the edges, so it kept the whole photo. Keep it, or take it again.'
        : !ready
          ? 'Opening the camera…'
          : corners && steady > 0
            ? 'Hold still… taking the photo'
            : corners && isWaitingNext
              ? 'Show the next paper, or press Take photo.'
          : corners
            ? 'Paper found. Hold still: Potli takes the photo by itself.'
            : dim && torch === 'none'
              ? 'It is too dark. Move to a brighter place.'
              : isLost
                ? 'No edges found? Just press Take photo. Potli keeps the whole picture.'
                : 'Fit the whole paper in the screen, on a dark table.';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Scan a paper"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        background: '#0B0B0C',
        display: 'flex',
        flexDirection: 'column',
        padding: 'max(12px, env(safe-area-inset-top)) 16px max(16px, env(safe-area-inset-bottom))',
        gap: 12,
      }}
    >
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8}}>
        <Button label="Close" size="lg" icon={<Icon icon={XMarkIcon} />} onClick={close} />
        <p style={{...hintStyle, minHeight: 0, fontWeight: 700}}>{count ? `Page ${count + (review ? 0 : 1)}` : 'Scan a paper'}</p>
        {torch !== 'none' ? (
          <Button
            label={torch === 'on' ? 'Light off' : 'Light on'}
            size="lg"
            icon={<Icon icon={LightBulbIcon} />}
            onClick={() => {
              torchByHand.current = true;
              void setLight(torch !== 'on');
            }}
          />
        ) : (
          <span style={{width: 96}} />
        )}
      </div>

      <div style={{position: 'relative', flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        <video
          ref={video}
          muted
          playsInline
          aria-label="Camera view"
          style={{width: '100%', height: '100%', objectFit: 'contain', display: review ? 'none' : 'block'}}
        />
        {!review && size.w > 0 && drawn && (
          <svg viewBox={`0 0 ${size.w} ${size.h}`} preserveAspectRatio="xMidYMid meet" style={{position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none'}} aria-hidden="true">
            <polygon points={pts} fill={`rgba(242,106,6,${(0.18 + steady * 0.12).toFixed(2)})`} stroke="#FF7F00" strokeWidth={Math.max(size.w, size.h) / 160} strokeLinejoin="round" />
          </svg>
        )}
        {review && <img src={review.showWhole ? review.whole : review.page} alt="The scanned page" style={{maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: 8, background: '#fff'}} />}
        {isLeaving && (
          <div style={{position: 'absolute', inset: 0, background: 'rgba(11,11,12,0.92)', display: 'flex', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'center', gap: 12, padding: 16}}>
            <p style={{...hintStyle, fontWeight: 700}}>{`Throw away the ${kept.length} ${kept.length === 1 ? 'page' : 'pages'} you scanned?`}</p>
            <Button label="Throw them away" variant="destructive" size="lg" width="100%" onClick={onClose} />
            <Button label="Keep scanning" size="lg" width="100%" onClick={() => setLeaving(false)} />
          </div>
        )}
      </div>

      <p role="status" style={hintStyle}>{hint}</p>

      {review ? (
        <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
          <Button label="Keep this page" variant="primary" size="lg" width="100%" icon={<Icon icon={CheckIcon} />} onClick={keep} />
          <div style={{display: 'flex', gap: 10}}>
            <Button
              label="Retake"
              size="lg"
              width="100%"
              icon={<Icon icon={ArrowPathIcon} />}
              onClick={() => {
                armed.current = true;
                setWaitingNext(false);
                setReview(null);
              }}
            />
            {review.straightened && (
              <Button label={review.showWhole ? 'Just the paper' : 'Whole photo'} size="lg" width="100%" onClick={() => setReview(r => r && {...r, showWhole: !r.showWhole})} />
            )}
          </div>
        </div>
      ) : (
        <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
          <Button label="Take photo" variant="primary" size="lg" width="100%" icon={<Icon icon={CameraIcon} />} isDisabled={!ready || !!problem} isLoading={busy} onClick={() => void take()} />
          {kept.length > 0 && <Button label={`Done: ${kept.length} ${kept.length === 1 ? 'page' : 'pages'}`} size="lg" width="100%" icon={<Icon icon={CheckIcon} />} onClick={() => onDone(kept)} />}
        </div>
      )}
    </div>,
    document.body,
  );
}
