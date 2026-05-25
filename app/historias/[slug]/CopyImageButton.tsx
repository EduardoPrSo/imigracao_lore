"use client";

import { Copy } from "lucide-react";
import { useState } from "react";

export function CopyImageButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  async function copyUrl() {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <button className="button secondary" type="button" onClick={copyUrl}>
      <Copy size={18} aria-hidden="true" />
      {copied ? "Copiado" : "Copiar link"}
    </button>
  );
}
