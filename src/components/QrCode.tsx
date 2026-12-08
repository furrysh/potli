import qrcode from 'qrcode-generator';

/** A real QR code drawn as SVG shapes (no HTML strings, so Trusted Types stay strict). */
export function QrCode({text, size = 260, label}: {text: string; size?: number; label: string}) {
  // Low error correction: fewer, bigger squares, which phone cameras read more easily off a screen.
  const qr = qrcode(0, 'L');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const cells: Array<[number, number]> = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) cells.push([x, y]);
  return (
    <svg viewBox={`-4 -4 ${n + 8} ${n + 8}`} width={size} height={size} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect x={-4} y={-4} width={n + 8} height={n + 8} fill="white" />
      {cells.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="black" />
      ))}
    </svg>
  );
}
