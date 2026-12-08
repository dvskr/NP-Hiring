'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { keepHyphenatedWordsWhole } from '@/components/keep-codes';

interface Heading {
  id: string;
  text: string;
  level: number;
}

interface EditorialTOCProps {
  headings: Heading[];
  readTime?: string;
  wordCount?: number;
}

/** A heading that carries its own number: "2. Practice setting", "1) Apply", "Step 1: Earn your BSN". */
const OWN_NUMBER = /^(?:step\s+\d+\b|\d+\s*[.:)])/i;

/** The list's faded head and foot, in pixels (app/blog/[slug]/post.css, .ed-toc-list). */
const LIST_FADE_TOP = 12;
const LIST_FADE_BOTTOM = 40;

export default function EditorialTOC({ headings, readTime, wordCount }: EditorialTOCProps) {
  const [activeId, setActiveId] = useState<string>('');
  const [progress, setProgress] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  // Track active heading via IntersectionObserver
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        // Find the first heading that is intersecting from top
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
            break;
          }
        }
      },
      { rootMargin: '-90px 0px -70% 0px', threshold: 0 }
    );

    const headingEls = headings
      .map((h) => document.getElementById(h.id))
      .filter(Boolean) as HTMLElement[];

    headingEls.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, [headings]);

  // The list scrolls inside the rail (post.css). When the section in view has
  // its row out of sight, or under the list's faded head or foot, the list
  // (never the page) scrolls to set that row in its middle, so every row,
  // the last one too, comes into sight as the reader reaches its section.
  useEffect(() => {
    const list = listRef.current;
    if (!list || !activeId || list.clientHeight === 0) return;
    const row = [...list.querySelectorAll<HTMLElement>('[data-heading-id]')].find((el) => el.dataset.headingId === activeId);
    if (!row) return;
    const box = list.getBoundingClientRect();
    const at = row.getBoundingClientRect();
    if (at.top >= box.top + LIST_FADE_TOP && at.bottom <= box.bottom - LIST_FADE_BOTTOM) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    list.scrollTo({
      top: list.scrollTop + (at.top - box.top) - (box.height - at.height) / 2,
      behavior: reduce ? 'auto' : 'smooth',
    });
  }, [activeId]);

  // Track scroll progress
  const handleScroll = useCallback(() => {
    const article = document.querySelector('.editorial-prose');
    if (!article) return;
    const rect = article.getBoundingClientRect();
    const total = rect.height;
    const scrolled = Math.max(0, -rect.top);
    setProgress(Math.min(100, (scrolled / total) * 100));
  }, []);

  useEffect(() => {
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [handleScroll]);

  // Find current section name
  const currentSection = headings.find((h) => h.id === activeId)?.text || '';

  if (headings.length === 0) return null;

  // Number only h2 headings. When a section heading already carries a number
  // of its own, the list numbers none of them: a count beside it read twice
  // and could disagree ("03 2. Practice setting").
  const numbered = !headings.some((h) => h.level === 2 && OWN_NUMBER.test(h.text));
  let h2Count = 0;

  return (
    <nav className="ed-toc" aria-label="Table of contents">
      <div className="ed-toc-label">Contents</div>
      <ul className="ed-toc-list" ref={listRef}>
        {headings.map((heading) => {
          const isH3 = heading.level === 3;
          if (!isH3) h2Count++;
          return (
            <li key={heading.id}>
              <a
                href={`#${heading.id}`}
                data-heading-id={heading.id}
                className={`ed-toc-item ${isH3 ? 'ed-toc-h3' : ''} ${activeId === heading.id ? 'ed-toc-active' : ''}`}
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById(heading.id)?.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                {!isH3 && numbered && (
                  <span className="ed-toc-num">
                    {String(h2Count).padStart(2, '0')}
                  </span>
                )}
                {/* A code stays on one line: the narrow rail had left
                    "NCLEX-" above "RN" and "FNP-" above "BC". */}
                <span className="ed-toc-text">{keepHyphenatedWordsWhole(heading.text)}</span>
              </a>
            </li>
          );
        })}
      </ul>

      {/* Stats footer */}
      <div className="ed-toc-footer">
        <dl>
          {readTime && (
            <div className="ed-toc-meta-row">
              <dt className="ed-toc-meta-label">Read</dt>
              <dd className="ed-toc-meta-value">{readTime}</dd>
            </div>
          )}
          {wordCount && (
            <div className="ed-toc-meta-row">
              <dt className="ed-toc-meta-label">Words</dt>
              <dd className="ed-toc-meta-value">{wordCount.toLocaleString()}</dd>
            </div>
          )}
          {currentSection && (
            <div className="ed-toc-meta-row">
              <dt className="ed-toc-meta-label">Section</dt>
              <dd className="ed-toc-meta-value ed-toc-section-name">{currentSection}</dd>
            </div>
          )}
        </dl>
        <div className="ed-toc-progress-bar">
          <div className="ed-toc-progress-fill" style={{ width: `${progress}%` }} />
        </div>
      </div>
    </nav>
  );
}
