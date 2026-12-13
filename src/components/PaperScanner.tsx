import {useCallback, useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowPathIcon,
  ArrowRightIcon,
  ArrowsPointingInIcon,
  ArrowsPointingOutIcon,
  ArrowUpIcon,
  CameraIcon,
  CheckIcon,
  DevicePhoneMobileIcon,
  LightBulbIcon,
  SpeakerWaveIcon,
  SpeakerXMarkIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import type {ComponentType, SVGProps} from 'react';
import {guide, type Arrow, type Guide} from '../docs/guide';
import type {Corners, ScannedPage} from '../docs/scan';
import {grayOf, sharpness} from '../docs/sharp';
import {blend, createSteadier, moved, STEADY} from '../docs/steady';
import {language, SPEECH, t} from '../i18n';

export interface KeptPage {
  page: string;
}

type Torch = 'none' | 'off' | 'on';

const ink = '#FFF4E8';
const hintStyle = {color: ink, fontSize: 20, lineHeight: 1.35, margin: 0, textAlign: 'center' as const, minHeight: 54};

/** The big picture shown over the camera for each direction. */
const ARROW_ICON: Record<Exclude<Arrow, null>, ComponentType<SVGProps<SVGSVGElement>>> = {
  left: ArrowLeftIcon,
  right: ArrowRightIcon,
  up: ArrowUpIcon,
  down: ArrowDownIcon,
  closer: ArrowsPointingOutIcon,
  higher: ArrowsPointingInIcon,
  flat: DevicePhoneMobileIcon,
};

const VOICE_KEY = 'potli-scan-voice';
/** Spoken help waits this long between instructions, so it never chatters. */
const SAY_GAP_MS = 3500;

/** Speaks a short instruction (phone's own voice, Indian English where it has one). */
function speak(text: string) {
  try {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = SPEECH[language()];
    u.rate = 0.9;
    synth.speak(u);
  } catch {
    /* no voice on this phone: the words are on screen */
  }
}

/** Seconds without a paper before Potli suggests just pressing Take photo. */
const LOST_HINT_MS = 6000;

/** Frames grabbed for each photo; the sharpest one is kept (a shaky hand blurs some of them). */
const BURST = 4;

/** Waits for the camera's next new frame (or a tenth of a second where phones can't tell). */
function nextFrame(v: HTMLVideoElement): Promise<void> {
  return new Promise(done => {
    const rv = v as HTMLVideoElement & {requestVideoFrameCallback?: (cb: () => void) => number};
    if (rv.requestVideoFrameCallback) {
      const t = setTimeout(done, 200);
      rv.requestVideoFrameCallback(() => {
        clearTimeout(t);
        done();
      });
    } else setTimeout(done, 100);
  });
}

/** The paper's own shape, width over height (a receipt is tall, a card or a landscape page is wide). */
function shapeOf(c: Corners): number {
  const w = (Math.hypot(c.topRight.x - c.topLeft.x, c.topRight.y - c.topLeft.y) + Math.hypot(c.bottomRight.x - c.bottomLeft.x, c.bottomRight.y - c.bottomLeft.y)) / 2;
  const h = (Math.hypot(c.bottomLeft.x - c.topLeft.x, c.bottomLeft.y - c.topLeft.y) + Math.hypot(c.bottomRight.x - c.topRight.x, c.bottomRight.y - c.topRight.y)) / 2;
  return h ? w / h : 1 / 1.414;
}

/** Area of the outline as a share of the picture: a tiny outline is not a paper held up to the camera. */
function share(c: Corners, w: number, h: number): number {
  const p = [c.topLeft, c.topRight, c.bottomRight, c.bottomLeft];
  let a = 0;
  for (let i = 0; i < 4; i++) a += p[i].x * p[(i + 1) % 4].y - p[(i + 1) % 4].x * p[i].y;
  return Math.abs(a) / 2 / (w * h);
}

/**
 * How bright the brightest part of the picture is (0-255): the paper, not the
 * table. A white page on a dark table (as Potli asks) is not a dark room.
 */
function brightness(c: HTMLCanvasElement): number {
  const d = c.getContext('2d', {willReadFrequently: true})!.getImageData(0, 0, c.width, c.height).data;
  const counts = new Uint32Array(256);
  let n = 0;
  for (let i = 0; i < d.length; i += 16) {
    counts[(d[i] * 54 + d[i + 1] * 183 + d[i + 2] * 19) >> 8]++;
    n++;
  }
  // The level that the brightest few per cent of the picture reach (even a small paper).
  let seen = 0;
  for (let v = 255; v >= 0; v--) {
    seen += counts[v];
    if (seen >= n * 0.03) return v;
  }
  return 0;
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
  // Where to move the phone (docs/guide.ts), shown with a big arrow and spoken.
  const [help, setHelp] = useState<Guide | null>(null);
  const [hasVoice, setVoice] = useState(() => localStorage.getItem(VOICE_KEY) !== 'off');
  const said = useRef({text: '', at: 0, seen: '', since: 0});
  // The outline glides to each new look instead of jumping (60 frames a second between looks).
  const [drawn, setDrawn] = useState<Corners | null>(null);
  // The frame takes the paper's own shape once it is seen: upright, sideways, a card or a long receipt.
  const [shape, setShape] = useState(1 / 1.414);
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
      if (!navigator.mediaDevices?.getUserMedia) return setProblem(t('This phone does not let Potli use the camera here.'));
      try {
        stream = await navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment', width: {ideal: 3840}, height: {ideal: 2160}}, audio: false});
      } catch {
        return setProblem(t('Potli could not open the camera. Allow the camera for Potli in your phone settings.'));
      }
      if (stopped) return stream.getTracks().forEach(t => t.stop());
      void import('../docs/scan').then(m => m.warmUp());
      track.current = stream.getVideoTracks()[0] ?? null;
      const caps = (track.current?.getCapabilities?.() ?? {}) as {torch?: boolean; focusMode?: string[]};
      if (caps.torch) setTorch('off');
      // Keep focusing as the hand moves (Android Chrome; iPhone focuses by itself).
      if (caps.focusMode?.includes('continuous')) await track.current?.applyConstraints({advanced: [{focusMode: 'continuous'} as MediaTrackConstraintSet]}).catch(() => {});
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
        const isDim = brightness(small) < 90;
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
        const look = steadier.current.s.look(full && share(full, W, H) > 0.04 ? full : null);
        seen.current = {c: look.shown, misses: 0};
        setCorners(look.shown);
        if (look.shown) setShape(s => s + (Math.min(2.6, Math.max(0.38, shapeOf(look.shown!))) - s) * 0.35);
        if (look.shown) lastFound.current = Date.now();
        if (!look.shown && !armed.current) {
          armed.current = true;
          setWaitingNext(false);
        }
        const g = guide(look.shown, W, H, Date.now() - lastFound.current);
        setHelp(g);
        // Held still and well placed: count up, then take the photo by itself.
        const still = !!look.shown && armed.current && g.isGood ? look.steady : 0;
        steadyLooks.current = still;
        if (still >= STEADY.looks) {
          steadyLooks.current = 0;
          armed.current = false;
          setWaitingNext(true);
          navigator.vibrate?.(80);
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
      // A few frames in a row; keep the sharpest (judged on the paper where it was seen).
      const at = seen.current.c;
      const box = (() => {
        if (!at) return {x: 0, y: 0, w: v.videoWidth, h: v.videoHeight};
        const xs = [at.topLeft.x, at.topRight.x, at.bottomRight.x, at.bottomLeft.x];
        const ys = [at.topLeft.y, at.topRight.y, at.bottomRight.y, at.bottomLeft.y];
        const x = Math.max(0, Math.min(...xs));
        const y = Math.max(0, Math.min(...ys));
        return {x, y, w: Math.max(8, Math.min(v.videoWidth, Math.max(...xs)) - x), h: Math.max(8, Math.min(v.videoHeight, Math.max(...ys)) - y)};
      })();
      let c: HTMLCanvasElement | null = null;
      let best = -1;
      for (let i = 0; i < BURST; i++) {
        if (i) await nextFrame(v);
        const f = document.createElement('canvas');
        f.width = v.videoWidth;
        f.height = v.videoHeight;
        f.getContext('2d')!.drawImage(v, 0, 0);
        const g = grayOf(f, box);
        const s = sharpness(g.gray, g.w, g.h);
        if (s > best) {
          best = s;
          c = f;
        }
      }
      if (!c) throw new Error('no frame');
      const {scanPhoto} = await import('../docs/scan');
      const r = await scanPhoto(c, seen.current.c);
      setReview({...r, showWhole: false});
    } catch {
      setProblem(t('That photo could not be used. Try again.'));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    takeRef.current = () => void take();
  });

  // Says the instruction once it has held for most of a second, and not more often than every few seconds.
  const voiceText = !ready || problem || busy ? '' : review ? t('Photo taken. If the page is clear, press Keep this page.') : isWaitingNext ? '' : dim && torch === 'none' && !corners ? t('It is too dark. Move to a brighter place.') : (help?.say ? t(help.say) : '');
  useEffect(() => {
    if (!hasVoice || !voiceText) return;
    const s = said.current;
    const now = Date.now();
    if (s.seen !== voiceText) {
      s.seen = voiceText;
      s.since = now;
    }
    const wait = Math.max(review ? 0 : 800 - (now - s.since), SAY_GAP_MS - (now - s.at), 0);
    if (voiceText === s.text) return;
    const t = setTimeout(() => {
      if (said.current.seen !== voiceText || said.current.text === voiceText) return;
      said.current.text = voiceText;
      said.current.at = Date.now();
      speak(voiceText);
    }, wait);
    return () => clearTimeout(t);
  }, [hasVoice, voiceText, review]);
  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  const toggleVoice = () => {
    const next = !hasVoice;
    setVoice(next);
    localStorage.setItem(VOICE_KEY, next ? 'on' : 'off');
    if (next) speak(t('Voice help is on.'));
    else window.speechSynthesis?.cancel();
  };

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
      ? t('Straightening the page…')
      : review
        ? review.straightened
          ? t('Is the page clear? Keep it, or take it again.')
          : t('Potli could not find the edges, so it kept the whole photo. Keep it, or take it again.')
        : !ready
          ? t('Opening the camera…')
          : corners && steady > 0 && help?.isGood
            ? t('Hold still… taking the photo')
            : corners && isWaitingNext
              ? t('Show the next paper, or press Take photo.')
              : dim && torch === 'none' && !corners
                ? t('It is too dark. Move to a brighter place.')
                : isLost
                  ? t('Lift the phone higher, so all four corners show. Or just press Take photo: Potli keeps the whole picture.')
                  : (help?.say ? t(help.say) : t('Hold the phone above the paper.'));
  const arrow = !review && !busy && ready && !isWaitingNext && help?.arrow ? ARROW_ICON[help.arrow] : null;
  const isGood = !review && !!help?.isGood && !!corners;
  // The frame to line the paper up with: a page shape in the middle of the picture.
  const frame = (() => {
    if (!size.w) return null;
    const ratio = shape;
    let fh = size.h * 0.78;
    let fw = fh * ratio;
    if (fw > size.w * 0.84) {
      fw = size.w * 0.84;
      fh = fw / ratio;
    }
    return {x: (size.w - fw) / 2, y: (size.h - fh) / 2, w: fw, h: fh};
  })();

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('Scan a paper')}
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
        <Button label={t('Close')} size="lg" icon={<Icon icon={XMarkIcon} />} onClick={close} />
        <p style={{...hintStyle, minHeight: 0, fontWeight: 700}}>{count ? t('Page {n}', {n: count + (review ? 0 : 1)}) : t('Scan a paper')}</p>
        <div style={{display: 'flex', gap: 8}}>
        <IconButton label={hasVoice ? t('Voice help on. Press to turn it off') : t('Voice help off. Press to turn it on')} size="lg" icon={<Icon icon={hasVoice ? SpeakerWaveIcon : SpeakerXMarkIcon} />} onClick={toggleVoice} />
        {torch !== 'none' ? (
          <Button
            label={torch === 'on' ? t('Light off') : t('Light on')}
            size="lg"
            icon={<Icon icon={LightBulbIcon} />}
            onClick={() => {
              torchByHand.current = true;
              void setLight(torch !== 'on');
            }}
          />
        ) : null}
        </div>
      </div>

      <div style={{position: 'relative', flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        <video
          ref={video}
          muted
          playsInline
          aria-label={t('Camera view')}
          style={{width: '100%', height: '100%', objectFit: 'contain', display: review ? 'none' : 'block'}}
        />
        {!review && size.w > 0 && frame && (
          <svg viewBox={`0 0 ${size.w} ${size.h}`} preserveAspectRatio="xMidYMid meet" style={{position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none'}} aria-hidden="true">
            {/* Corner brackets of the page frame: green once the paper sits well. */}
            {[
              [frame.x, frame.y, 1, 1],
              [frame.x + frame.w, frame.y, -1, 1],
              [frame.x + frame.w, frame.y + frame.h, -1, -1],
              [frame.x, frame.y + frame.h, 1, -1],
            ].map(([x, y, dx, dy], i) => {
              const l = Math.min(frame.w, frame.h) * 0.16;
              return <path key={i} d={`M ${x} ${y + dy * l} L ${x} ${y} L ${x + dx * l} ${y}`} fill="none" stroke={isGood ? '#3DDC84' : '#FFFFFF'} strokeWidth={Math.max(size.w, size.h) / 90} strokeLinecap="round" strokeLinejoin="round" opacity={0.95} />;
            })}
            {drawn && <polygon points={pts} fill={`rgba(242,106,6,${(0.18 + steady * 0.12).toFixed(2)})`} stroke={isGood ? '#3DDC84' : '#FF7F00'} strokeWidth={Math.max(size.w, size.h) / 160} strokeLinejoin="round" />}
          </svg>
        )}
        {arrow && (
          <div style={{position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: 132, height: 132, borderRadius: '50%', background: 'rgba(11,11,12,0.62)', display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none'}} aria-hidden="true">
            {(() => {
              const A = arrow;
              return <A width={96} height={96} color={ink} strokeWidth={2.2} />;
            })()}
          </div>
        )}
        {review && <img src={review.showWhole ? review.whole : review.page} alt={t('The scanned page')} style={{maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: 8, background: '#fff'}} />}
        {isLeaving && (
          <div style={{position: 'absolute', inset: 0, background: 'rgba(11,11,12,0.92)', display: 'flex', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'center', gap: 12, padding: 16}}>
            <p style={{...hintStyle, fontWeight: 700}}>{kept.length === 1 ? t('Throw away the page you scanned?') : t('Throw away the {n} pages you scanned?', {n: kept.length})}</p>
            <Button label={t('Throw them away')} variant="destructive" size="lg" width="100%" onClick={onClose} />
            <Button label={t('Keep scanning')} size="lg" width="100%" onClick={() => setLeaving(false)} />
          </div>
        )}
      </div>

      <p role="status" style={hintStyle}>{hint}</p>

      {review ? (
        <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
          <Button label={t('Keep this page')} variant="primary" size="lg" width="100%" icon={<Icon icon={CheckIcon} />} onClick={keep} />
          <div style={{display: 'flex', gap: 10}}>
            <Button
              label={t('Retake')}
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
              <Button label={review.showWhole ? t('Just the paper') : t('Whole photo')} size="lg" width="100%" onClick={() => setReview(r => r && {...r, showWhole: !r.showWhole})} />
            )}
          </div>
        </div>
      ) : (
        <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
          <Button label={t('Take photo')} variant="primary" size="lg" width="100%" icon={<Icon icon={CameraIcon} />} isDisabled={!ready || !!problem} isLoading={busy} onClick={() => void take()} />
          {kept.length > 0 && <Button label={kept.length === 1 ? t('Done: 1 page') : t('Done: {n} pages', {n: kept.length})} size="lg" width="100%" icon={<Icon icon={CheckIcon} />} onClick={() => onDone(kept)} />}
        </div>
      )}
    </div>,
    document.body,
  );
}
