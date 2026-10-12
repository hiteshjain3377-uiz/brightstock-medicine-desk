import { isRawBtActive, tryPrintHtmlViaRawBt } from "@/lib/rawbt-printer";
import { isBtPrinterActive, tryPrintHtmlViaBluetooth } from "@/lib/bluetooth-printer";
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
// Thermal-friendly spacing applied to every bill format (USB + Bluetooth):
// a little more line height and breathing room around dashed separators so
// lines never touch or cross text on 58/80mm paper.
const SPACING_CSS = `
<style id="__salezy-receipt-spacing">
  /* Classic thermal-printer look: bold-ish, crisp monospace, larger sizes.
     Keeps existing bold lines (e.g. GRAND TOTAL) and relative size hierarchy. */
  html,body,body *{font-family:'Lucida Console','Consolas','DejaVu Sans Mono','Droid Sans Mono','Roboto Mono','Menlo',monospace !important;color:#000 !important;letter-spacing:0 !important}
  body{font-size:12px !important;font-weight:500}
  [style*="font-size: 7px"],[style*="font-size:7px"]{font-size:10px !important}
  [style*="font-size: 8px"],[style*="font-size:8px"]{font-size:11px !important}
  [style*="font-size: 9px"],[style*="font-size:9px"]{font-size:12px !important}
  [style*="font-size: 10px"],[style*="font-size:10px"]{font-size:12px !important}
  [style*="font-size: 11px"],[style*="font-size:11px"]{font-size:14px !important}
  [style*="font-size: 12px"],[style*="font-size:12px"]{font-size:15px !important}
  [style*="font-size: 14px"],[style*="font-size:14px"]{font-size:16px !important}
  [style*="width: 40px"]{width:auto !important;min-width:56px;white-space:nowrap}
  [style*="width: 20px"]{width:auto !important;min-width:28px}
  body{line-height:1.4 !important;-webkit-font-smoothing:none}
  body div,body span{line-height:1.4}
  body img{display:block;margin-left:auto;margin-right:auto}
  [style*="justify-content: space-between"],[style*="justify-content:space-between"]{gap:6px;align-items:baseline}
  [style*="justify-content: space-between"] > span:last-child{white-space:nowrap;text-align:right}
  .border-b,[style*="border-bottom"]{padding-bottom:3px !important;margin-bottom:4px !important}
  .border-t,[style*="border-top"]{padding-top:3px !important;margin-top:4px !important}
  .hr{margin:6px 0 !important}
</style>`;

export function printHtmlDocument(rawHtml: string): void {
  const fullHtml = /<\/head>/i.test(rawHtml)
    ? rawHtml.replace(/<\/head>/i, `${SPACING_CSS}</head>`)
    : SPACING_CSS + rawHtml;
  // Optional Bluetooth printer (per device). Falls back to the normal print
  // window when not connected, unsupported, or the print fails.
  if (isBtPrinterActive()) {
    tryPrintHtmlViaBluetooth(fullHtml).then((ok) => {
      if (!ok) printViaBrowser(fullHtml);
    });
    return;
  }
  // Optional RawBT mode for Android POS terminals with a built-in printer.
  if (isRawBtActive()) {
    tryPrintHtmlViaRawBt(fullHtml).then((ok) => {
      if (!ok) printViaBrowser(fullHtml);
    });
    return;
  }
  printViaBrowser(fullHtml);
}

function printViaBrowser(fullHtml: string): void {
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


/**
 * Prints markup using the *main document* so that `@page` rules (physical label
 * size, zero margins) are honoured by Chrome — printing an iframe makes the
 * browser fall back to the top document's page setup, which produced oversized
 * A4 pages with header/footer artifacts (date, URL, "1/7").
 *
 * Everything else on the page is hidden for the duration of the print.
 */
export function printInPage(bodyHtml: string, css: string, rootId = "barcode-print-root"): void {
  document.getElementById(rootId)?.remove();
  document.getElementById(`${rootId}-style`)?.remove();

  const root = document.createElement("div");
  root.id = rootId;
  root.innerHTML = bodyHtml;

  const style = document.createElement("style");
  style.id = `${rootId}-style`;
  // Keep the supplied print CSS at the stylesheet's top level. In particular,
  // @page must not be nested inside @media print: Chromium can ignore a
  // dynamically inserted nested @page rule and then falls back to A4 with its
  // date, title, URL and page-number header/footer bands.
  style.textContent = `
    ${css}
    @media screen {
      #${rootId} { display: none !important; }
    }
    @media print {
      /* Hide the whole app shell, keep only the label root. */
      html > body > *:not(#${rootId}) { display: none !important; }
      html, body {
        margin: 0 !important; padding: 0 !important; border: 0 !important;
        background: #fff !important;
        width: auto !important; height: auto !important;
        min-height: 0 !important; max-height: none !important;
        overflow: visible !important;
        -webkit-print-color-adjust: exact; print-color-adjust: exact;
      }
      #${rootId} {
        display: block !important; position: static !important;
        margin: 0 !important; padding: 0 !important;
        width: auto !important; height: auto !important;
        visibility: visible !important; opacity: 1 !important;
      }
    }
  `;

  document.head.appendChild(style);
  document.body.appendChild(root);

  let done = false;
  const cleanup = () => {
    if (done) return;
    done = true;
    setTimeout(() => {
      root.remove();
      style.remove();
      window.removeEventListener("afterprint", cleanup);
    }, 300);
  };

  // Chrome/Edge/Firefox fire afterprint; Safari often does not, so also use a
  // long safety timer. window.print() is synchronous in Chrome/Safari and
  // async in Firefox — both are covered.
  window.addEventListener("afterprint", cleanup);

  // Two frames give the browser time to lay out the mm-sized labels before the
  // print dialog snapshots the document.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      try {
        window.print();
      } catch (err) {
        console.error("print failed", err);
      }
      setTimeout(cleanup, 60_000);
    }),
  );
}
