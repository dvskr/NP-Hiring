/**
 * The post checklist's pure surface: types, rules, the builders, the words
 * and the share links. Safe to import from client components and emails.
 *
 * The loader is NOT exported here, because it imports the database client:
 * server code imports loadPostFacts and loadChecklistFlags from
 * '@/lib/employer/post-checklist/facts'.
 */
export * from './types';
export * from './policy';
export * from './build';
export * from './draft';
export * from './copy';
export * from './share-links';

export { buildPostChecklist } from './server';
export type { PostChecklistData, PostChecklistRow, PostPhase, ChecklistFacts } from './server';
