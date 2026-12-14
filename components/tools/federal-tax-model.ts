/**
 * Federal tax model for the 1099-vs-W2 take-home calculator (P2 #4).
 *
 * WHY THIS FILE EXISTS
 * The calculator publishes dollar figures on a YMYL surface. Every rate,
 * threshold, and bracket boundary it uses is pinned HERE with its statutory
 * or IRS/SSA source so that (a) nothing is typed inline in a component, and
 * (b) a reviewer can verify the whole model by reading one file. The visible
 * assumptions panel on the tool renders the tax year (`taxModelYearFor`), its
 * sources (`taxModelSources`) and `TAX_MODEL_EXCLUSIONS` from this module — the
 * page cannot claim a tax year the math does not use.
 *
 * ONE TABLE PER TAX YEAR, CHOSEN BY DATE
 * The tables are keyed by tax year and `taxModelYearFor(date)` picks the one
 * in force: 2026 through December 31, 2026, 2027 from January 1, 2027 (US
 * Eastern calendar), with no deploy. A caller decides the year once per
 * render or request and passes that one value to the label and to every
 * function here, so a page can never print one year and compute another.
 * Nothing in this file is a module-level "current year" constant: a warm
 * server instance or a statically built page outlives New Year.
 *
 * UPDATE PROTOCOL (mirrors lib/stats-sources.ts)
 *   1. When the IRS publishes the next year's inflation-adjusted amounts
 *      (an annual Rev. Proc., usually October) and the SSA publishes the next
 *      year's taxable maximum, ADD that year: to TAX_MODEL_YEARS and to each
 *      *_BY_YEAR table below, with its source and check date. Leave the
 *      earlier years as they are; the new one is used from its January 1.
 *      Until a year is added, the latest listed year keeps being used and
 *      named on the tool.
 *   2. tests/regressions/p2-tools-calculators-models.test.ts pins BOTH the
 *      structural invariants (monotonic brackets, statutory rates) and the
 *      literal dollar values below for every listed year (every bracket
 *      boundary for both filing statuses, both standard deductions, and the
 *      Social Security wage base), and the date each year takes over. Add the
 *      new year's literals there in the same commit and check the new values
 *      against the Rev. Proc. yourself; the test pins what the model claims,
 *      it cannot know what the IRS published.
 *
 * SCOPE RULE — anything this model does NOT compute is listed in
 * TAX_MODEL_EXCLUSIONS and rendered on the page. Do not silently add a
 * deduction to the math without adding it to that list (or removing it from
 * the exclusions).
 */

/**
 * Tax years the model holds tables for, oldest first. A year is listed only
 * once its IRS and SSA figures are published and typed below.
 */
export const TAX_MODEL_YEARS = [2026, 2027] as const;

/** A tax year the model can compute. */
export type TaxModelYear = (typeof TAX_MODEL_YEARS)[number];

/**
 * The calendar year is read in US Eastern time. The server runs in UTC and a
 * visitor's browser in its own zone, so one fixed zone makes every reader of
 * the clock pick the same year around midnight on December 31.
 */
const TAX_CALENDAR_YEAR = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  year: 'numeric',
});

/**
 * The tax year the tools compute and name on `date`: the calendar year when
 * its tables are listed, otherwise the latest listed year before it (and the
 * earliest listed year for a date before all of them). So the model uses 2026
 * through December 31, 2026 and 2027 from January 1, 2027, and it never names
 * a year whose tables are not typed below.
 *
 * Pass the date in tests. In a page or a request handler, call this once and
 * hand the result to the label and to the arithmetic alike.
 */
export function taxModelYearFor(date: Date = new Date()): TaxModelYear {
  const calendarYear = Number(TAX_CALENDAR_YEAR.format(date));
  let selected: TaxModelYear = TAX_MODEL_YEARS[0];
  for (const year of TAX_MODEL_YEARS) {
    if (year <= calendarYear) selected = year;
  }
  return selected;
}

/**
 * Date each year's tables were last checked against their sources. Rendered
 * on the tool beside the year it states.
 */
export const TAX_MODEL_REVIEWED_BY_YEAR: Readonly<Record<TaxModelYear, string>> = {
  2026: '2026-07-29',
  2027: '2026-12-14',
};

export type FilingStatus = 'single' | 'marriedJoint';

export const FILING_STATUS_LABELS: Record<FilingStatus, string> = {
  single: 'Single',
  marriedJoint: 'Married filing jointly',
};

export interface TaxBracket {
  /** Upper bound of taxable income for this bracket (inclusive). */
  upTo: number;
  /** Marginal rate applied within the bracket. */
  rate: number;
}

/**
 * Ordinary-income brackets, tax year 2026 (IRS inflation-adjusted amounts).
 * Rates themselves (10/12/22/24/32/35/37) are statutory; only the dollar
 * boundaries move with inflation each year.
 */
const FEDERAL_BRACKETS_2026: Record<FilingStatus, readonly TaxBracket[]> = {
  single: [
    { upTo: 12_400, rate: 0.10 },
    { upTo: 50_400, rate: 0.12 },
    { upTo: 105_700, rate: 0.22 },
    { upTo: 201_775, rate: 0.24 },
    { upTo: 256_225, rate: 0.32 },
    { upTo: 640_600, rate: 0.35 },
    { upTo: Number.POSITIVE_INFINITY, rate: 0.37 },
  ],
  marriedJoint: [
    { upTo: 24_800, rate: 0.10 },
    { upTo: 100_800, rate: 0.12 },
    { upTo: 211_400, rate: 0.22 },
    { upTo: 403_550, rate: 0.24 },
    { upTo: 512_450, rate: 0.32 },
    { upTo: 768_700, rate: 0.35 },
    { upTo: Number.POSITIVE_INFINITY, rate: 0.37 },
  ],
};

/**
 * Ordinary-income brackets, tax year 2027: IRS Rev. Proc. 2026-35, section
 * 3.01, Table 3 (unmarried individuals) and Table 1 (married filing jointly),
 * and IRS news release IR-2026-133 of November 5, 2026. Read at irs.gov on
 * 2026-12-14.
 */
const FEDERAL_BRACKETS_2027: Record<FilingStatus, readonly TaxBracket[]> = {
  single: [
    { upTo: 12_800, rate: 0.10 },
    { upTo: 52_025, rate: 0.12 },
    { upTo: 109_125, rate: 0.22 },
    { upTo: 208_325, rate: 0.24 },
    { upTo: 264_550, rate: 0.32 },
    { upTo: 661_375, rate: 0.35 },
    { upTo: Number.POSITIVE_INFINITY, rate: 0.37 },
  ],
  marriedJoint: [
    { upTo: 25_600, rate: 0.10 },
    { upTo: 104_050, rate: 0.12 },
    { upTo: 218_250, rate: 0.22 },
    { upTo: 416_650, rate: 0.24 },
    { upTo: 529_100, rate: 0.32 },
    { upTo: 793_650, rate: 0.35 },
    { upTo: Number.POSITIVE_INFINITY, rate: 0.37 },
  ],
};

/** Ordinary-income brackets for each tax year the model holds. */
export const FEDERAL_BRACKETS_BY_YEAR: Readonly<Record<TaxModelYear, Record<FilingStatus, readonly TaxBracket[]>>> = {
  2026: FEDERAL_BRACKETS_2026,
  2027: FEDERAL_BRACKETS_2027,
};

/**
 * Standard deduction for each tax year. The model assumes the standard
 * deduction. 2027: Rev. Proc. 2026-35, section 3.15 ($16,600 unmarried,
 * $33,200 married filing jointly), read at irs.gov on 2026-12-14.
 */
export const STANDARD_DEDUCTION_BY_YEAR: Readonly<Record<TaxModelYear, Record<FilingStatus, number>>> = {
  2026: {
    single: 16_100,
    marriedJoint: 32_200,
  },
  2027: {
    single: 16_600,
    marriedJoint: 33_200,
  },
};

/**
 * Social Security taxable maximum (the SSA contribution and benefit base) for
 * each tax year, the one payroll figure that is indexed (SSA announces it
 * each October). 2027: "For earnings in 2027, this base is $192,300."
 * (ssa.gov/oact/cola/cbb.html, read 2026-12-14).
 */
export const SOCIAL_SECURITY_WAGE_BASE_BY_YEAR: Readonly<Record<TaxModelYear, number>> = {
  2026: 184_500,
  2027: 192_300,
};

/**
 * Payroll / self-employment tax parameters.
 *
 * All rates here are statutory and stable year to year. The one indexed
 * figure, the Social Security wage base, is year-specific and lives in
 * SOCIAL_SECURITY_WAGE_BASE_BY_YEAR above.
 * The Additional Medicare Tax thresholds are NOT indexed — they have been
 * $200,000 / $250,000 since the tax took effect.
 */
export const PAYROLL_TAX = {
  /** Net earnings from self-employment = net profit x 92.35%. */
  seNetEarningsFactor: 0.9235,
  /** Social Security portion (OASDI): 12.4% self-employed, 6.2% each side on W-2. */
  socialSecurityRate: 0.124,
  /** Employee-side Social Security withholding on W-2 wages. */
  employeeSocialSecurityRate: 0.062,
  /** Medicare portion: 2.9% self-employed, 1.45% each side on W-2. No cap. */
  medicareRate: 0.029,
  /** Employee-side Medicare withholding on W-2 wages. */
  employeeMedicareRate: 0.0145,
  /** Additional Medicare Tax on wages / SE income above the threshold. */
  additionalMedicareRate: 0.009,
  /** Additional Medicare Tax thresholds (statutory, not inflation-indexed). */
  additionalMedicareThreshold: {
    single: 200_000,
    marriedJoint: 250_000,
  } as Record<FilingStatus, number>,
} as const;

/** The IRS page each year's brackets and standard deduction are cited to. */
const IRS_BRACKETS_SOURCE_URL: Readonly<Record<TaxModelYear, string>> = {
  2026: 'https://www.irs.gov/filing/federal-income-tax-rates-and-brackets',
  2027: 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts',
};

/** Visible citations rendered in the tool's assumptions panel, for the tax year the tool states. */
export function taxModelSources(year: TaxModelYear): ReadonlyArray<{ label: string; url: string }> {
  return [
    {
      label: `IRS: ${year} inflation-adjusted brackets and standard deduction`,
      url: IRS_BRACKETS_SOURCE_URL[year],
    },
    {
      label: `Social Security Administration: ${year} contribution and benefit base`,
      url: 'https://www.ssa.gov/oact/cola/cbb.html',
    },
    {
      label: 'IRS: Self-employment tax (Social Security and Medicare)',
      url: 'https://www.irs.gov/businesses/small-businesses-self-employed/self-employment-tax-social-security-and-medicare-taxes',
    },
  ];
}

/**
 * Everything the model deliberately does NOT compute. Rendered verbatim on
 * the tool so a reader can never mistake the estimate for a filing-grade
 * number. Every exclusion here makes the 1099 column CONSERVATIVE (lower)
 * except the state-tax one, which is neutral between the two columns.
 */
export const TAX_MODEL_EXCLUSIONS: readonly string[] = [
  'State and local income tax. Rates, brackets, and local add-ons vary by jurisdiction and are not modeled. The estimate below is federal only, so both columns are overstated by whatever your state charges.',
  'The Section 199A qualified business income (QBI) deduction. Clinical practice is a specified service trade or business, so eligibility phases out with income and depends on facts this tool does not collect. Excluding it makes the 1099 column conservative.',
  'Retirement contributions as a deduction. Money you put into a SEP-IRA or solo 401(k) is treated here as cash out of pocket, not as a deduction, which is another conservative simplification on the 1099 side.',
  'Itemized deductions, dependents, credits, other income, and any income taxed at capital-gains rates. The model applies the standard deduction to a single stream of earned income.',
  'Quarterly estimated-payment timing, penalties, and entity choice (sole proprietor vs S corp). Electing S-corp treatment changes the self-employment tax picture materially and is out of scope.',
];

/** Progressive tax on a taxable-income figure using the pinned bracket table for `year`. */
export function federalIncomeTax(taxableIncome: number, status: FilingStatus, year: TaxModelYear): number {
  if (taxableIncome <= 0) return 0;
  const brackets = FEDERAL_BRACKETS_BY_YEAR[year][status];
  let tax = 0;
  let lowerBound = 0;
  for (const bracket of brackets) {
    if (taxableIncome <= lowerBound) break;
    const taxedInThisBracket = Math.min(taxableIncome, bracket.upTo) - lowerBound;
    tax += taxedInThisBracket * bracket.rate;
    lowerBound = bracket.upTo;
  }
  return tax;
}

/** The marginal rate a given taxable income lands in (the "bracket" readout). */
export function marginalRate(taxableIncome: number, status: FilingStatus, year: TaxModelYear): number {
  const brackets = FEDERAL_BRACKETS_BY_YEAR[year][status];
  const income = Math.max(0, taxableIncome);
  for (const bracket of brackets) {
    if (income <= bracket.upTo) return bracket.rate;
  }
  return brackets[brackets.length - 1].rate;
}

export interface SelfEmploymentTax {
  /** Net earnings subject to SE tax (net profit x 92.35%). */
  netEarnings: number;
  /** Social Security portion, capped at the wage base. */
  socialSecurity: number;
  /** Medicare portion (uncapped). */
  medicare: number;
  /** Additional Medicare Tax above the statutory threshold. */
  additionalMedicare: number;
  /** All three combined — what lands on the return. */
  total: number;
  /**
   * Above-the-line deduction for one-half of SE tax. Computed on the
   * Social Security + Medicare portions only: the Additional Medicare Tax
   * is not deductible.
   */
  halfDeduction: number;
}

export function selfEmploymentTax(netProfit: number, status: FilingStatus, year: TaxModelYear): SelfEmploymentTax {
  if (netProfit <= 0) {
    return { netEarnings: 0, socialSecurity: 0, medicare: 0, additionalMedicare: 0, total: 0, halfDeduction: 0 };
  }
  const netEarnings = netProfit * PAYROLL_TAX.seNetEarningsFactor;
  const socialSecurity =
    Math.min(netEarnings, SOCIAL_SECURITY_WAGE_BASE_BY_YEAR[year]) * PAYROLL_TAX.socialSecurityRate;
  const medicare = netEarnings * PAYROLL_TAX.medicareRate;
  const threshold = PAYROLL_TAX.additionalMedicareThreshold[status];
  const additionalMedicare = Math.max(0, netEarnings - threshold) * PAYROLL_TAX.additionalMedicareRate;
  return {
    netEarnings,
    socialSecurity,
    medicare,
    additionalMedicare,
    total: socialSecurity + medicare + additionalMedicare,
    halfDeduction: (socialSecurity + medicare) / 2,
  };
}

export interface EmployeePayrollTax {
  socialSecurity: number;
  medicare: number;
  additionalMedicare: number;
  total: number;
}

/** Employee-side FICA withheld from W-2 wages (the employer pays a matching half). */
export function employeePayrollTax(wages: number, status: FilingStatus, year: TaxModelYear): EmployeePayrollTax {
  if (wages <= 0) return { socialSecurity: 0, medicare: 0, additionalMedicare: 0, total: 0 };
  const socialSecurity =
    Math.min(wages, SOCIAL_SECURITY_WAGE_BASE_BY_YEAR[year]) * PAYROLL_TAX.employeeSocialSecurityRate;
  const medicare = wages * PAYROLL_TAX.employeeMedicareRate;
  const threshold = PAYROLL_TAX.additionalMedicareThreshold[status];
  const additionalMedicare = Math.max(0, wages - threshold) * PAYROLL_TAX.additionalMedicareRate;
  return {
    socialSecurity,
    medicare,
    additionalMedicare,
    total: socialSecurity + medicare + additionalMedicare,
  };
}
