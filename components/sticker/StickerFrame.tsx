import type { CSSProperties, ReactNode } from 'react';

interface StickerFrameProps {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/**
 * Large rounded frame (radius 32, the soft frame shadow) around an embedded
 * widget or picture. Whatever it wraps sits flat inside it (.stk-frame > *
 * drops its own radius, shadow and border), so only the frame shows.
 */
export default function StickerFrame({ children, className, style }: StickerFrameProps) {
  return (
    <div className={['stk-frame', className].filter(Boolean).join(' ')} style={style}>
      {children}
    </div>
  );
}
