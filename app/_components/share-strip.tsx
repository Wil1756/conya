"use client";

import { useEffect, useRef, useState } from "react";
import { buildWhatsAppShareUrl } from "../../shared/record-sharing.mjs";

async function copyPlainText(text: string) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the older copy method.
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "0";
    area.style.left = "0";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    return copied;
  } catch {
    return false;
  }
}

type ShareStripProps = {
  text: string;
  primary?: boolean;
};

export default function ShareStrip({ text, primary = true }: ShareStripProps) {
  const [status, setStatus] = useState("");
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  function showStatus(message: string) {
    setStatus(message);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setStatus(""), 4000);
  }

  async function copyMessage() {
    const copied = await copyPlainText(text);
    showStatus(copied
      ? "Message copied. Paste it into WhatsApp or any chat."
      : "Copy failed in this browser. Use Share on WhatsApp instead.");
  }

  return (
    <div className="cb-share">
      <div className="cb-share-copy">
        <strong>Share on WhatsApp</strong>
        <span>Short text summary only. Photos stay on your device.</span>
      </div>
      <div className="cb-share-actions">
        <a
          className={`cb-share-button${primary ? " primary" : ""}`}
          href={buildWhatsAppShareUrl(text)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => showStatus("Opening WhatsApp with a ready-to-send summary.")}
        >
          Share on WhatsApp <span aria-hidden="true">↗</span>
        </a>
        <button className="cb-share-button" type="button" onClick={copyMessage}>Copy message</button>
      </div>
      {status && <p className="cb-share-status" role="status">{status}</p>}
    </div>
  );
}
