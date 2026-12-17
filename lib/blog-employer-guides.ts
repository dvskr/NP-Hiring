export interface EmployerGuideLink {
  readonly href: string;
  readonly label: string;
}

const DEFAULT_EMPLOYER_LINKS: readonly EmployerGuideLink[] = [
  { href: '/post-job', label: 'Post a NP Job' },
  { href: '/for-employers', label: 'Employer Hiring Overview' },
  { href: '/tools/salary-benchmark', label: 'Pay Benchmark Tool' },
  { href: '/tools/job-description-generator', label: 'Job Description Generator' },
];

export function employerGuideLinks(slug: string, category?: string | null): readonly EmployerGuideLink[] | null {
  if (!/hiring|recruit|employer|practice-owner|clinic|staffing|salary|comp/i.test(`${slug} ${category || ''}`)) {
    return null;
  }
  if (/salary|comp|pay/i.test(slug)) {
    return [
      { href: '/tools/salary-benchmark', label: 'Grade a Pay Range' },
      { href: '/salary-guide', label: 'NP Salary Guide' },
      { href: '/post-job', label: 'Post a NP Job' },
      { href: '/tools/pay-transparency-checker', label: 'Pay Transparency Checker' },
    ];
  }
  if (/interview|question|screen/i.test(slug)) {
    return [
      { href: '/tools/interview-scorecard-builder', label: 'Interview Scorecard Builder' },
      { href: '/post-job', label: 'Post a NP Job' },
      { href: '/tools/job-description-generator', label: 'Job Description Generator' },
    ];
  }
  if (/credential|licens|onboard/i.test(slug)) {
    return [
      { href: '/tools/credentialing-timeline-planner', label: 'Credentialing Timeline Planner' },
      { href: '/post-job', label: 'Post a NP Job' },
      { href: '/for-employers', label: 'Employer Hiring Overview' },
    ];
  }
  return DEFAULT_EMPLOYER_LINKS;
}
