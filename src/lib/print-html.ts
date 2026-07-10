/**
 * Reliable browser print helper.
 *
 * Popup windows (window.open) are blocked by desktop browsers when triggered
 * from async handlers, so we render into a hidden same-origin iframe.
 *
 * IMPORTANT: We inject an auto-print <script> INSIDE the document itself
 * rather than calling iframe.contentWindow.print() from the parent. This
 * matters for USB thermal printers (BOXP / Epson TM / Xprinter / etc.):
 *
 *   - Chrome/Edge sometimes silently drop `print()` calls issued from the
 *     parent frame against a hidden iframe, especially when the parent
 *     currently has focus (which it always does after a click handler).
 *   - Some thermal drivers only spool if the print command is fired from
 *     the document's own window AFTER images (logo, UPI QR) have decoded.
 *   - `srcdoc` fires `onload` before <img> resources finish loading, so a
 *     parent-side print() can race and render an empty page.
 *
 * The in-document script waits for window.load (all images decoded) then
 * calls window.print(), which the driver accepts reliably.
 */
export function printHtmlDocument(fullHtml: string): void {
  try {
    const iframe = document.createElement("iframe");
    iframe.setAttribute("aria-hidden", "true");
    // Keep it off-screen but NOT display:none — hidden iframes are throttled
    // by some browsers and their print() may be a no-op.
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "1px";
    iframe.style.height = "1px";
    iframe.style.border = "0";
    iframe.style.opacity = "0";
    iframe.style.pointerEvents = "none";
    document.body.appendChild(iframe);

    const cleanup = () => {
      setTimeout(() => {
        try {
          iframe.parentNode?.removeChild(iframe);
        } catch {
          /* no-op */
        }
      }, 1500);
    };

    // Inject a self-printing script into the document so the print command
    // is issued from the iframe's own window after all images have loaded.
    const autoPrintScript = `
<script>
  (function(){
    function fire(){
      try { window.focus(); } catch(e){}
      try { window.print(); } catch(e){ console.error('print()', e); }
    }
    function ready(){
      // Wait one animation frame so layout is applied, then print.
      requestAnimationFrame(function(){ setTimeout(fire, 50); });
    }
    if (document.readyState === 'complete') {
      ready();
    } else {
      window.addEventListener('load', ready);
    }
    window.onafterprint = function(){
      // Signal parent that we're done so it can remove the iframe.
      try { parent.postMessage({ __lovablePrintDone: true }, '*'); } catch(e){}
    };
  })();
</script>`;

    // Centering CSS — ensures thermal/A4/A5 receipts print horizontally
    // centered on the physical paper regardless of driver page size mismatch
    // (e.g. 58mm content on an 80mm roll, or thermal content sent to A4).
    const centeringCss = `
<style id="__lovable-center">
  html, body { width: 100% !important; margin: 0 auto !important; }
  body { display: flex !important; flex-direction: column !important; align-items: center !important; justify-content: flex-start !important; }
  body > * { margin-left: auto !important; margin-right: auto !important; }
  @media print {
    html, body { width: 100% !important; margin: 0 auto !important; }
    body { display: flex !important; flex-direction: column !important; align-items: center !important; }
    body > * { margin-left: auto !important; margin-right: auto !important; }
  }
</style>`;

    // Splice the auto-print script just before </body> if possible, else append.
    let injected = /<\/body>/i.test(fullHtml)
      ? fullHtml.replace(/<\/body>/i, `${autoPrintScript}</body>`)
      : fullHtml + autoPrintScript;
    // Inject centering CSS into <head> (or prepend if no <head>).
    injected = /<\/head>/i.test(injected)
      ? injected.replace(/<\/head>/i, `${centeringCss}</head>`)
      : centeringCss + injected;

    const onMsg = (ev: MessageEvent) => {
      if (ev?.data?.__lovablePrintDone) {
        window.removeEventListener("message", onMsg);
        cleanup();
      }
    };
    window.addEventListener("message", onMsg);

    // Use document.open/write/close instead of srcdoc — write() reliably
    // triggers resource loading (images, fonts) in the iframe's context,
    // and the embedded <script> runs deterministically.
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(injected);
      doc.close();
    } else {
      iframe.srcdoc = injected;
    }

    // Absolute safety net: force cleanup after 60s even if afterprint never fires.
    setTimeout(cleanup, 60_000);
  } catch (err) {
    console.error("printHtmlDocument error", err);
    // Last-resort fallback.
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
      }, 300);
    }
  }
}
