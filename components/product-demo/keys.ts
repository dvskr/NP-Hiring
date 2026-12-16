/**
 * Which key presses inside a demo screen are a visitor taking over the tour
 * (DemoFrame's onKeyDownCapture). A key that changes something in the screen
 * stops the tour for good, as a click does. A key that changes nothing does
 * not: Tab to pass through, a modifier held on its own (Shift for Shift+Tab),
 * Escape, and the keys that only scroll or move the caret (arrows, Page Up
 * and Down, Home, End). Those last ones do change a value in a select, a
 * radio group, a number or range box or a tab list, so there they take over.
 */

/** Keys that never change anything in a screen. */
const QUIET_KEYS: ReadonlySet<string> = new Set(['Tab', 'Escape', 'Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'OS', 'CapsLock', 'NumLock', 'ScrollLock', 'Fn', 'FnLock', 'Hyper', 'Super', 'Symbol', 'SymbolLock']);

/** Keys that scroll the page or move the caret, unless the control they land in reads them as a choice. */
const MOVING_KEYS: ReadonlySet<string> = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End']);

/** Input types whose value the moving keys change. */
const STEPPED_INPUTS: ReadonlySet<string> = new Set(['radio', 'range', 'number', 'date', 'time', 'month', 'week', 'datetime-local']);

/** Roles whose value or selection the moving keys change. */
const STEPPED_ROLES: ReadonlySet<string> = new Set(['slider', 'spinbutton', 'radio', 'radiogroup', 'tab', 'listbox', 'option', 'menuitemradio']);

/** The parts of an element this reads; a DOM element has them all. */
interface KeyTarget {
    readonly tagName?: unknown;
    readonly type?: unknown;
    getAttribute?(name: string): string | null;
}

function isKeyTarget(target: unknown): target is KeyTarget {
    return typeof target === 'object' && target !== null;
}

/** Whether the moving keys change a value where the press landed. */
function movingKeysChoose(target: unknown): boolean {
    if (!isKeyTarget(target)) return false;
    const tag = typeof target.tagName === 'string' ? target.tagName.toUpperCase() : '';
    if (tag === 'SELECT') return true;
    if (tag === 'INPUT' && typeof target.type === 'string' && STEPPED_INPUTS.has(target.type)) return true;
    const role = typeof target.getAttribute === 'function' ? target.getAttribute('role') : null;
    return role !== null && STEPPED_ROLES.has(role);
}

/** True when a key pressed on `target` inside a screen means the visitor is taking over. */
export function keyTakesOver(key: string, target: unknown): boolean {
    if (QUIET_KEYS.has(key)) return false;
    if (MOVING_KEYS.has(key)) return movingKeysChoose(target);
    return true;
}
