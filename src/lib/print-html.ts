/**
 * Reliable browser print helper.
 *
 * Popup windows (window.open) are frequently blocked by desktop browsers,
 * especially when triggered from async handlers, resulting in "nothing
 * happens" when the user clicks Print. We instead render into a hidden
 * same-origin iframe and call print() on its contentWindow. This bypasses
 * popup blockers entirely and works consistently with USB thermal printers.
 */
export function printHtmlDocument(fullHtml: string): void {
  try {
    const iframe = document.createElement("iframe");
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    iframe.style.visibility = "hidden";
    document.body.appendChild(iframe);

    const cleanup = () => {
      // Delay a bit so the print dialog / spooler can finish reading the doc.
      setTimeout(() => {
        try {
          iframe.parentNode?.removeChild(iframe);
        } catch {
          /* no-op */
        }
      }, 1000);
    };

    const doPrint = () => {
      const win = iframe.contentWindow;
      if (!win) {
        cleanup();
        return;
      }
      try {
        win.focus();
        win.print();
      } catch (err) {
        console.error("Print failed", err);
      }
      // Chromium fires afterprint on the iframe window; Safari doesn't
      // always, so we clean up on a timer regardless.
      try {
        win.onafterprint = cleanup;
      } catch {
        /* no-op */
      }
      setTimeout(cleanup, 60_000);
    };

    // Use srcdoc so the iframe is same-origin & fires load reliably.
    iframe.onload = () => {
      // Give layout/images a tick to settle before opening the dialog.
      setTimeout(doPrint, 150);
    };
    iframe.srcdoc = fullHtml;
  } catch (err) {
    console.error("printHtmlDocument error", err);
    // Absolute last-resort fallback so the user still gets *something*.
    const w = window.open("", "_blank");
    if (w) {
      w.document.write(fullHtml);
      w.document.close();
      setTimeout(() => {
        try {
          w.focus();
          w.print();
        } catch {
          /* no-op */
        }
      }, 200);
    }
  }
}
