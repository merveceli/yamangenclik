"use client";

import { useState } from "react";

export default function AssetImage({
  src,
  alt,
  className = "",
  fallbackLabel,
  fallbackClassName = "",
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  fallbackClassName?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center text-center select-none ${fallbackClassName}`}
        title={`Görsel yolu: public${src}`}
      >
        <span className="text-[11px] font-extrabold opacity-80 px-2 leading-tight">
          {fallbackLabel ?? alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
