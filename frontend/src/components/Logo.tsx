import React from "react";

export interface LogoProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  className?: string;
  variant?: "icon" | "full";
  alt?: string;
}

/**
 * ChessInt Official Brand Logo Component.
 * Supports:
 * - variant="icon" (default): Royal Knight in golden "C" swoosh
 * - variant="full": Complete brand mark + "ChessInt" wordmark
 */
export default function Logo({
  className = "w-6 h-6",
  variant = "icon",
  alt = "ChessInt",
  ...props
}: LogoProps) {
  const src = variant === "full" ? "/logo-full.png" : "/logo-icon.png";

  return (
    <img
      src={src}
      alt={alt}
      className={`object-contain shrink-0 ${className}`}
      loading="eager"
      {...props}
    />
  );
}
