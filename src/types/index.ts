/**
 * CODEOWNERS rule model
 */
export interface CodeownersRule {
  pattern: string;
  owners: string[];
  lineNumber: number;
  isRootPattern: boolean;
  isDirectoryPattern: boolean;
  hasDoubleGlob: boolean;
}

/**
 * MR process status
 */
export enum ProcessStatus {
  SUCCESS = 'SUCCESS',
  PARTIAL_SUCCESS = 'PARTIAL_SUCCESS',
  FAILED = 'FAILED',
  SKIPPED = 'SKIPPED',
}

/**
 * GitLab user information
 */
export interface GitLabUser {
  id: number;
  username: string;
  name: string;
  email?: string;
}

/**
 * Failed reviewer record
 */
export interface FailedReviewer {
  identifier: string;
  reason: string;
}

/**
 * MR processing record
 */
export interface MRProcessingRecord {
  mrId: number;
  mrIid: number;
  mrTitle: string;
  mrUrl: string;
  changedFiles: string[];
  matchedOwners: string[];
  resolvedReviewers: GitLabUser[];
  existingReviewers: GitLabUser[];
  addedReviewers: GitLabUser[];
  failedReviewers: FailedReviewer[];
  processStatus: ProcessStatus;
  errorMessage?: string;
}

/**
 * User resolver cache entry
 */
export interface UserCacheEntry {
  identifier: string;
  username: string;
  email: string;
  gitlabUserId: number;
  gitlabUsername: string;
  cacheTime: number;
}

/**
 * Execution report
 */
export interface ExecutionReport {
  executionTime: Date;
  projectId: number | string;
  projectPath: string;
  codeownersFile: string;
  totalRules: number;
  totalMRs: number;
  successfulMRs: number;
  partialSuccessMRs: number;
  failedMRs: number;
  skippedMRs: number;
  totalReviewersAdded: number;
  mrRecords: MRProcessingRecord[];
  warnings: string[];
  errors: string[];
}

/**
 * MR state filter
 */
export type MRState = 'opened' | 'closed' | 'merged' | 'all';

/**
 * Log level
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

/**
 * Output format
 */
export type OutputFormat = 'text' | 'json';

/**
 * Configuration
 */
export interface Config {
  gitlabUrl: string;
  gitlabToken: string;
  projectId: string;
  codeownersFile: string;
  mrState: MRState;
  mrLabels: string[];
  dryRun: boolean;
  concurrency: number;
  logLevel: LogLevel;
  outputFormat: OutputFormat;
  cacheExpiration: number;
}

/**
 * TOML configuration file structure
 */
export interface TomlConfig {
  gitlab?: {
    url?: string;
    token?: string;
  };
  project?: {
    id?: string;
  };
  codeowners?: {
    file?: string;
  };
  filter?: {
    mrState?: MRState;
    mrLabels?: string[];
  };
  execution?: {
    dryRun?: boolean;
    concurrency?: number;
  };
  logging?: {
    level?: LogLevel;
    outputFormat?: OutputFormat;
  };
  cache?: {
    expiration?: number;
  };
}
