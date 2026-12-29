import React, { useState } from "react";
import { ImageIcon } from "lucide-react";

interface ImageWithFallbackProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackClassName?: string;
  iconClassName?: string;
  onClick?: () => void;
  onLoad?: React.ReactEventHandler<HTMLImageElement>;
  onMouseDown?: React.MouseEventHandler<HTMLImageElement>;
  draggable?: boolean;
  style?: React.CSSProperties;
}

export const ImageWithFallback: React.FC<ImageWithFallbackProps> = ({
  src,
  alt,
  className,
  fallbackClassName,
  iconClassName,
  onClick,
  onLoad,
  onMouseDown,
  draggable,
  style,
}) => {
  const [hasError, setHasError] = useState(false);

  if (!src || hasError) {
    return (
      <div className={fallbackClassName} role="img" aria-label={alt} style={style}>
        <ImageIcon className={iconClassName} aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onLoad={onLoad}
      onError={() => setHasError(true)}
      onClick={onClick}
      onMouseDown={onMouseDown}
      onContextMenu={(event) => event.preventDefault()}
      draggable={draggable ?? false}
      className={className}
      style={style}
      loading="lazy"
    />
  );
};