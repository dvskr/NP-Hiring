/**
 * The sections of the employer's Settings (unit X2), and the one map between
 * the address and the section. The post checklist's company step links to
 * /employer/settings?section=company; a tab choice writes the same address
 * back, so a reload or a shared link opens where the reader was.
 */

/**
 * Tab labels are one word each, so the five tabs take two rows on a 320px
 * phone, not three. The heading inside each section names it in full
 * ("Company profile", "Candidate alerts").
 */
export const SETTINGS_SECTIONS = [
    { id: 'company', label: 'Company' },
    { id: 'account', label: 'Account' },
    { id: 'billing', label: 'Billing' },
    { id: 'alerts', label: 'Alerts' },
    { id: 'notifications', label: 'Notifications' },
] as const;

export type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number]['id'];

export const DEFAULT_SETTINGS_SECTION: SettingsSectionId = 'company';

const SETTINGS_PATH = '/employer/settings';

function isSectionId(value: string): value is SettingsSectionId {
    return SETTINGS_SECTIONS.some((section) => section.id === value);
}

/**
 * The section an address names: `?section=` as Next hands it to a page (a
 * string, a repeated parameter or nothing). Anything else opens the company
 * profile.
 */
export function settingsSectionFrom(param: string | readonly string[] | null | undefined): SettingsSectionId {
    const first = Array.isArray(param) ? param[0] : param;
    const wanted = typeof first === 'string' ? first.trim().toLowerCase() : '';
    return isSectionId(wanted) ? wanted : DEFAULT_SETTINGS_SECTION;
}

/** The address that opens a section. */
export function settingsSectionHref(section: SettingsSectionId): string {
    return `${SETTINGS_PATH}?section=${section}`;
}
