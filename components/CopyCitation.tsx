'use client';

import { useRef, useState } from 'react';
import { Copy, Check } from 'lucide-react';
import './copy-citation.css';

interface CopyCitationProps {
    citation: string;
}

type CopyState = 'idle' | 'copied' | 'manual';

const NOTES: Record<CopyState, string> = {
    idle: '',
    copied: 'Citation copied.',
    manual: 'Your browser blocked copying, so the citation is selected: copy it with your keyboard.',
};

/** How long the tick stays on the button after a copy. */
const COPIED_MS = 2000;

/**
 * A citation to copy (Berry Editorial, 2026-12-08): the text on a white sheet
 * with a hairline edge, a round berry copy button, and a short note that says
 * what happened. When the browser refuses the clipboard, the citation is
 * selected instead, so the reader can copy it by hand. The sheet's own white
 * ground keeps the note readable on any band. Used on /press, /salary-guide,
 * /reports/np-pay and the licensure checker.
 */
export default function CopyCitation({ citation }: CopyCitationProps) {
    const [state, setState] = useState<CopyState>('idle');
    const textRef = useRef<HTMLParagraphElement>(null);

    const selectText = () => {
        const node = textRef.current;
        const selection = window.getSelection();
        if (!node || !selection) return;
        const range = document.createRange();
        range.selectNodeContents(node);
        selection.removeAllRanges();
        selection.addRange(range);
    };

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(citation);
            setState('copied');
            window.setTimeout(() => setState((now) => (now === 'copied' ? 'idle' : now)), COPIED_MS);
        } catch {
            selectText();
            setState('manual');
        }
    };

    return (
        <div className="cc" data-state={state}>
            <p ref={textRef} className="cc__text">
                {citation}
            </p>
            <p className="cc__note" role="status">
                {NOTES[state]}
            </p>
            <button
                type="button"
                onClick={handleCopy}
                className="cc__btn"
                aria-label="Copy citation"
                title="Copy to clipboard"
            >
                {state === 'copied' ? <Check size={20} aria-hidden="true" /> : <Copy size={20} aria-hidden="true" />}
            </button>
        </div>
    );
}
