/**
 * Field limits of the employer's Settings, shared by the screen and
 * PATCH /api/employer/settings. The name and phone caps mirror the columns
 * /api/auth/profile writes; the description cap is the one the company
 * profile has always had.
 */
export const COMPANY_DESCRIPTION_MAX = 1000;
export const NAME_MAX = 50;
export const PHONE_MAX = 20;
export const WEBSITE_MAX = 500;
