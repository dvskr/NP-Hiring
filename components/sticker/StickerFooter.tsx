interface StickerFooterProps {
  /** Action word, e.g. "Read guide". The arrow is added here. */
  action: string;
}

/** Card footer pinned to the bottom: the action word, at the right. Decorative. */
export default function StickerFooter({ action }: StickerFooterProps) {
  return (
    <span className="stk-bar" aria-hidden="true">
      <span className="stk-action">{action} →</span>
    </span>
  );
}
