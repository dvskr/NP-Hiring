/**
 * P2 #4 / #5 / #17 — model-level guards for the /tools calculators.
 *
 * These tools publish dollar figures on a YMYL surface, so the arithmetic is
 * pinned here rather than only eyeballed in the UI:
 *
 *   - federal-tax-model: the literal dollar figures of every tax year the
 *     model holds, 2026 and 2027 (every bracket boundary for both filing
 *     statuses, both standard deductions, the SSA wage base), plus table shape,
 *     statutory payroll rates, and the wage-base cap. The dollar pins are the
 *     point: a partial edit — adding a year without typing its tables, or
 *     retyping one status and not the other — fails here with the numbers in
 *     the diff, instead of quietly publishing another year's tax on a YMYL page.
 *   - the tax year follows the calendar: 2026 through December 31, 2026,
 *     2027 from January 1, 2027 (US Eastern). Every date is passed in or
 *     pinned, and THE CLOCK IS PINNED IN 2027 FOR THIS WHOLE FILE (see
 *     beforeAll below): a figure pinned for one tax year has to name that
 *     year, so a test that forgot to would fail today, not on January 1.
 *   - take-home-model: both columns report cash on ONE basis, a hand-worked
 *     example reproduces the implementation to the dollar, the break-even
 *     solver actually breaks even, and net position rises monotonically with
 *     the contract rate.
 *   - col-model: the adjustment formula stays identical to the one the pSEO
 *     aggregation cron uses for pseoStats.colAdjustedSalary.
 *   - benchmark-model: the public benchmark never publishes a state that can
 *     be resolved back to a single employer.
 */
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';

import {
  FEDERAL_BRACKETS_BY_YEAR,
  PAYROLL_TAX,
  SOCIAL_SECURITY_WAGE_BASE_BY_YEAR,
  STANDARD_DEDUCTION_BY_YEAR,
  TAX_MODEL_EXCLUSIONS,
  TAX_MODEL_REVIEWED_BY_YEAR,
  TAX_MODEL_YEARS,
  employeePayrollTax,
  federalIncomeTax,
  marginalRate,
  selfEmploymentTax,
  taxModelSources,
  taxModelYearFor,
  type FilingStatus,
  type TaxModelYear,
} from '@/components/tools/federal-tax-model';
import { billableHours, computeTakeHome, type TakeHomeInputs } from '@/components/tools/take-home-model';
import { colAdjusted, compareCities, equivalentSalary } from '@/components/tools/col-model';
import {
  BENCHMARK_FULL_MIN_EMPLOYERS,
  BENCHMARK_MIN_EMPLOYERS,
  classifyOffer,
  summarizeBenchmarks,
  type BenchmarkInputRow,
} from '@/components/tools/benchmark-model';
import { buildCityOptions, cityJobsHref, type SalaryAggregate } from '@/components/tools/city-picker-data';
import { cityLinkResolves } from '@/app/jobs/locations/[state]/directory';
import { CITIES } from '@/lib/pseo/city-data/cities';

const STATUSES: FilingStatus[] = ['single', 'marriedJoint'];

/**
 * The two tax years the model holds. Every figure pinned below names one of
 * them: nothing in this file may take its tax year from the clock.
 */
const Y2026: TaxModelYear = 2026;
const Y2027: TaxModelYear = 2027;

/**
 * The clock sits in July 2027 for the whole file, on the far side of the
 * January 1, 2027 switch. The figures pinned for tax year 2026 pass anyway,
 * because each names its year; one that fell back on "the year in force
 * today" would compute with the 2027 tables and fail here, today.
 */
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-07-01T12:00:00Z'));
});
afterAll(() => {
  vi.useRealTimers();
});

describe('federal tax model — published figures', () => {
  /**
   * Tax year 2026 inflation-adjusted amounts, IRS Rev. Proc. 2025-32, and the
   * 2026 Social Security taxable maximum from the SSA's October 2025 COLA fact
   * sheet. Verified against those sources on 2026-07-29.
   *
   * These are the numbers the tool publishes as dollars on a YMYL page, so
   * they are pinned literally rather than structurally. A new tax year does
   * NOT replace this block: it gets its own block below (see tax year 2027),
   * retyped from the new Rev. Proc. — do not "fix" the test to match the
   * model.
   */
  const YEAR = Y2026;
  const SINGLE_BOUNDARIES = [12_400, 50_400, 105_700, 201_775, 256_225, 640_600];
  const JOINT_BOUNDARIES = [24_800, 100_800, 211_400, 403_550, 512_450, 768_700];
  const STANDARD_DEDUCTION_SINGLE = 16_100;
  const STANDARD_DEDUCTION_JOINT = 32_200;
  const SS_WAGE_BASE = 184_500;

  it('still holds the year the tables were typed for', () => {
    expect(TAX_MODEL_YEARS).toContain(YEAR);
  });

  it('pins every single-filer bracket boundary', () => {
    const finite = FEDERAL_BRACKETS_BY_YEAR[YEAR].single.map((b) => b.upTo).filter(Number.isFinite);
    expect(finite).toEqual(SINGLE_BOUNDARIES);
  });

  it('pins every married-filing-jointly bracket boundary', () => {
    const finite = FEDERAL_BRACKETS_BY_YEAR[YEAR].marriedJoint.map((b) => b.upTo).filter(Number.isFinite);
    expect(finite).toEqual(JOINT_BOUNDARIES);
  });

  it('pins both standard deductions', () => {
    expect(STANDARD_DEDUCTION_BY_YEAR[YEAR].single).toBe(STANDARD_DEDUCTION_SINGLE);
    expect(STANDARD_DEDUCTION_BY_YEAR[YEAR].marriedJoint).toBe(STANDARD_DEDUCTION_JOINT);
  });

  it('pins the Social Security taxable maximum', () => {
    expect(SOCIAL_SECURITY_WAGE_BASE_BY_YEAR[YEAR]).toBe(SS_WAGE_BASE);
  });

  it('produces the hand-checked tax on a round taxable income', () => {
    // Single, $100,000 taxable: 12,400 @ 10% + 38,000 @ 12% + 49,600 @ 22%
    //   = 1,240 + 4,560 + 10,912 = 16,712.
    expect(federalIncomeTax(100_000, 'single', YEAR)).toBeCloseTo(16_712, 6);
    // Joint, $100,000 taxable: 24,800 @ 10% + 75,200 @ 12% = 2,480 + 9,024 = 11,504.
    expect(federalIncomeTax(100_000, 'marriedJoint', YEAR)).toBeCloseTo(11_504, 6);
  });

  it('keeps the review date and sources the 2026 page printed', () => {
    expect(TAX_MODEL_REVIEWED_BY_YEAR[YEAR]).toBe('2026-07-29');
    expect(taxModelSources(YEAR).map((s) => s.label)).toEqual([
      'IRS: 2026 inflation-adjusted brackets and standard deduction',
      'Social Security Administration: 2026 contribution and benefit base',
      'IRS: Self-employment tax (Social Security and Medicare)',
    ]);
    expect(taxModelSources(YEAR)[0].url).toBe('https://www.irs.gov/filing/federal-income-tax-rates-and-brackets');
  });
});

describe('federal tax model — published figures, tax year 2027', () => {
  /**
   * Tax year 2027 inflation-adjusted amounts: IRS Rev. Proc. 2026-35, section
   * 3.01, Table 3 (unmarried individuals) and Table 1 (married filing
   * jointly), and section 3.15 (standard deduction); IRS news release
   * IR-2026-133 of November 5, 2026. The 2027 Social Security taxable maximum:
   * SSA, "For earnings in 2027, this base is $192,300."
   * (ssa.gov/oact/cola/cbb.html). Read at irs.gov and ssa.gov on 2026-12-14.
   *
   * Pinned literally, like 2026 above, and never by copying from the model.
   */
  const YEAR = Y2027;
  const SINGLE_BOUNDARIES = [12_800, 52_025, 109_125, 208_325, 264_550, 661_375];
  const JOINT_BOUNDARIES = [25_600, 104_050, 218_250, 416_650, 529_100, 793_650];
  const STANDARD_DEDUCTION_SINGLE = 16_600;
  const STANDARD_DEDUCTION_JOINT = 33_200;
  const SS_WAGE_BASE = 192_300;
  /**
   * The tax the Rev. Proc. itself prints at each bracket boundary ("$1,280.00
   * plus 12% of the excess over $12,800" and so on). A boundary typed wrong
   * in the model moves every figure after it, so these catch a single slip.
   */
  const SINGLE_TAX_AT_BOUNDARY = [1_280, 5_987, 18_549, 42_357, 60_349, 199_237.75];
  const JOINT_TAX_AT_BOUNDARY = [2_560, 11_974, 37_098, 84_714, 120_698, 213_290.5];

  it('holds the 2027 tables', () => {
    expect(TAX_MODEL_YEARS).toContain(YEAR);
  });

  it('pins every single-filer bracket boundary', () => {
    const finite = FEDERAL_BRACKETS_BY_YEAR[YEAR].single.map((b) => b.upTo).filter(Number.isFinite);
    expect(finite).toEqual(SINGLE_BOUNDARIES);
  });

  it('pins every married-filing-jointly bracket boundary', () => {
    const finite = FEDERAL_BRACKETS_BY_YEAR[YEAR].marriedJoint.map((b) => b.upTo).filter(Number.isFinite);
    expect(finite).toEqual(JOINT_BOUNDARIES);
  });

  it('pins both standard deductions', () => {
    expect(STANDARD_DEDUCTION_BY_YEAR[YEAR].single).toBe(STANDARD_DEDUCTION_SINGLE);
    expect(STANDARD_DEDUCTION_BY_YEAR[YEAR].marriedJoint).toBe(STANDARD_DEDUCTION_JOINT);
  });

  it('pins the Social Security taxable maximum', () => {
    expect(SOCIAL_SECURITY_WAGE_BASE_BY_YEAR[YEAR]).toBe(SS_WAGE_BASE);
  });

  it('reproduces the tax the Rev. Proc. prints at every bracket boundary', () => {
    SINGLE_BOUNDARIES.forEach((boundary, i) => {
      expect(federalIncomeTax(boundary, 'single', YEAR), `single at ${boundary}`).toBeCloseTo(SINGLE_TAX_AT_BOUNDARY[i], 2);
    });
    JOINT_BOUNDARIES.forEach((boundary, i) => {
      expect(federalIncomeTax(boundary, 'marriedJoint', YEAR), `joint at ${boundary}`).toBeCloseTo(JOINT_TAX_AT_BOUNDARY[i], 2);
    });
  });

  it('produces the hand-checked tax on a round taxable income', () => {
    // Single, $100,000 taxable: 12,800 @ 10% + 39,225 @ 12% + 47,975 @ 22%
    //   = 1,280 + 4,707 + 10,554.50 = 16,541.50.
    expect(federalIncomeTax(100_000, 'single', YEAR)).toBeCloseTo(16_541.5, 6);
    // Joint, $100,000 taxable: 25,600 @ 10% + 74,400 @ 12% = 2,560 + 8,928 = 11,488.
    expect(federalIncomeTax(100_000, 'marriedJoint', YEAR)).toBeCloseTo(11_488, 6);
  });

  it('moves every dollar figure up from 2026, and no rate', () => {
    for (const status of STATUSES) {
      const before = FEDERAL_BRACKETS_BY_YEAR[Y2026][status];
      const after = FEDERAL_BRACKETS_BY_YEAR[YEAR][status];
      expect(after.map((b) => b.rate)).toEqual(before.map((b) => b.rate));
      after.slice(0, -1).forEach((bracket, i) => expect(bracket.upTo).toBeGreaterThan(before[i].upTo));
      expect(STANDARD_DEDUCTION_BY_YEAR[YEAR][status]).toBeGreaterThan(STANDARD_DEDUCTION_BY_YEAR[Y2026][status]);
    }
    expect(SOCIAL_SECURITY_WAGE_BASE_BY_YEAR[YEAR]).toBeGreaterThan(SOCIAL_SECURITY_WAGE_BASE_BY_YEAR[Y2026]);
  });

  it('names its own review date and the IRS release for 2027 as its source', () => {
    expect(TAX_MODEL_REVIEWED_BY_YEAR[YEAR]).toBe('2026-12-14');
    expect(taxModelSources(YEAR).map((s) => s.label)).toEqual([
      'IRS: 2027 inflation-adjusted brackets and standard deduction',
      'Social Security Administration: 2027 contribution and benefit base',
      'IRS: Self-employment tax (Social Security and Medicare)',
    ]);
    expect(taxModelSources(YEAR)[0].url).toBe(
      'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts',
    );
    expect(taxModelSources(YEAR)[1].url).toBe('https://www.ssa.gov/oact/cola/cbb.html');
  });
});

describe('federal tax model — the tax year follows the calendar', () => {
  it('is 2026 through December 31, 2026 and 2027 from January 1, 2027, on the US Eastern calendar', () => {
    expect(taxModelYearFor(new Date('2026-12-14T12:00:00Z'))).toBe(2026);
    expect(taxModelYearFor(new Date('2026-12-31T17:00:00Z'))).toBe(2026);
    // 11:59:59 pm Eastern on December 31, 2026 is 04:59:59 UTC on January 1.
    expect(taxModelYearFor(new Date('2027-01-01T04:59:59Z'))).toBe(2026);
    // Midnight Eastern, January 1, 2027.
    expect(taxModelYearFor(new Date('2027-01-01T05:00:00Z'))).toBe(2027);
    expect(taxModelYearFor(new Date('2027-01-15T12:00:00Z'))).toBe(2027);
    expect(taxModelYearFor(new Date('2027-12-31T12:00:00Z'))).toBe(2027);
  });

  it('never names a year whose tables are not typed', () => {
    const latest = TAX_MODEL_YEARS[TAX_MODEL_YEARS.length - 1];
    // Before the first listed year: the earliest tables.
    expect(taxModelYearFor(new Date('2025-06-01T12:00:00Z'))).toBe(TAX_MODEL_YEARS[0]);
    // After the last listed year: the latest tables, named as what they are.
    expect(taxModelYearFor(new Date('2040-06-01T12:00:00Z'))).toBe(latest);
    for (const year of TAX_MODEL_YEARS) {
      expect(FEDERAL_BRACKETS_BY_YEAR[year]).toBeDefined();
      expect(STANDARD_DEDUCTION_BY_YEAR[year]).toBeDefined();
      expect(SOCIAL_SECURITY_WAGE_BASE_BY_YEAR[year]).toBeGreaterThan(0);
      expect(TAX_MODEL_REVIEWED_BY_YEAR[year]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('lists its years oldest first, starting at 2026', () => {
    expect(TAX_MODEL_YEARS[0]).toBe(2026);
    expect([...TAX_MODEL_YEARS]).toEqual([...TAX_MODEL_YEARS].sort((a, b) => a - b));
  });

  it('reads the clock only when it is given no date', () => {
    // The file's clock is July 2027.
    expect(taxModelYearFor()).toBe(2027);
    vi.setSystemTime(new Date('2026-12-31T23:00:00Z'));
    expect(taxModelYearFor()).toBe(2026);
    vi.setSystemTime(new Date('2027-01-01T05:00:00Z'));
    expect(taxModelYearFor()).toBe(2027);
    // A date handed in wins over the clock.
    expect(taxModelYearFor(new Date('2026-12-14T12:00:00Z'))).toBe(2026);
    vi.setSystemTime(new Date('2027-07-01T12:00:00Z'));
  });
});

describe.each([...TAX_MODEL_YEARS])('federal tax model — structure, tax year %i', (year) => {
  it('models a tax year that is not stale', () => {
    // The model was written for 2026; it may only ever move forward.
    expect(year).toBeGreaterThanOrEqual(2026);
  });

  it.each(STATUSES)('%s brackets ascend in both threshold and rate', (status) => {
    const brackets = FEDERAL_BRACKETS_BY_YEAR[year][status];
    expect(brackets.length).toBeGreaterThan(0);
    for (let i = 1; i < brackets.length; i += 1) {
      expect(brackets[i].upTo).toBeGreaterThan(brackets[i - 1].upTo);
      expect(brackets[i].rate).toBeGreaterThan(brackets[i - 1].rate);
    }
    expect(brackets[brackets.length - 1].upTo).toBe(Number.POSITIVE_INFINITY);
  });

  it('uses the statutory ordinary-income rate ladder', () => {
    for (const status of STATUSES) {
      expect(FEDERAL_BRACKETS_BY_YEAR[year][status].map((b) => b.rate)).toEqual([
        0.10, 0.12, 0.22, 0.24, 0.32, 0.35, 0.37,
      ]);
    }
  });

  it('gives married-filing-jointly the larger standard deduction', () => {
    expect(STANDARD_DEDUCTION_BY_YEAR[year].marriedJoint).toBeGreaterThan(STANDARD_DEDUCTION_BY_YEAR[year].single);
    expect(STANDARD_DEDUCTION_BY_YEAR[year].single).toBeGreaterThan(0);
  });

  it('keeps the statutory payroll rates and thresholds', () => {
    expect(PAYROLL_TAX.seNetEarningsFactor).toBe(0.9235);
    expect(PAYROLL_TAX.socialSecurityRate).toBe(0.124);
    expect(PAYROLL_TAX.medicareRate).toBe(0.029);
    // Self-employed rate is exactly twice the employee-side withholding.
    expect(PAYROLL_TAX.employeeSocialSecurityRate * 2).toBeCloseTo(PAYROLL_TAX.socialSecurityRate, 10);
    expect(PAYROLL_TAX.employeeMedicareRate * 2).toBeCloseTo(PAYROLL_TAX.medicareRate, 10);
    // Additional Medicare Tax thresholds are statutory, not inflation-indexed.
    expect(PAYROLL_TAX.additionalMedicareThreshold.single).toBe(200_000);
    expect(PAYROLL_TAX.additionalMedicareThreshold.marriedJoint).toBe(250_000);
    expect(SOCIAL_SECURITY_WAGE_BASE_BY_YEAR[year]).toBeGreaterThan(150_000);
  });

  it('publishes sources and an exclusions list for the visible assumptions panel', () => {
    const sources = taxModelSources(year);
    expect(sources.length).toBeGreaterThanOrEqual(3);
    for (const source of sources) expect(source.url).toMatch(/^https:\/\//);
    // State income tax and the QBI deduction must both be declared exclusions.
    const joined = TAX_MODEL_EXCLUSIONS.join(' ').toLowerCase();
    expect(joined).toContain('state and local income tax');
    expect(joined).toContain('qualified business income');
  });
});

describe.each([...TAX_MODEL_YEARS])('federal tax model — computation, tax year %i', (year) => {
  it('returns no tax on zero or negative taxable income', () => {
    expect(federalIncomeTax(0, 'single', year)).toBe(0);
    expect(federalIncomeTax(-5_000, 'single', year)).toBe(0);
  });

  it('taxes only the amount inside each bracket', () => {
    const first = FEDERAL_BRACKETS_BY_YEAR[year].single[0];
    expect(federalIncomeTax(first.upTo, 'single', year)).toBeCloseTo(first.upTo * first.rate, 6);

    const second = FEDERAL_BRACKETS_BY_YEAR[year].single[1];
    const expected = first.upTo * first.rate + (second.upTo - first.upTo) * second.rate;
    expect(federalIncomeTax(second.upTo, 'single', year)).toBeCloseTo(expected, 6);
  });

  it('is monotonically increasing in taxable income', () => {
    let previous = 0;
    for (const income of [10_000, 60_000, 120_000, 220_000, 400_000, 900_000]) {
      const tax = federalIncomeTax(income, 'single', year);
      expect(tax).toBeGreaterThan(previous);
      previous = tax;
    }
  });

  it('reports the marginal bracket the income lands in', () => {
    const brackets = FEDERAL_BRACKETS_BY_YEAR[year].single;
    expect(marginalRate(0, 'single', year)).toBe(brackets[0].rate);
    expect(marginalRate(brackets[0].upTo, 'single', year)).toBe(brackets[0].rate);
    expect(marginalRate(brackets[0].upTo + 1, 'single', year)).toBe(brackets[1].rate);
    expect(marginalRate(10_000_000, 'single', year)).toBe(brackets[brackets.length - 1].rate);
  });

  it('caps the Social Security portion of self-employment tax at the wage base', () => {
    const base = SOCIAL_SECURITY_WAGE_BASE_BY_YEAR[year];
    // Net profit high enough that 92.35% of it clears the wage base.
    const se = selfEmploymentTax(base * 2, 'single', year);
    expect(se.socialSecurity).toBeCloseTo(base * PAYROLL_TAX.socialSecurityRate, 4);
    expect(se.medicare).toBeCloseTo(base * 2 * PAYROLL_TAX.seNetEarningsFactor * PAYROLL_TAX.medicareRate, 4);
  });

  it('excludes the Additional Medicare Tax from the deductible half of SE tax', () => {
    const se = selfEmploymentTax(400_000, 'single', year);
    expect(se.additionalMedicare).toBeGreaterThan(0);
    expect(se.halfDeduction).toBeCloseTo((se.socialSecurity + se.medicare) / 2, 6);
    expect(se.total).toBeCloseTo(se.socialSecurity + se.medicare + se.additionalMedicare, 6);
  });

  it('charges no self-employment tax on a loss', () => {
    expect(selfEmploymentTax(0, 'single', year).total).toBe(0);
    expect(selfEmploymentTax(-10_000, 'marriedJoint', year).total).toBe(0);
  });

  it('caps employee-side Social Security withholding at the wage base', () => {
    const base = SOCIAL_SECURITY_WAGE_BASE_BY_YEAR[year];
    const fica = employeePayrollTax(base * 3, 'single', year);
    expect(fica.socialSecurity).toBeCloseTo(base * PAYROLL_TAX.employeeSocialSecurityRate, 4);
    expect(fica.medicare).toBeCloseTo(base * 3 * PAYROLL_TAX.employeeMedicareRate, 4);
    expect(fica.additionalMedicare).toBeGreaterThan(0);
  });
});

describe('take-home model', () => {
  const BASE: TakeHomeInputs = {
    filingStatus: 'single',
    hoursPerWeek: 40,
    paidDaysOff: 25,
    w2Salary: 140_000,
    w2EmployerMatchPct: 3,
    w2EmployeePremium: 2_400,
    contractHourlyRate: 82,
    contractBusinessExpenses: 6_000,
    contractHealthPremium: 9_000,
    contractRetirement: 6_000,
  };

  it('removes unpaid days off from billable hours', () => {
    expect(billableHours(40, 0)).toBe(2_080);
    // 25 days at an 8-hour day = 200 hours.
    expect(billableHours(40, 25)).toBe(1_880);
    expect(billableHours(40, 10_000)).toBe(0);
  });

  it('produces a W-2 net position below gross salary but above zero', () => {
    const { w2 } = computeTakeHome(BASE, Y2026);
    expect(w2.netPosition).toBeGreaterThan(0);
    expect(w2.netPosition).toBeLessThan(w2.gross);
    expect(w2.employerMatch).toBeCloseTo(BASE.w2Salary * 0.03, 6);
  });

  it('reports cash on the SAME basis in both columns', () => {
    // The defect this pins: the two columns once shared a "Spendable cash"
    // label while computing it differently — the 1099 figure was net of the
    // user's own retirement contribution and the W-2 figure was not, so the
    // two rows sitting side by side were not comparable. Both are now
    // "everything taken out except retirement you set aside yourself".
    const { w2, contract } = computeTakeHome(BASE, Y2026);
    expect(w2.cashAfterTax).toBeCloseTo(
      w2.gross - w2.employeePremium - w2.payrollTax - w2.federalTax,
      6,
    );
    expect(contract.cashAfterTax).toBeCloseTo(
      contract.gross - contract.businessExpenses - contract.selfEmploymentTax
        - contract.federalTax - contract.healthPremium,
      6,
    );
  });

  it('adds only EMPLOYER retirement dollars on top of that cash', () => {
    const { w2, contract } = computeTakeHome(BASE, Y2026);
    // A match is money the employer adds, so it lifts the W-2 net position.
    expect(w2.netPosition).toBeCloseTo(w2.cashAfterTax + w2.employerMatch, 6);
    // A contractor's own contribution is cash already counted being moved,
    // not extra money, so it must not lift the 1099 net position.
    expect(contract.netPosition).toBeCloseTo(contract.cashAfterTax, 6);
  });

  it('leaves the comparison unchanged when the contractor saves more', () => {
    // Falls out of the rule above, and is the user-visible reason it matters:
    // deciding to fund a bigger SEP-IRA does not make 1099 look worse.
    const saver = computeTakeHome({ ...BASE, contractRetirement: 25_000 }, Y2026);
    const spender = computeTakeHome({ ...BASE, contractRetirement: 0 }, Y2026);
    expect(saver.netPositionDelta).toBeCloseTo(spender.netPositionDelta, 6);
    expect(saver.breakEvenHourlyRate).toBeCloseTo(spender.breakEvenHourlyRate as number, 6);
  });

  it('reproduces a hand-worked W-2 column to the dollar (tax year 2026)', () => {
    // $140,000 salary, $2,400 Section 125 premium, single.
    //   FICA wages          140,000 - 2,400            = 137,600
    //   Social Security     137,600 x 6.2%             =   8,531.20
    //   Medicare            137,600 x 1.45%            =   1,995.20
    //   (below the $200,000 Additional Medicare threshold)
    //   Taxable income      137,600 - 16,100           = 121,500
    //   Federal tax    12,400 x 10%                    =   1,240
    //                  38,000 x 12%  (12,400->50,400)  =   4,560
    //                  55,300 x 22%  (50,400->105,700) =  12,166
    //                  15,800 x 24% (105,700->121,500) =   3,792
    //                                                    ---------
    //                                                     21,758
    //   Cash after tax  140,000 - 2,400 - 10,526.40 - 21,758 = 105,315.60
    //   Employer match      140,000 x 3%               =   4,200
    //   Net position    105,315.60 + 4,200             = 109,515.60
    const { w2 } = computeTakeHome(BASE, Y2026);
    expect(w2.payrollTax).toBeCloseTo(10_526.40, 2);
    expect(w2.taxableIncome).toBeCloseTo(121_500, 6);
    expect(w2.federalTax).toBeCloseTo(21_758, 2);
    expect(w2.marginalRate).toBe(0.24);
    expect(w2.cashAfterTax).toBeCloseTo(105_315.60, 2);
    expect(w2.employerMatch).toBeCloseTo(4_200, 6);
    expect(w2.netPosition).toBeCloseTo(109_515.60, 2);
  });

  it('reproduces the same W-2 offer by hand with the 2027 tables', () => {
    // $140,000 salary, $2,400 Section 125 premium, single, tax year 2027.
    //   FICA wages          140,000 - 2,400            = 137,600
    //   Social Security     137,600 x 6.2%             =   8,531.20
    //   Medicare            137,600 x 1.45%            =   1,995.20
    //   (wages below the $192,300 wage base and the $200,000 threshold)
    //   Taxable income      137,600 - 16,600           = 121,000
    //   Federal tax    12,800 x 10%                    =   1,280
    //                  39,225 x 12%  (12,800->52,025)  =   4,707
    //                  57,100 x 22%  (52,025->109,125) =  12,562
    //                  11,875 x 24% (109,125->121,000) =   2,850
    //                                                    ---------
    //                                                     21,399
    //   Cash after tax  140,000 - 2,400 - 10,526.40 - 21,399 = 105,674.60
    //   Employer match      140,000 x 3%               =   4,200
    //   Net position    105,674.60 + 4,200             = 109,874.60
    const { w2 } = computeTakeHome(BASE, Y2027);
    expect(w2.payrollTax).toBeCloseTo(10_526.40, 2);
    expect(w2.taxableIncome).toBeCloseTo(121_000, 6);
    expect(w2.federalTax).toBeCloseTo(21_399, 2);
    expect(w2.marginalRate).toBe(0.24);
    expect(w2.cashAfterTax).toBeCloseTo(105_674.60, 2);
    expect(w2.employerMatch).toBeCloseTo(4_200, 6);
    expect(w2.netPosition).toBeCloseTo(109_874.60, 2);
  });

  it('reproduces a hand-worked 1099 column with each year\'s wage base and brackets', () => {
    // $150 an hour x 1,880 hours = 282,000 gross, 6,000 expenses: net profit
    // 276,000, so net earnings 276,000 x 92.35% = 254,886 clear both wage
    // bases and the $200,000 Additional Medicare threshold.
    //   Medicare             254,886 x 2.9%            =   7,391.694
    //   Additional Medicare  54,886 x 0.9%             =     493.974
    const input: TakeHomeInputs = { ...BASE, contractHourlyRate: 150 };

    // 2026: Social Security 184,500 x 12.4%            =  22,878
    //   SE tax 22,878 + 7,391.694 + 493.974            =  30,763.668
    //   Half deduction (22,878 + 7,391.694) / 2        =  15,134.847
    //   Taxable 276,000 - 15,134.847 - 9,000 - 16,100  = 235,765.153
    //   Tax 41,024 + 32% x (235,765.153 - 201,775)     =  51,900.84896
    //     (1,240 + 4,560 + 12,166 + 23,058 = 41,024 through $201,775)
    const y2026 = computeTakeHome(input, Y2026).contract;
    expect(y2026.netProfit).toBeCloseTo(276_000, 6);
    expect(y2026.selfEmploymentTax).toBeCloseTo(30_763.668, 3);
    expect(y2026.halfSeDeduction).toBeCloseTo(15_134.847, 3);
    expect(y2026.taxableIncome).toBeCloseTo(235_765.153, 3);
    expect(y2026.federalTax).toBeCloseTo(51_900.849, 2);
    expect(y2026.marginalRate).toBe(0.32);

    // 2027: Social Security 192,300 x 12.4%            =  23,845.20
    //   SE tax 23,845.20 + 7,391.694 + 493.974         =  31,730.868
    //   Half deduction (23,845.20 + 7,391.694) / 2     =  15,618.447
    //   Taxable 276,000 - 15,618.447 - 9,000 - 16,600  = 234,781.553
    //   Tax 42,357 + 32% x (234,781.553 - 208,325)     =  50,823.09696
    //     (the Rev. Proc. prints $42,357.00 at $208,325)
    const y2027 = computeTakeHome(input, Y2027).contract;
    expect(y2027.netProfit).toBeCloseTo(276_000, 6);
    expect(y2027.selfEmploymentTax).toBeCloseTo(31_730.868, 3);
    expect(y2027.halfSeDeduction).toBeCloseTo(15_618.447, 3);
    expect(y2027.taxableIncome).toBeCloseTo(234_781.553, 3);
    expect(y2027.federalTax).toBeCloseTo(50_823.097, 2);
    expect(y2027.marginalRate).toBe(0.32);
  });

  it('uses the year in force when it is given none, and the year it is given whatever the clock says', () => {
    // The file's clock is July 2027: no year means the 2027 tables.
    expect(computeTakeHome(BASE)).toEqual(computeTakeHome(BASE, Y2027));
    expect(computeTakeHome(BASE).w2.federalTax).toBeCloseTo(21_399, 2);
    // On December 14, 2026 no year means the 2026 tables.
    vi.setSystemTime(new Date('2026-12-14T12:00:00Z'));
    expect(computeTakeHome(BASE)).toEqual(computeTakeHome(BASE, Y2026));
    expect(computeTakeHome(BASE).w2.federalTax).toBeCloseTo(21_758, 2);
    // A page that printed 2027 keeps computing 2027 on a 2026 clock, and back.
    expect(computeTakeHome(BASE, Y2027).w2.federalTax).toBeCloseTo(21_399, 2);
    vi.setSystemTime(new Date('2027-07-01T12:00:00Z'));
    expect(computeTakeHome(BASE, Y2026).w2.federalTax).toBeCloseTo(21_758, 2);
  });

  it.each([...TAX_MODEL_YEARS])('rises monotonically with the contract hourly rate (tax year %i)', (year) => {
    let previous = -Infinity;
    for (const rate of [40, 60, 80, 100, 150, 250]) {
      const { contract } = computeTakeHome({ ...BASE, contractHourlyRate: rate }, year);
      expect(contract.netPosition).toBeGreaterThan(previous);
      previous = contract.netPosition;
    }
  });

  it.each([...TAX_MODEL_YEARS])('solves a break-even rate that actually breaks even (tax year %i)', (year) => {
    const result = computeTakeHome(BASE, year);
    expect(result.breakEvenHourlyRate).not.toBeNull();
    const atBreakEven = computeTakeHome({ ...BASE, contractHourlyRate: result.breakEvenHourlyRate as number }, year);
    expect(atBreakEven.netPositionDelta).toBeCloseTo(0, 2);
  });

  it('never divides by zero when every input is empty', () => {
    const empty = computeTakeHome({
      filingStatus: 'single',
      hoursPerWeek: 0,
      paidDaysOff: 0,
      w2Salary: 0,
      w2EmployerMatchPct: 0,
      w2EmployeePremium: 0,
      contractHourlyRate: 0,
      contractBusinessExpenses: 0,
      contractHealthPremium: 0,
      contractRetirement: 0,
    }, Y2026);
    expect(Number.isFinite(empty.w2EffectiveHourly)).toBe(true);
    expect(Number.isFinite(empty.contractEffectiveHourly)).toBe(true);
    expect(empty.netPositionDelta).toBe(0);
  });

  it('caps the self-employed health deduction at earned income from the business', () => {
    const thin = computeTakeHome({
      ...BASE,
      contractHourlyRate: 10,
      contractHealthPremium: 200_000,
    }, Y2026);
    expect(thin.contract.healthPremiumDeduction).toBeLessThanOrEqual(thin.contract.netProfit);
    expect(thin.contract.taxableIncome).toBeGreaterThanOrEqual(0);
  });
});

describe('cost-of-living model', () => {
  it('matches the aggregation cron formula: nominal x (100 / colIndex)', () => {
    // app/api/cron/aggregate-pseo/route.ts computes exactly this.
    const nominal = 140;
    const index = 120;
    expect(colAdjusted(nominal, index)).toBeCloseTo(nominal * (100 / index), 10);
  });

  it('leaves a national-average city unchanged', () => {
    expect(colAdjusted(130_000, 100)).toBe(130_000);
  });

  it('is safe against a zero or negative index', () => {
    expect(colAdjusted(130_000, 0)).toBe(0);
    expect(equivalentSalary(130_000, 0, 120)).toBe(0);
  });

  it('computes the salary needed to hold purchasing power', () => {
    // $100k at index 100 needs $150k at index 150.
    expect(equivalentSalary(100_000, 100, 150)).toBeCloseTo(150_000, 6);
  });

  it('detects when the larger nominal salary is the smaller real one', () => {
    const result = compareCities(
      { basis: { nominal: 120_000, basis: 'city', sample: 12 }, colIndex: 95 },
      { basis: { nominal: 135_000, basis: 'state', sample: 300 }, colIndex: 150 },
    );
    expect(result.nominalDelta).toBeGreaterThan(0);
    expect(result.realDelta).toBeLessThan(0);
    expect(result.reversesOnAdjustment).toBe(true);
    expect(result.matchingSalaryInB).toBeCloseTo(120_000 * (150 / 95), 6);
  });

  it('does not flag a reversal when both measures agree', () => {
    const result = compareCities(
      { basis: { nominal: 120_000, basis: 'city', sample: 12 }, colIndex: 110 },
      { basis: { nominal: 140_000, basis: 'city', sample: 9 }, colIndex: 100 },
    );
    expect(result.reversesOnAdjustment).toBe(false);
    expect(result.realDelta).toBeGreaterThan(0);
  });
});

describe('public salary benchmark', () => {
  const row = (state: string, employer: string, min: number, max: number): BenchmarkInputRow => ({
    state,
    employer,
    normalizedMinSalary: min,
    normalizedMaxSalary: max,
  });

  /** n postings spread across `employers` distinct employers, all at one salary. */
  const rows = (state: string, n: number, employers: number, salary = 130_000): BenchmarkInputRow[] =>
    Array.from({ length: n }, (_, i) => row(state, `Employer ${i % employers}`, salary, salary));

  /** One posting per employer, employer i at base + i * step. */
  const spread = (state: string, employers: number, base = 100_000, step = 5_000): BenchmarkInputRow[] =>
    Array.from({ length: employers }, (_, i) => row(state, `Employer ${i}`, base + i * step, base + i * step));

  it('the tiers count employers: a median at 5, the 25th to 75th percentile range at 10', () => {
    expect(BENCHMARK_MIN_EMPLOYERS).toBe(5);
    expect(BENCHMARK_FULL_MIN_EMPLOYERS).toBe(10);
  });

  it('suppresses a state below the median tier, however many postings it has', () => {
    // Forty postings from four employers is four data points, not forty.
    const { states } = summarizeBenchmarks(rows('Texas', 40, BENCHMARK_MIN_EMPLOYERS - 1));
    expect(states).toHaveLength(0);
  });

  it('publishes a median with no quartiles from 5 to 9 employers', () => {
    for (const n of [BENCHMARK_MIN_EMPLOYERS, BENCHMARK_FULL_MIN_EMPLOYERS - 1]) {
      const { states } = summarizeBenchmarks(spread('Texas', n));
      expect(states).toHaveLength(1);
      expect(states[0]).toMatchObject({ scope: 'Texas', tier: 'median', employers: n, postings: n, p25: null, p75: null });
      expect(states[0].median).toBeGreaterThan(0);
    }
  });

  it('publishes the 25th and 75th percentiles at 10 or more employers', () => {
    const { states } = summarizeBenchmarks(spread('Ohio', BENCHMARK_FULL_MIN_EMPLOYERS));
    // Ten employers at 100k to 145k in 5k steps: interpolated percentiles,
    // on the $500 display grid.
    expect(states[0]).toMatchObject({ tier: 'full', employers: 10, median: 122_500, p25: 111_500, p75: 134_000 });
  });

  it('counts each employer once, at the median of the distinct ranges it advertises', () => {
    // One employer posting the same 200k range 30 times used to be 30 of 34
    // data points and set the median. Counted once, it is 1 of 5.
    const input: BenchmarkInputRow[] = [
      ...Array.from({ length: 30 }, () => row('Ohio', 'Big Employer', 200_000, 200_000)),
      row('Ohio', 'B', 100_000, 100_000),
      row('Ohio', 'C', 110_000, 110_000),
      row('Ohio', 'D', 120_000, 120_000),
      row('Ohio', 'E', 130_000, 130_000),
    ];
    const { states } = summarizeBenchmarks(input);
    expect(states[0]).toMatchObject({ employers: 5, postings: 34, median: 120_000 });

    // An employer with two distinct ranges counts once, at their median.
    const twoRanges = summarizeBenchmarks([
      row('Iowa', 'A', 100_000, 100_000),
      row('Iowa', 'A', 140_000, 140_000),
      row('Iowa', 'A', 140_000, 140_000),
      ...spread('Iowa', 4, 150_000).map((r, i) => ({ ...r, employer: `Other ${i}` })),
    ]).states[0];
    expect(twoRanges.employers).toBe(5);
    // A sits at 120k (the median of its two distinct ranges, the repeat
    // ignored), below the four others at 150k to 165k.
    expect(twoRanges.median).toBe(155_000);
  });

  it('uses the midpoint of a posted range, not its floor or ceiling', () => {
    const input: BenchmarkInputRow[] = Array.from({ length: BENCHMARK_MIN_EMPLOYERS }, (_, i) =>
      row('Ohio', `Employer ${i}`, 100_000, 200_000),
    );
    const { states } = summarizeBenchmarks(input);
    expect(states[0].median).toBe(150_000);
  });

  it('never returns anything employer-identifying', () => {
    const { national, states } = summarizeBenchmarks(spread('Texas', 12));
    const serialized = JSON.stringify({ national, states });
    expect(serialized).not.toContain('Employer 0');
    expect(Object.keys(states[0]).sort()).toEqual(
      ['employers', 'median', 'p25', 'p75', 'postings', 'scope', 'tier'].sort(),
    );
  });

  it('drops rows with no state or no pay; a posting naming no employer is an employer of its own', () => {
    const { states, national } = summarizeBenchmarks([
      ...spread('Texas', BENCHMARK_MIN_EMPLOYERS - 1),
      // Unnamed: one more employer, never one big anonymous employer.
      { state: 'Texas', employer: null, normalizedMinSalary: 200_000, normalizedMaxSalary: 200_000 },
      // No state: outside both the state rows and this pooled national row.
      { state: null, employer: 'Elsewhere', normalizedMinSalary: 200_000, normalizedMaxSalary: 200_000 },
      // No pay: missing data, not a data point.
      { state: 'Texas', employer: 'No Pay', normalizedMinSalary: null, normalizedMaxSalary: null },
    ]);
    expect(states[0]).toMatchObject({ scope: 'Texas', employers: BENCHMARK_MIN_EMPLOYERS, postings: BENCHMARK_MIN_EMPLOYERS });
    expect(national).toMatchObject({ employers: BENCHMARK_MIN_EMPLOYERS, postings: BENCHMARK_MIN_EMPLOYERS });
  });

  it('returns no national row when the pool itself is too thin', () => {
    const { national } = summarizeBenchmarks(rows('Texas', 2, 2));
    expect(national).toBeNull();
  });

  it('classifies an offer against the quartiles at the full tier, and not at all below it', () => {
    const full = summarizeBenchmarks(spread('Ohio', BENCHMARK_FULL_MIN_EMPLOYERS)).states[0];
    expect(classifyOffer(90_000, full)).toBe('below');
    expect(classifyOffer(122_500, full)).toBe('competitive');
    expect(classifyOffer(200_000, full)).toBe('above');

    // A median-tier row has no range to grade an offer on.
    const medianOnly = summarizeBenchmarks(spread('Ohio', BENCHMARK_MIN_EMPLOYERS)).states[0];
    expect(medianOnly.tier).toBe('median');
    expect(classifyOffer(90_000, medianOnly)).toBeNull();
    expect(classifyOffer(200_000, medianOnly)).toBeNull();
  });
});

/**
 * THE CITY-LINK 404 GATE (P2 #5).
 *
 * Every column in the comparator used to render an ungated
 * `/jobs/city/${option.slug}` link. That route 404s two ways this picker can
 * reach, and the picker admits the 15 largest cities per state on state-average
 * fallback alone, so low-inventory and lossy-slug cities are certainly in the
 * dropdown. "St. Louis, MO" was a guaranteed 404: it is top-15 in Missouri by
 * population, and its slug parses back to "St Louis", which matches zero rows
 * against the stored "St. Louis".
 *
 * These tests pin both failure modes, including the one the round-trip check
 * alone does not catch — 120 dataset `slug` fields disagree with the slug the
 * city route actually parses ("Oklahoma City" is stored as `oklahoma-ok`), so
 * the href must be route-derived, not dataset-derived.
 */
describe('comparator city links never point at a known 404', () => {
  const ALL_CITY_NOMINALS: ReadonlyMap<string, SalaryAggregate> = new Map(
    CITIES.map((c) => [c.slug, { nominal: 130_000, sample: 5 }]),
  );
  const STATE_NOMINALS: ReadonlyMap<string, SalaryAggregate> = new Map(
    [...new Set(CITIES.map((c) => c.state))].map((s) => [s, { nominal: 125_000, sample: 40 }]),
  );

  const findCity = (slug: string) => {
    const city = CITIES.find((c) => c.slug === slug);
    if (!city) throw new Error(`fixture city missing: ${slug}`);
    return city;
  };

  it('drops the jobs link for a state-basis city (no verified inventory of its own)', () => {
    // The exact regression: St. Louis reachable, jobs link withheld.
    const options = buildCityOptions({
      perState: 15,
      cityNominals: new Map(),
      stateNominals: STATE_NOMINALS,
    });
    const stLouis = options.find((o) => o.slug === 'st-louis-mo');
    expect(stLouis).toBeDefined();
    expect(stLouis?.basis).toBe('state');
    expect(stLouis?.jobsHref).toBeNull();
  });

  it('drops the jobs link for a lossy slug even when the city carries its own postings', () => {
    // St. Louis clears the sample threshold here; the slug still does not
    // round-trip, so the city page would match zero rows and 404.
    expect(cityLinkResolves('St. Louis', 'MO')).toBe(false);
    expect(cityJobsHref({ name: 'St. Louis', stateCode: 'MO' }, 'city')).toBeNull();

    for (const name of ['Winston-Salem', "Lee's Summit", 'St. Petersburg', 'Coeur d\u2019Alene']) {
      expect(cityJobsHref({ name, stateCode: 'NC' }, 'city')).toBeNull();
    }
  });

  it('withholds the link on state basis regardless of how clean the name is', () => {
    expect(cityJobsHref({ name: 'Austin', stateCode: 'TX' }, 'state')).toBeNull();
    expect(cityJobsHref({ name: 'Austin', stateCode: 'TX' }, 'city')).toBe('/jobs/city/austin-tx');
  });

  it('builds the href from the route slug, not the dataset slug', () => {
    // 120 dataset slugs disagree with what app/jobs/city/[slug] parses.
    // Linking `oklahoma-ok` sends the reader to a page searching for
    // "Oklahoma" — zero rows, hard 404 — while the city is "Oklahoma City".
    const okc = findCity('oklahoma-ok');
    expect(okc.name).toBe('Oklahoma City');
    expect(cityJobsHref(okc, 'city')).toBe('/jobs/city/oklahoma-city-ok');
    expect(cityJobsHref(okc, 'city')).not.toContain(`/jobs/city/${okc.slug}`);

    const slc = findCity('salt-lake-ut');
    expect(cityJobsHref(slc, 'city')).toBe('/jobs/city/salt-lake-city-ut');
  });

  it('emits no href that fails the repo\u2019s own resolution check, across the whole picker', () => {
    const options = buildCityOptions({
      perState: 15,
      cityNominals: ALL_CITY_NOMINALS,
      stateNominals: STATE_NOMINALS,
    });
    expect(options.length).toBeGreaterThan(500);

    const linked = options.filter((o) => o.jobsHref !== null);
    expect(linked.length).toBeGreaterThan(0);

    for (const option of linked) {
      expect(cityLinkResolves(option.name, option.stateCode)).toBe(true);
      // The linked path is exactly what cityLinkResolves validated. A
      // curated metro links its guide under the same slug (L-05).
      expect(option.jobsHref).toMatch(/^\/jobs\/(?:city|metro)\//);
      const routeSlug = option.jobsHref!.replace(/^\/jobs\/(?:city|metro)\//, '');
      expect(routeSlug).toBe(
        `${option.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}-${option.stateCode.toLowerCase()}`,
      );
    }
  });

  it('still links the clean, high-inventory cities \u2014 the gate is not a blanket removal', () => {
    const options = buildCityOptions({
      perState: 15,
      cityNominals: ALL_CITY_NOMINALS,
      stateNominals: STATE_NOMINALS,
    });
    const linkedRatio = options.filter((o) => o.jobsHref).length / options.length;
    expect(linkedRatio).toBeGreaterThan(0.9);
  });
});
