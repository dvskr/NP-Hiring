'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { CircleCheck, AlertCircle, Send, Loader2 } from 'lucide-react';
import {
    CONTACT_MESSAGE_MIN_LENGTH,
    contactMessageShortfall,
    contactMessageTooShortError,
} from '@/lib/contact-form-rules';

interface ContactFormData {
    name: string;
    email: string;
    subject: string;
    message: string;
}

/* Berry Editorial (2026-12-08): the form's heading stands on the page's blush
   band, and its fields sit on a white card below it. The fields, their
   validation, the submit handler, the API route and every message are as
   they were; only the look changed. The base classes (tr-h2, tr-btn,
   tr-btn__arrow) come from components/trust/trust-styles.ts, which the page
   prints.

   Static CSS only: no template interpolation in style blocks.

   Contrast, on the white card: a label is ink #3A1626 (15.9:1), a field's
   border #A68C97 (3.1:1, the field's edge), its placeholder #74505F on cream
   (6.5:1) and a field error #9C134F (8.0:1). The sent note is leaf #23704E
   on leaf tint (5.0:1) with #4E3440 words (9.3:1); the error note is #9C134F
   on blush (6.6:1).

   Every field carries be-input beside ct-input: the site's INPUT
   STANDARDIZATION and INPUT COLORS rules (app/globals.css) skip it. Those
   rules outweigh one class, so they painted the name and email fields grey,
   gave every field its shadow and typed the inputs in slate; .ct-input alone
   now draws them, flat on cream, typed in ink.

   Motion (library feedback-tick-draw): the sent note's tick draws itself
   once. Nothing moves under prefers-reduced-motion or in print. */
const FORM_CSS = `
.ct-form { min-width: 0; }
.ct-form-card {
    margin-top: clamp(22px, 2vw, 30px);
    padding: clamp(24px, 3vw, 44px);
    border-radius: 32px;
    background: #FFFFFF;
    box-shadow: 0 24px 60px rgba(126, 15, 64, 0.1);
}
.ct-fields { display: flex; flex-direction: column; gap: 20px; }
.ct-label {
    display: block;
    margin-bottom: 8px;
    font-size: 14.5px;
    font-weight: 700;
    line-height: 1.4;
    color: #3A1626;
}
.ct-input {
    display: block;
    width: 100%;
    box-sizing: border-box;
    min-height: 52px;
    padding: 13px 18px;
    font-family: inherit;
    /* 16px keeps iOS Safari from zooming the page when a field takes focus. */
    font-size: 16px;
    line-height: 1.4;
    color: #3A1626;
    background: #FFF8F2;
    border: 1px solid #A68C97;
    border-radius: 16px;
    transition: border-color 0.15s ease, background-color 0.15s ease;
}
.ct-input::placeholder { color: #74505F; opacity: 1; }
.ct-input:hover { border-color: #74505F; }
.ct-input:focus { outline: none; }
.ct-input:focus-visible {
    border-color: #B8185F;
    background: #FFFFFF;
    outline: 2px solid #B8185F;
    outline-offset: 2px;
}
.ct-input[aria-invalid="true"] { border-color: #B8185F; background: #FFF5F8; }
select.ct-input {
    appearance: none;
    -webkit-appearance: none;
    padding-right: 48px;
    cursor: pointer;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23B8185F' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
    background-repeat: no-repeat;
    background-position: right 18px center;
    background-size: 16px 16px;
}
textarea.ct-input { min-height: 140px; resize: vertical; }
.ct-field-error {
    margin: 7px 0 0;
    font-size: 13.5px;
    font-weight: 600;
    line-height: 1.45;
    color: #9C134F;
}
.ct-submit { width: 100%; margin-top: 4px; }
.ct-submit:disabled {
    cursor: not-allowed;
    opacity: 0.6;
    transform: none;
    background: #B8185F;
}

/* ── The notes after a send ── */
.ct-note {
    display: flex;
    align-items: center;
    gap: 14px;
    margin-bottom: 24px;
    padding: 16px 20px;
    border-radius: 20px;
}
.ct-note > svg { flex: 0 0 auto; }
.ct-note--ok { background: #DCEFE3; color: #23704E; }
.ct-note--bad { background: #FBE3EC; color: #9C134F; }
.ct-note-title { margin: 0; font-size: 15px; font-weight: 700; line-height: 1.4; }
.ct-note-text { margin: 2px 0 0; font-size: 14px; line-height: 1.5; color: #4E3440; }
/* The tick is the icon's one path (lucide CircleCheck: a circle, then the
   tick, 8.5 units long). */
@media (prefers-reduced-motion: no-preference) {
    .ct-note--ok svg path {
        stroke-dasharray: 9;
        stroke-dashoffset: 9;
        animation: ct-tick-draw 0.5s 0.15s ease-out forwards;
    }
}
@keyframes ct-tick-draw { to { stroke-dashoffset: 0; } }

@media (prefers-reduced-motion: reduce) {
    .ct-input { transition: none; }
}
@media print {
    .ct-note--ok svg path { animation: none !important; stroke-dashoffset: 0; }
}
`;

function FieldLabel({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) {
    return (
        <label htmlFor={htmlFor} className="ct-label">
            {children}
        </label>
    );
}

export default function ContactForm() {
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitStatus, setSubmitStatus] = useState<'idle' | 'success' | 'error'>('idle');
    const [errorMessage, setErrorMessage] = useState('');
    const { register, handleSubmit, reset, formState: { errors } } = useForm<ContactFormData>();

    const onSubmit = async (data: ContactFormData) => {
        setIsSubmitting(true);
        setSubmitStatus('idle');
        setErrorMessage('');
        try {
            const response = await fetch('/api/contact', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data),
            });
            const result = await response.json();
            if (response.ok && result.success) {
                setSubmitStatus('success');
                reset();
            } else {
                setSubmitStatus('error');
                setErrorMessage(result.error || 'Failed to send message. Please try again.');
            }
        } catch (error) {
            console.error('Contact form error:', error);
            setSubmitStatus('error');
            setErrorMessage('Failed to send message. Please try again or email us directly.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="ct-form">
            <style>{FORM_CSS}</style>
            <h2 id="contact-form-heading" className="tr-h2 tr-h2--pair">Send Us a <em>Message</em></h2>

            <div className="ct-form-card">
                {submitStatus === 'success' && (
                    <div className="ct-note ct-note--ok" role="status">
                        <CircleCheck size={24} aria-hidden="true" />
                        <div>
                            <p className="ct-note-title">Message sent.</p>
                            <p className="ct-note-text">We will respond within 24 to 48 hours.</p>
                        </div>
                    </div>
                )}
                {submitStatus === 'error' && (
                    <div className="ct-note ct-note--bad" role="alert">
                        <AlertCircle size={24} aria-hidden="true" />
                        <div>
                            <p className="ct-note-title">Error</p>
                            <p className="ct-note-text">{errorMessage}</p>
                        </div>
                    </div>
                )}

                <form onSubmit={handleSubmit(onSubmit)} className="ct-fields">
                    <div>
                        <FieldLabel htmlFor="name">Name</FieldLabel>
                        <input id="name" type="text" placeholder="Your full name" {...register('name', { required: 'Name is required', minLength: { value: 2, message: 'Name must be at least 2 characters' } })} className="ct-input be-input" aria-invalid={errors.name ? true : undefined} />
                        {errors.name && <p className="ct-field-error">{errors.name.message}</p>}
                    </div>
                    <div>
                        <FieldLabel htmlFor="email">Email</FieldLabel>
                        <input id="email" type="email" placeholder="your.email@example.com" {...register('email', { required: 'Email is required', pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Please enter a valid email' } })} className="ct-input be-input" aria-invalid={errors.email ? true : undefined} />
                        {errors.email && <p className="ct-field-error">{errors.email.message}</p>}
                    </div>
                    <div>
                        <FieldLabel htmlFor="subject">Subject</FieldLabel>
                        <select id="subject" {...register('subject', { required: 'Please select a subject' })} className="ct-input be-input" aria-invalid={errors.subject ? true : undefined}>
                            <option value="">Select a subject...</option>
                            <option value="General Inquiry">General Inquiry</option>
                            <option value="Job Seeker Support">Job Seeker Support</option>
                            <option value="Employer Support">Employer Support</option>
                            <option value="Report a Bug">Report a Bug</option>
                            <option value="Partnership Inquiry">Partnership Inquiry</option>
                            <option value="Technical Issue">Technical Issue</option>
                            <option value="Feedback">Feedback</option>
                            <option value="Other">Other</option>
                        </select>
                        {errors.subject && <p className="ct-field-error">{errors.subject.message}</p>}
                    </div>
                    <div>
                        <FieldLabel htmlFor="message">Message</FieldLabel>
                        <textarea id="message" rows={5} placeholder={`Tell us how we can help (at least ${CONTACT_MESSAGE_MIN_LENGTH} characters)`} {...register('message', {
                            required: 'Message is required',
                            validate: (value) => {
                                const shortfall = contactMessageShortfall(value);
                                return shortfall === 0 || contactMessageTooShortError(shortfall);
                            },
                        })} className="ct-input be-input" aria-invalid={errors.message ? true : undefined} />
                        {errors.message && <p className="ct-field-error">{errors.message.message}</p>}
                    </div>
                    <button type="submit" disabled={isSubmitting} className="tr-btn ct-submit">
                        {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <span className="tr-btn__arrow" aria-hidden="true"><Send size={16} /></span>}
                        {isSubmitting ? 'Sending...' : 'Send Message'}
                    </button>
                </form>
            </div>
        </div>
    );
}
