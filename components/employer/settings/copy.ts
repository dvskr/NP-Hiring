/**
 * Every sentence the employer's Settings shows (unit X2), in one place so the
 * screen, the server's field refusals and the tests read the same words.
 *
 * From the spec, word for word: the two Verified lines, the candidate alert
 * line, "Saved.", the failure line for a marked field, and the company name
 * hint. The rest is ours, listed in the unit's report.
 */
import { COMPANY_DESCRIPTION_MAX, NAME_MAX } from './limits';

const count = (n: number) => n.toLocaleString('en-US');

const NO_POSTS_TITLE = 'Your logo, website and description are kept with your posts.';
const NO_POSTS_TEXT = 'After your first post, add them here.';

export const SETTINGS_COPY = {
    pageTitle: 'Settings',
    tabsLabel: 'Settings sections',

    // Saving a section
    saveButton: 'Save changes',
    saved: 'Saved.',
    failedField: 'Not saved. Check the marked field and try again.',
    failedSession: 'Not saved. Sign in again, then try again.',
    failedOther: 'Not saved. Try again in a moment.',
    unsaved: 'You have changes that are not saved.',

    // Loading
    retry: 'Try again',
    loadFailedTitle: 'Your settings did not load',
    loadFailedText: 'Nothing was changed. Try again.',
    loadingCompany: 'Loading your company profile',
    loadingAccount: 'Loading your account',

    // Company profile
    companyTitle: 'Company profile',
    companyDetail: 'What candidates see about you on your posts.',
    companyNameLabel: 'Company name',
    companyNameHintLead: 'This name appears on your posts and invoices. To change it later, ',
    companyNameHintLink: 'contact us',
    companyNoPostsTitle: NO_POSTS_TITLE,
    companyNoPostsText: NO_POSTS_TEXT,
    companyNoPosts: `${NO_POSTS_TITLE} ${NO_POSTS_TEXT}`,
    postAJob: 'Post a job',
    websiteLabel: 'Website',
    websiteHint: 'Shown on your posts.',
    descriptionLabel: 'Company description',
    descriptionHint: (length: number) => `Shown on your posts. ${count(length)} of ${count(COMPANY_DESCRIPTION_MAX)} characters.`,

    // Verified (spec)
    verifiedTitle: 'Verified employer.',
    verifiedText: 'The check mark shows on your posts.',
    notVerifiedTitle: 'Not yet verified.',
    notVerifiedLead: 'We confirm each employer ourselves, usually from the email domain you sign in with. You do not need to do anything; ',
    notVerifiedLink: 'contact us',
    notVerifiedTail: ' if you think we missed you.',

    // Field refusals (the browser and the server say the same)
    fieldWebsite: 'Enter the full address, for example https://www.example.com.',
    fieldPhone: 'Enter a phone number like (555) 555-0100.',
    fieldName: `Keep this to ${count(NAME_MAX)} characters.`,
    fieldDescription: `Keep the description to ${count(COMPANY_DESCRIPTION_MAX)} characters.`,
    fieldLogo: 'Upload the logo as a PNG, JPEG or WebP file.',

    // Account
    accountTitle: 'Your details',
    accountDetail: 'Your name and phone number on this account.',
    firstNameLabel: 'First name',
    lastNameLabel: 'Last name',
    emailLabel: 'Email',
    emailHint: 'You sign in with this address.',
    phoneLabel: 'Phone',
    passwordTitle: 'Password',
    passwordDetail: 'We email you a link to choose a new password.',
    resetButton: 'Email me a reset link',
    resetSent: (email: string) => `We sent a reset link to ${email}.`,

    // Billing
    billingFailedTitle: 'Billing did not load',
    loadingBilling: 'Loading billing',
    creditsTitle: 'Prepaid post credits',
    creditsDetail: (available: number, nextExpiry: string | null) =>
        `${count(available)} available${nextExpiry ? `, next expiry ${nextExpiry}` : ''}.`,
    packTitle: (posts: number) => `${count(posts)} posts`,
    packLine: (paid: string, used: number, left: number, expires: string) =>
        `${paid} paid. ${count(used)} used, ${count(left)} left. Expires ${expires}.`,
    packByColleagues: (n: number) => `${count(n)} used by colleagues.`,
    packActive: 'Active',
    packExpired: 'Expired',
    packRefunded: 'Refunded',
    packDisputed: 'Disputed',
    paymentsTitle: 'Payment history',
    paymentsDetail: 'Invoices and receipts for each post.',
    paymentLine: (plan: string, date: string) => (plan ? `${plan}, posted ${date}` : `Posted ${date}`),
    legacyFreePost: 'Legacy free post',
    invoice: 'Invoice',
    receipt: 'Receipt',
    noInvoice: 'No invoice',
    paidWithCredit: 'Paid with a credit',
    inYourPlan: 'In your plan',
    invoicePending: 'Invoice pending',
    noPaymentsTitle: 'No payments yet',
    noPaymentsText: 'Your invoices appear here after your first post.',

    // Candidate alerts
    alertsTitle: 'Candidate alerts',
    alertsDetail: 'We email you when new candidates match, at most once a day.',
    alertsOn: 'Email me candidate alerts',
    alertsFailedTitle: 'Candidate alerts did not load',
    loadingAlerts: 'Loading candidate alerts',
    specialtiesLabel: 'Specialties',
    specialtiesHint: 'Leave all off to match any specialty.',
    statesLabel: 'Licensed states',
    anyState: 'Any state',
    chooseStates: 'Choose states',
    experienceLabel: 'Minimum experience',
    workModeLabel: 'Work mode',
    any: 'Any',

    // Notifications
    newsletterTitle: 'Newsletter',
    newsletterDetail: 'Hiring tips, pay data and NP market news, once a month.',
    newsletterLabel: 'Monthly employer newsletter',
    newsletterHint: (email: string) => `Sent to ${email}. Unsubscribe at any time.`,
    newsletterFailedTitle: 'Your newsletter setting did not load',
    applicationsTitle: 'Application emails',
    applicationsDetail: 'Choose which posts email you when someone applies.',
    applicationsFailedTitle: 'Your post email settings did not load',
    loadingNotifications: 'Loading notification settings',
    noPostsTitle: 'No posts yet',
    noPostsText: 'Each post you publish gets a switch here.',
    on: 'On',
    off: 'Off',
} as const;
