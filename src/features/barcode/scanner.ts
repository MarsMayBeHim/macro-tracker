import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';

/**
 * Barcode reading. Uses the browser's own BarcodeDetector where it exists (Chrome on Android) and
 * otherwise the ZXing WebAssembly reader (iPhone, desktop). The WASM file is bundled with the app
 * (not fetched from a CDN) and only downloaded the first time someone scans.
 */

export const PRODUCT_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'] as const;

export interface DetectedCode {
  rawValue: string;
  format: string;
}

export interface Detector {
  detect(source: ImageBitmapSource): Promise<DetectedCode[]>;
}

interface DetectorClass {
  new (opts: { formats: string[] }): Detector;
  getSupportedFormats(): Promise<string[]>;
}

let detector: Promise<Detector> | null = null;

export function getDetector(): Promise<Detector> {
  detector ??= (async () => {
    const Native = (globalThis as { BarcodeDetector?: DetectorClass }).BarcodeDetector;
    if (Native) {
      try {
        const supported = await Native.getSupportedFormats();
        const formats = PRODUCT_FORMATS.filter((f) => supported.includes(f));
        if (formats.length > 0) return new Native({ formats });
      } catch {
        // fall back to ZXing
      }
    }
    const { BarcodeDetector, prepareZXingModule } = await import('barcode-detector/ponyfill');
    await prepareZXingModule({
      overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path) },
      fireImmediately: true,
    });
    return new BarcodeDetector({ formats: [...PRODUCT_FORMATS] });
  })();
  // A failed load (e.g. offline the first time) shouldn't stick: try again next time.
  detector.catch(() => {
    detector = null;
  });
  return detector;
}

/** UPC-E (the short code on small US packs) → the 12-digit UPC-A that product databases use. */
export function upcEToUpcA(code: string): string | null {
  if (!/^[01]\d{7}$/.test(code)) return null;
  const [s, d1, d2, d3, d4, d5, d6, check] = [...code];
  let body: string;
  if (d6 === '0' || d6 === '1' || d6 === '2') body = `${d1}${d2}${d6}0000${d3}${d4}${d5}`;
  else if (d6 === '3') body = `${d1}${d2}${d3}00000${d4}${d5}`;
  else if (d6 === '4') body = `${d1}${d2}${d3}${d4}00000${d5}`;
  else body = `${d1}${d2}${d3}${d4}${d5}0000${d6}`;
  return `${s}${body}${check}`;
}

/** The code to look up: UPC-E expanded, UPC-A as its 13-digit EAN form. */
export function lookupCode(code: string, format?: string): string {
  const expanded = format === 'upc_e' ? (upcEToUpcA(code) ?? code) : code;
  return expanded.length === 12 ? `0${expanded}` : expanded;
}
