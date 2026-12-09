'use client';

/**
 * Specialty finder (P3 #2) — client widget.
 *
 * Every question is visible at once in native radio fieldsets, paired with a
 * live-updating matches paper. All scoring lives in ./specialty-quiz-model.ts.
 */
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Info, RotateCcw, X } from 'lucide-react';
import { brand } from '@/config/brand';
import ToolStyles from './ToolStyles';
import {
  NpResultPaper,
  NpStamp,
  NpWorkArea,
} from './receipt-ruler/ReceiptRulerKit';
import { TOOL_ACCENT } from './tool-theme';
import {
  QUIZ_QUESTIONS,
  QUIZ_QUESTION_COUNT,
  TOP_MATCH_COUNT,
  rankSpecialties,
  type QuizAnswers,
  type QuizDimension,
  type SpecialtyMatch,
} from './specialty-quiz-model';

const CHIP_BASE = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '5px',
  fontSize: '11.5px',
  fontWeight: 700,
  padding: '4px 10px',
  borderRadius: '999px',
} as const;

function MatchCard({ match, rank }: { match: SpecialtyMatch; rank: number }) {
  return (
    <article
      style={{
        padding: '18px 20px',
        borderRadius: '18px',
        background: '#FAF5F0',
        border: rank === 1 ? '1.5px solid #FBCFE8' : '1px solid #ECE2DA',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', marginBottom: '10px' }}>
        <div>
          <p style={{ fontSize: '11px', fontWeight: 700, color: '#6F6168', textTransform: 'uppercase', letterSpacing: '0.09em', margin: '0 0 3px' }}>
            Match #{rank}
          </p>
          <h3 className="font-lora" style={{ fontSize: '1.15rem', fontWeight: 700, color: '#1F1A1D', margin: 0, lineHeight: 1.25 }}>
            {match.label}
          </h3>
        </div>
        <span
          style={{
            flexShrink: 0,
            textAlign: 'center',
            padding: '7px 12px',
            borderRadius: '12px',
            background: '#FFFFFF',
            border: '1px solid #FBCFE8',
            color: '#9D174D',
          }}
        >
          <span style={{ display: 'block', fontSize: '19px', fontWeight: 800, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
            {match.matchPct}%
          </span>
          <span style={{ display: 'block', fontSize: '10px', fontWeight: 700, marginTop: '2px', color: '#6F6168' }}>
            {match.matchedCount}/{match.answeredCount} matched
          </span>
        </span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '12px' }}>
        {match.matchedDimensions.map((dimension) => (
          <span key={`m-${dimension}`} style={{ ...CHIP_BASE, background: '#F0FDFA', border: '1px solid #99F6E4', color: '#0B5D56' }}>
            <Check size={11} aria-hidden="true" /> {dimension}
          </span>
        ))}
        {match.unmatchedDimensions.map((dimension) => (
          <span key={`u-${dimension}`} style={{ ...CHIP_BASE, background: '#FFFFFF', border: '1px solid #ECE2DA', color: '#6F6168' }}>
            <X size={11} aria-hidden="true" /> {dimension}
          </span>
        ))}
      </div>

      {match.premium && (
        <p style={{ fontSize: '12.5px', color: '#3F353A', margin: '0 0 12px', lineHeight: 1.55 }}>
          <strong>
            +{match.premium.minPct} to {match.premium.maxPct}% premium
          </strong>{' '}
          over the all-{brand.niche.short} median, as published in our salary guide and applied to that
          median as an estimate. Driver: {match.premium.driver.toLowerCase()}.
        </p>
      )}

      {match.distinctRoleNote && (
        <p style={{ fontSize: '12px', color: '#92400E', background: '#FFFBEB', border: '1px solid #FDE68A', padding: '10px 12px', borderRadius: '12px', margin: '0 0 12px', lineHeight: 1.5 }}>
          {match.distinctRoleNote}
        </p>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        <Link
          href={match.jobsPath}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '8px 15px', borderRadius: '999px', background: TOOL_ACCENT, color: '#FFFFFF', fontSize: '12.5px', fontWeight: 700, textDecoration: 'none' }}
        >
          Open roles <ArrowRight size={13} />
        </Link>
        {match.salaryPath && (
          <Link
            href={match.salaryPath}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '8px 15px', borderRadius: '999px', background: '#EEF2FF', color: '#4338CA', fontSize: '12.5px', fontWeight: 700, textDecoration: 'none' }}
          >
            Pay detail <ArrowRight size={13} />
          </Link>
        )}
      </div>
    </article>
  );
}

export default function SpecialtyFinderQuiz() {
  const [answers, setAnswers] = useState<QuizAnswers>({});

  const answeredCount = useMemo(
    () => QUIZ_QUESTIONS.filter((question) => Boolean(answers[question.id])).length,
    [answers],
  );

  const ranked = useMemo(() => rankSpecialties(answers), [answers]);
  const top = ranked.slice(0, TOP_MATCH_COUNT);
  const rest = ranked.slice(TOP_MATCH_COUNT).filter((match) => match.matchedCount > 0);

  const setAnswer = (id: QuizDimension, value: string) =>
    setAnswers((current) => ({ ...current, [id]: value }));

  const inputsPaper = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
        <div>
          <span style={{ fontSize: '11px', fontWeight: 700, color: TOOL_ACCENT, textTransform: 'uppercase', letterSpacing: '0.12em' }}>
            {answeredCount} of {QUIZ_QUESTION_COUNT} answered
          </span>
          <h2 className="font-lora" style={{ fontSize: '1.25rem', fontWeight: 700, color: '#1F1A1D', margin: '4px 0 0' }}>
            Your practice preferences
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setAnswers({})}
          disabled={answeredCount === 0}
          className="tool-control"
          style={{
            width: 'auto',
            padding: '7px 14px',
            borderRadius: '999px',
            fontSize: '12px',
            fontWeight: 700,
            border: '1px solid #E5D7CE',
            background: '#FAF5F0',
            color: answeredCount === 0 ? '#94A3B8' : '#1F1A1D',
            cursor: answeredCount === 0 ? 'not-allowed' : 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <RotateCcw size={13} aria-hidden="true" /> Clear
        </button>
      </div>

      <div style={{ height: '8px', borderRadius: '999px', background: '#EDE3DA', overflow: 'hidden' }}>
        <div
          style={{
            width: `${(answeredCount / QUIZ_QUESTION_COUNT) * 100}%`,
            height: '100%',
            borderRadius: '999px',
            background: TOOL_ACCENT,
            transition: 'width 0.25s ease',
          }}
        />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
        {QUIZ_QUESTIONS.map((question, questionIndex) => (
          <fieldset
            key={question.id}
            style={{ border: 0, padding: '0 0 16px', margin: 0, borderBottom: questionIndex < QUIZ_QUESTIONS.length - 1 ? '1px solid #ECE2DA' : 'none' }}
          >
            <legend style={{ padding: 0, fontSize: '14.5px', fontWeight: 800, color: '#1F1A1D', marginBottom: '10px' }}>
              {questionIndex + 1}. {question.prompt}
            </legend>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
              {question.options.map((option) => {
                const optionId = `q-${question.id}-${option.value}`;
                const isSelected = answers[question.id] === option.value;
                return (
                  <label
                    key={option.value}
                    htmlFor={optionId}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      cursor: 'pointer',
                      padding: '10px 13px',
                      borderRadius: '12px',
                      border: isSelected ? '1.5px solid #BE185D' : '1px solid #E5D7CE',
                      background: isSelected ? '#FDF2F8' : '#FAF5F0',
                      fontSize: '13.5px',
                      fontWeight: isSelected ? 700 : 500,
                      color: isSelected ? '#9D174D' : '#3F353A',
                    }}
                  >
                    <input
                      id={optionId}
                      className="tool-control"
                      type="radio"
                      name={`quiz-${question.id}`}
                      value={option.value}
                      checked={isSelected}
                      onChange={() => setAnswer(question.id, option.value)}
                      style={{ width: '16px', height: '16px', flexShrink: 0, accentColor: TOOL_ACCENT, margin: 0, padding: 0 }}
                    />
                    {option.label}
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>
    </div>
  );

  const resultPaper = (
    <NpResultPaper
      eyebrow="Specialties Matching Your Preferences"
      badge={
        <NpStamp
          label={answeredCount === 0 ? 'Waiting for answers' : `${answeredCount}/${QUIZ_QUESTION_COUNT} answered`}
          tone={answeredCount === QUIZ_QUESTION_COUNT ? 'good' : 'brand'}
        />
      }
    >
      <div aria-live="polite">
        {answeredCount === 0 ? (
          <div style={{ padding: '28px 18px', borderRadius: '16px', background: '#FAF5F0', border: '1px solid #ECE2DA', textAlign: 'center' }}>
            <p style={{ fontSize: '14.5px', fontWeight: 700, color: '#1F1A1D', margin: 0 }}>
              Answer any question on the left to rank matching specialties live
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {top.map((match, index) => (
              <MatchCard key={match.slug} match={match} rank={index + 1} />
            ))}
          </div>
        )}
      </div>

      {rest.length > 0 && (
        <div>
          <h3 style={{ fontSize: '11.5px', fontWeight: 700, color: '#6F6168', textTransform: 'uppercase', letterSpacing: '0.09em', margin: '0 0 10px' }}>
            Also worth considering
          </h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
            {rest.map((match) => (
              <Link
                key={match.slug}
                href={match.jobsPath}
                className="tool-link"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '8px 13px',
                  borderRadius: '999px',
                  background: '#FAF5F0',
                  border: '1px solid #E5D7CE',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  color: '#1F1A1D',
                  textDecoration: 'none',
                }}
              >
                {match.label}
                <span style={{ fontSize: '11.5px', fontWeight: 700, color: TOOL_ACCENT, fontVariantNumeric: 'tabular-nums' }}>
                  {match.matchPct}%
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: '9px', alignItems: 'flex-start', padding: '13px 15px', borderRadius: '14px', background: '#FAF5F0', border: '1px solid #ECE2DA' }}>
        <Info size={15} color="#6F6168" aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
        <p style={{ fontSize: '12px', color: '#5A4A42', margin: 0, lineHeight: 1.55 }}>
          This sorts specialties against the preferences you entered. It is not an aptitude test, it
          does not know your certification, your program, or your state, and it is not career advice.
        </p>
      </div>
    </NpResultPaper>
  );

  return (
    <div>
      <ToolStyles />
      <NpWorkArea
        variant="balanced"
        inputs={inputsPaper}
        result={resultPaper}
        bar={
          answeredCount > 0 && top[0]
            ? { figure: `${top[0].matchPct}%`, label: top[0].label }
            : null
        }
      />
    </div>
  );
}
