'use client';

/**
 * Share the post: three controls with visible names (unit C2).
 *
 *   Copy link   writes the employer's tracked link to the clipboard, then says
 *               "Link copied" in a polite live region that is on the page
 *               from the start. When the browser refuses the clipboard, the
 *               link appears in a read-only field, selected, to copy by hand.
 *   LinkedIn    LinkedIn's share page, in a new tab.
 *   Email       a new message with the link, in a new tab.
 *
 * None of them takes the employer through the tracked link themselves: the
 * share row is ticked by visits from other people (shortlink_clicks under
 * the employer-share tag), so the copy control is a button, never an anchor
 * to that address. The links come from the checklist (share-links.ts).
 *
 * `lead` draws Copy link as the solid button: for the place where sharing is
 * the one thing to do next (the first numbered step, a dashboard card's next
 * step). On a phone the three take the width they are given: Copy link
 * across, LinkedIn and Email side by side under it.
 */
import { useEffect, useRef, useState } from 'react';
import { Copy, Mail } from 'lucide-react';
import { shareButtonLabels, type ShareLinks } from '@/lib/employer/post-checklist';
import { EmpAnnounce, EmpButton, EmpButtonLink, EmpInput } from '@/components/employer/ui';
import { liveCopy } from './live-page-copy';
import './checklist.css';

/** How long the button reads "Link copied" before it reads "Copy link" again. */
const COPIED_FOR_MS = 4_000;

export interface ShareButtonsViewProps {
  links: ShareLinks;
  copied: boolean;
  refused: boolean;
  onCopy: () => void;
  /** Sharing is the one thing to do next here: Copy link is the solid button. */
  lead?: boolean;
}

/** The share controls as they look in each state; ShareButtons holds the state. */
export function ShareButtonsView({ links, copied, refused, onCopy, lead = false }: ShareButtonsViewProps) {
  const labels = shareButtonLabels();
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (refused) field.current?.select();
  }, [refused]);

  return (
    <div className="ec-share-wrap">
      {/* On a phone: Copy link across the row, LinkedIn and Email side by side under it. A row from 480px. */}
      <div className="ec-share">
        <EmpButton variant={lead ? 'primary' : 'secondary'} size="sm" icon={<Copy size={16} aria-hidden />} onClick={onCopy}>
          {copied ? labels.copied : labels.copy}
        </EmpButton>
        <EmpButtonLink href={links.linkedin} variant="secondary" size="sm" newTab>
          {labels.linkedin}
        </EmpButtonLink>
        <EmpButtonLink href={links.email} variant="secondary" size="sm" icon={<Mail size={16} aria-hidden />} newTab>
          {labels.email}
        </EmpButtonLink>
      </div>
      {refused ? (
        <EmpInput
          ref={field}
          label={liveCopy.shareFieldLabel()}
          hint={liveCopy.shareFieldHint()}
          value={links.copy}
          readOnly
          onFocus={(event) => event.currentTarget.select()}
          fieldClassName="mt-3"
        />
      ) : null}
      <EmpAnnounce message={copied ? labels.copied : ''} />
    </div>
  );
}

async function writeToClipboard(text: string): Promise<boolean> {
  try {
    if (!navigator.clipboard?.writeText) return false;
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function ShareButtons({ links, lead = false }: { links: ShareLinks; lead?: boolean }) {
  const [copied, setCopied] = useState(false);
  const [refused, setRefused] = useState(false);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), COPIED_FOR_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    const ok = await writeToClipboard(links.copy);
    setRefused(!ok);
    setCopied(ok);
  };

  return <ShareButtonsView links={links} copied={copied} refused={refused} onCopy={copy} lead={lead} />;
}
