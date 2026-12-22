// The shared logic behind the three Share actions.
//
// Copy Text, Copy Link and Card Export appear on both surfaces: the reader's static site and the
// author's private application. The two surfaces have different bundles, so without this module the
// three actions would be written twice and could drift apart -- and a copy button that copies the
// wrong thing is worse than one that does nothing, because it says it succeeded.
//
// Nothing here makes a request to a third party. The card is drawn on a canvas from text the page
// already has, and the clipboard is a browser API.

/** The text a card is drawn from. */
export interface ShareWork {
  /** The work's title, which is its first line verbatim. */
  title: string;

  /** The work's body, without its title. */
  body: string;

  /** The absolute address of the work on the public site. */
  address: string;

  /** The publication date as an ISO day, or empty for a draft. */
  published: string;
  personal?: boolean;
  byline?: string;
}

/**
 * Writes text to the clipboard, and reports whether it succeeded.
 *
 * The Clipboard API needs a secure context and a user gesture; both are true when this is called
 * from a click handler on the deployed HTTPS site. It is also unavailable in some embedded
 * browsers and when the reader has denied permission, so a failure is a normal outcome rather than
 * an exception. The callers use the result to say what happened instead of guessing.
 */
export async function copyText(
  text: string,
  container = document.body,
): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the selection fallback below.
  }

  // A hidden textarea is the fallback for browsers without the Clipboard API. It is placed inside
  // the viewport because some browsers refuse to select an off-screen element, and removed again
  // whether the copy worked or not.
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.top = "0";
  field.style.opacity = "0";

  // The fallback must stay inside an open modal; the rest of the document is inert.
  const previous = document.activeElement;
  container.appendChild(field);
  field.focus({ preventScroll: true });
  field.select();

  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  }

  field.remove();
  if (previous instanceof HTMLElement && previous.isConnected) {
    previous.focus({ preventScroll: true });
  }
  return copied;
}

/** The font stack the site already uses, so a card looks like the page it came from. */
const titleFont = 'italic 44px Georgia, Cambria, "Times New Roman", serif';
const bodyFont = '28px Georgia, Cambria, "Times New Roman", serif';
const metaFont = "18px ui-sans-serif, system-ui, sans-serif";
let graphemes: Intl.Segmenter | undefined;

/**
 * Wraps a paragraph at the given width, using the given canvas context's current font.
 *
 * Measured rather than estimated: a character count would be wrong for a proportional serif, and a
 * broken line in an exported card is obvious. Words longer than the width are broken on characters,
 * so a long word can never overflow the canvas.
 */
function wrap(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  limit: number,
): string[] {
  const lines: string[] = [];

  // One extra line is enough to mark the card as an excerpt.
  for (const paragraph of text.split("\n", limit + 1)) {
    if (lines.length > limit) break;
    if (paragraph.trim() === "") {
      lines.push("");
      continue;
    }

    let line = "";
    for (const [word] of paragraph.matchAll(/\s+|\S+/gu)) {
      const candidate = line + word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        line = candidate;
        continue;
      }

      if (line !== "") {
        lines.push(line);
        if (lines.length > limit) return lines;
        line = "";
      }

      if (ctx.measureText(word).width <= maxWidth) {
        line = word;
        continue;
      }

      // A single word wider than the line: break it on characters.
      let fragment = "";
      if (typeof Intl.Segmenter === "function")
        graphemes ??= new Intl.Segmenter(undefined, {
          granularity: "grapheme",
        });
      for (const part of graphemes?.segment(word) ?? word) {
        const character = typeof part === "string" ? part : part.segment;
        if (
          ctx.measureText(fragment + character).width > maxWidth &&
          fragment
        ) {
          lines.push(fragment);
          if (lines.length > limit) return lines;
          fragment = "";
        }
        fragment += character;
      }
      line = fragment;
    }

    if (line !== "") {
      lines.push(line);
    }
  }

  return lines;
}

/** Draws a work into a canvas and returns it. */
export function renderCard(
  work: ShareWork,
  options?: {
    height: number;
    paper: string;
    center: boolean;
    sans: boolean;
    excerpt: boolean;
  },
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = options?.height ?? 630;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("this browser cannot draw a card");
  }

  const light = options?.paper === "ivory";
  ctx.fillStyle = light
    ? "#f8f3e8"
    : options?.paper === "plum"
      ? "#3e2035"
      : "#17151e";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const inset = 96;
  const width = canvas.width - inset * 2;

  const x = options?.center ? canvas.width / 2 : inset;
  ctx.textAlign = options?.center ? "center" : "left";
  ctx.fillStyle = light ? "#765398" : "#dbc4fc";
  ctx.font = metaFont;
  if (!work.personal) ctx.fillText("V E R S E", x, inset + 6);

  ctx.fillStyle = light ? "#29242b" : "#f2f0ec";
  ctx.font = options?.sans ? "44px system-ui" : titleFont;
  const titleLines =
    work.personal && !work.title
      ? []
      : wrap(ctx, work.title || "Untitled", width, 2);
  canvas.dataset.titleCut = String(titleLines.length > 2);
  let y = work.personal ? inset + 22 : inset + 88;
  for (const line of titleLines.slice(0, 2)) {
    ctx.fillText(line, x, y);
    y += 58;
  }

  y += 18;
  ctx.fillStyle = light ? "#39303c" : "#e6ded7";
  ctx.font = options?.sans ? "28px system-ui" : bodyFont;
  // The card is a fixed size, so a very long work is cut where it runs out of room. The exported
  // text is never cut -- only the picture is -- and the address below points at the whole work.
  const room = Math.max(0, Math.floor((canvas.height - inset - y - 90) / 42));
  const bodyLines = wrap(ctx, work.body, width, room);
  for (const line of bodyLines.slice(0, room)) {
    ctx.fillText(line, x, y);
    y += 42;
  }

  const partial =
    options?.excerpt || titleLines.length > 2 || bodyLines.length > room;
  canvas.dataset.excerpt = String(partial);
  ctx.fillStyle = light ? "#635673" : "#c2b8ce";
  ctx.font = metaFont;
  const footer = work.personal
    ? (work.byline ?? "")
    : work.published || work.address;
  ctx.fillText(
    [partial ? "Excerpt" : "", footer].filter(Boolean).join("   ·   "),
    x,
    canvas.height - inset,
    width,
  );
  if (options) ctx.fillText(work.address, x, canvas.height - inset + 36, width);

  return canvas;
}

/**
 * Draws a work and starts a PNG download.
 *
 * toBlob is asynchronous and may return null if the browser cannot encode the image, so the caller
 * is told through a returned promise. Nothing is written to the network.
 */
export function savePNG(
  work: ShareWork,
  preview?: HTMLCanvasElement,
): Promise<boolean> {
  let canvas: HTMLCanvasElement;
  try {
    canvas = preview ?? renderCard(work);
  } catch {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        resolve(false);
        return;
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "verse-card.png";
      document.body.appendChild(link);
      link.click();
      link.remove();

      // Revoking immediately can cancel the download in some browsers; the next task is soon
      // enough for the browser to have taken the blob, and still frees it without a timer.
      queueMicrotask(() => URL.revokeObjectURL(url));
      resolve(true);
    }, "image/png");
  });
}
