export type PostFunding = 'card' | 'credit' | 'plan';

export interface PostPreviewData {
  readonly title: string;
  readonly employer: string;
  readonly location: string;
  readonly salary?: string | null;
  readonly pay?: string | null;
  readonly featured?: boolean;
  readonly jobType?: string | null;
  readonly mode?: string | null;
  readonly logoUrl?: string | null;
  readonly facts?: readonly string[];
}
