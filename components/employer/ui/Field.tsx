/**
 * Fields of the employer UI kit. Server components can render them; a field
 * that reacts to typing is given its handlers by a client component.
 *
 *   <EmpInput label="Company name" name="company" value={name} onChange={onName} error={errors.company} />
 *   <EmpTextarea label="Company description" hint="Two or three sentences." optional />
 *   <EmpSelect label="Status" value={status} onChange={onStatus}>
 *     <option value="all">All</option>
 *   </EmpSelect>
 *   <EmpCheckbox label="Email Dana about this" checked={notify} onChange={onNotify} />
 *
 * Each ties itself together: the label by `for`, the hint and the error by
 * aria-describedby, and aria-invalid while there is an error. Text is 16px,
 * and a focused field changes its edge and draws no ring.
 *
 * For any other control, EmpField does the tying and hands you what the
 * control needs:
 *
 *   <EmpField label="State" hint="Where the role is based.">
 *     {(control) => <StatePicker {...control} value={state} onChange={setState} />}
 *   </EmpField>
 *
 * No red star: a field is needed unless it says "(optional)". An error is
 * read with its field and is not an alert by itself; a form with several
 * errors names them in one EmpNotice at its top.
 */
import { ChevronDown, CircleAlert } from 'lucide-react';
import { useId, type ComponentPropsWithoutRef, type ReactNode, type Ref } from 'react';
import { cx } from './cx';

/** What a control needs to be tied to its field: spread it on the control. */
export interface EmpFieldControl {
    id: string;
    'aria-describedby': string | undefined;
    'aria-invalid': true | undefined;
}

interface FieldWords {
    label: ReactNode;
    /** Help that stays: what the field is for, or the form it wants. */
    hint?: ReactNode;
    /** What is wrong and how to put it right. Its presence marks the field invalid. */
    error?: ReactNode;
    /** Adds "(optional)" to the label. */
    optional?: boolean;
}

export interface EmpFieldProps extends FieldWords {
    /** The control's id. Made up unless the page needs to link to the field. */
    id?: string;
    className?: string;
    children: (control: EmpFieldControl) => ReactNode;
}

export function EmpField({ label, hint, error, optional = false, id, className, children }: EmpFieldProps) {
    const madeUpId = useId();
    const controlId = id ?? madeUpId;
    const errorId = error ? `${controlId}-error` : undefined;
    const hintId = hint ? `${controlId}-hint` : undefined;
    // The error first: it is the news.
    const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;
    return (
        <div className={cx('ek-field', className)}>
            <label className="ek-label" htmlFor={controlId}>
                {label}
                {optional ? <span className="ek-optional"> (optional)</span> : null}
            </label>
            {children({ id: controlId, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined })}
            {error ? (
                <p className="ek-error" id={errorId}>
                    <CircleAlert size={14} aria-hidden />
                    {error}
                </p>
            ) : null}
            {hint ? (
                <p className="ek-hint" id={hintId}>
                    {hint}
                </p>
            ) : null}
        </div>
    );
}

/** Left to the field: the kit sets these so every control is tied the same way. */
type Tied = 'className' | 'aria-describedby' | 'aria-invalid';

interface FieldSlot extends FieldWords {
    /** A class for the field's wrapper, for its place in a layout. */
    fieldClassName?: string;
}

export type EmpInputProps = FieldSlot & Omit<ComponentPropsWithoutRef<'input'>, Tied> & { ref?: Ref<HTMLInputElement> };

export function EmpInput({ label, hint, error, optional, fieldClassName, id, ...rest }: EmpInputProps) {
    return (
        <EmpField label={label} hint={hint} error={error} optional={optional} id={id} className={fieldClassName}>
            {(control) => <input {...rest} {...control} className="ek-input" />}
        </EmpField>
    );
}

export type EmpTextareaProps = FieldSlot & Omit<ComponentPropsWithoutRef<'textarea'>, Tied> & { ref?: Ref<HTMLTextAreaElement> };

export function EmpTextarea({ label, hint, error, optional, fieldClassName, id, ...rest }: EmpTextareaProps) {
    return (
        <EmpField label={label} hint={hint} error={error} optional={optional} id={id} className={fieldClassName}>
            {(control) => <textarea {...rest} {...control} className="ek-input" />}
        </EmpField>
    );
}

export type EmpSelectProps = FieldSlot & Omit<ComponentPropsWithoutRef<'select'>, Tied> & { ref?: Ref<HTMLSelectElement> };

export function EmpSelect({ label, hint, error, optional, fieldClassName, id, children, ...rest }: EmpSelectProps) {
    return (
        <EmpField label={label} hint={hint} error={error} optional={optional} id={id} className={fieldClassName}>
            {(control) => (
                <span className="ek-select">
                    <select {...rest} {...control} className="ek-input">
                        {children}
                    </select>
                    <ChevronDown size={18} aria-hidden className="ek-select-icon" />
                </span>
            )}
        </EmpField>
    );
}

export type EmpCheckboxProps = Omit<ComponentPropsWithoutRef<'input'>, Tied | 'type'> & {
    label: ReactNode;
    /** Read after the label, not as part of the checkbox's name. */
    hint?: ReactNode;
    className?: string;
    ref?: Ref<HTMLInputElement>;
};

/** A checkbox whose whole row is its label, and a 44px target. */
export function EmpCheckbox({ label, hint, id, className, ...rest }: EmpCheckboxProps) {
    const madeUpId = useId();
    const controlId = id ?? madeUpId;
    const hintId = hint ? `${controlId}-hint` : undefined;
    return (
        <div className={cx('ek-check-field', className)}>
            <label className="ek-check">
                <input {...rest} id={controlId} type="checkbox" className="ek-check-input" aria-describedby={hintId} />
                <span className="ek-check-label">{label}</span>
            </label>
            {hint ? (
                <p className="ek-hint" id={hintId}>
                    {hint}
                </p>
            ) : null}
        </div>
    );
}
