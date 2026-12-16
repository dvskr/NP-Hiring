/**
 * Shared types for the interactive 7-screen Job Seeker product demo.
 * Each board supplies its own authentic clinical sample fixture (sample.ts)
 * and wraps the 7 screens inside its own native brand shell.
 */

export type SeekerPlace =
  | 'search'
  | 'apply'
  | 'dashboard'
  | 'alerts'
  | 'profile'
  | 'resume'
  | 'pay';

export interface SeekerChapter {
  readonly id: SeekerPlace;
  readonly label: string;
  readonly path: string;
  readonly headline: string;
  readonly caption: string;
  readonly art: string;
}

export interface SeekerSampleJob {
  readonly id: string;
  readonly title: string;
  readonly employer: string;
  readonly location: string;
  readonly setting: string;
  readonly mode: 'Remote' | 'Hybrid' | 'In-Person';
  readonly jobType: string;
  readonly payLabel: string;
  readonly easyApply: boolean;
  readonly newGrad: boolean;
  readonly postedLabel: string;
  readonly highlights: readonly string[];
}

export interface SeekerScreeningItem {
  readonly id: string;
  readonly prompt: string;
  readonly defaultYes: boolean;
}

export interface SeekerSampleApplication {
  readonly id: string;
  readonly title: string;
  readonly employer: string;
  readonly location: string;
  readonly stage: 'Applied' | 'Screening' | 'Interview' | 'Offer';
  readonly updatedLabel: string;
  readonly viaEasyApply: boolean;
}

export interface SeekerSampleAlert {
  readonly id: string;
  readonly title: string;
  readonly criteria: string;
  readonly frequency: 'Daily' | 'Weekly';
  readonly active: boolean;
}

export interface SeekerResumeCheck {
  readonly label: string;
  readonly detail: string;
  readonly passed: boolean;
}

export interface SeekerSampleData {
  readonly boardName: string;
  readonly roleShort: string;
  readonly rolePlural: string;
  readonly persona: {
    readonly firstName: string;
    readonly lastName: string;
    readonly credentials: string;
    readonly email: string;
    readonly stateName: string;
    readonly stateCode: string;
    readonly headline: string;
    readonly resumeFileName: string;
    readonly baseCompleteness: number;
    readonly parsedCompleteness: number;
    readonly baseFields: readonly { readonly label: string; readonly value: string }[];
    readonly parsedFields: readonly { readonly label: string; readonly value: string }[];
  };
  readonly searchQuery: string;
  readonly searchChips: readonly string[];
  readonly jobs: readonly SeekerSampleJob[];
  readonly screeningQuestions: readonly SeekerScreeningItem[];
  readonly applications: readonly SeekerSampleApplication[];
  readonly unreadMessage: {
    readonly sender: string;
    readonly employer: string;
    readonly snippet: string;
    readonly sentLabel: string;
  };
  readonly alerts: readonly SeekerSampleAlert[];
  readonly defaultAlertKeyword: string;
  readonly resumeSummary: string;
  readonly resumeBullets: readonly string[];
  readonly resumeChecks: readonly SeekerResumeCheck[];
  readonly resumeScore: number;
  readonly payBenchmark: {
    readonly stateName: string;
    readonly stateMedian: number;
    readonly stateLow: number;
    readonly stateHigh: number;
    readonly nationalMedian: number;
    readonly nationalLow: number;
    readonly nationalHigh: number;
    readonly defaultOffer: number;
    readonly presets: readonly number[];
    readonly samplePostingsCount: number;
    readonly freeToolsCount: number;
  };
}

export interface SeekerScreenProps {
  readonly sample: SeekerSampleData;
  readonly onGo: (place: SeekerPlace) => void;
  readonly onPath?: (path: string | null) => void;
}
