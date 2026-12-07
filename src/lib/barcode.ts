import QRCode from 'qrcode';
// @ts-expect-error bwip-js has no bundled types for this entry
import bwipjs from 'bwip-js';

export async function qrSvg(text: string): Promise<string> {
  return QRCode.toString(text, { type: 'svg', margin: 1, width: 120 });
}

export function barcodeSvg(text: string): string {
  try {
    return bwipjs.toSVG({
      bcid: 'code128',
      text: text || ' ',
      scale: 2,
      height: 10,
      includetext: true,
      textxalign: 'center',
    });
  } catch {
    // fallback: simple CSS bar pattern
    const bars = (text || '0000').split('').map((ch, i) => {
      const w = ((ch.charCodeAt(0) + i) % 3) + 1;
      return `<span style="display:inline-block;width:${w}px;height:44px;background:#000;margin-right:2px"></span>`;
    }).join('');
    return `<span style="display:inline-block;line-height:0">${bars}</span><div style="font:12px monospace;text-align:center">${text}</div>`;
  }
}
