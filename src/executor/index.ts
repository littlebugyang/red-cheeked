import type {
  Config,
  ExecutionReport,
  MRProcessingRecord,
  CodeownersRule,
} from '../types/index.js';
import { ProcessStatus } from '../types/index.js';
import { getLogger } from '../logger/index.js';
import { parseCodeownersFile } from '../parser/index.js';
import { findOwnersForFiles, getUniqueOwners } from '../matcher/index.js';
import GitLabClient from '../gitlab/index.js';
import UserResolver from '../gitlab/user-resolver.js';

export class Executor {
  private config: Config;
  private logger = getLogger();
  private gitlabClient: GitLabClient;
  private userResolver: UserResolver;

  constructor(config: Config) {
    this.config = config;
    this.gitlabClient = new GitLabClient(config);
    this.userResolver = new UserResolver(this.gitlabClient, config.cacheExpiration);
  }

  /**
   * Execute the main workflow
   */
  async execute(): Promise<ExecutionReport> {
    this.logger.info('Starting CODEOWNERS auto-assign execution');
    
    const startTime = new Date();
    const report: ExecutionReport = {
      executionTime: startTime,
      projectId: this.config.projectId,
      projectPath: '',
      codeownersFile: this.config.codeownersFile,
      totalRules: 0,
      totalMRs: 0,
      successfulMRs: 0,
      partialSuccessMRs: 0,
      failedMRs: 0,
      skippedMRs: 0,
      totalReviewersAdded: 0,
      mrRecords: [],
      warnings: [],
      errors: [],
    };

    try {
      // Get project information
      const project = await this.gitlabClient.getProject();
      report.projectPath = (project.path_with_namespace as string) || this.config.projectId;
      this.logger.info(`Project: ${report.projectPath}`);

      // Parse CODEOWNERS file
      const rules = parseCodeownersFile(this.config.codeownersFile);
      report.totalRules = rules.length;
      
      if (rules.length === 0) {
        this.logger.warn('No valid rules found in CODEOWNERS file');
        return report;
      }

      // Get merge requests
      const mrs = await this.gitlabClient.getMergeRequests(
        this.config.mrState,
        this.config.mrLabels,
      );
      report.totalMRs = mrs.length;
      this.logger.info(`Found ${mrs.length} merge requests`);

      if (mrs.length === 0) {
        this.logger.info('No merge requests to process');
        return report;
      }

      // Process each MR
      for (const mr of mrs) {
        try {
          const mrRecord = await this.processMR(mr, rules);
          report.mrRecords.push(mrRecord);

          // Update statistics
          switch (mrRecord.processStatus) {
            case 'SUCCESS':
              report.successfulMRs++;
              break;
            case 'PARTIAL_SUCCESS':
              report.partialSuccessMRs++;
              break;
            case 'FAILED':
              report.failedMRs++;
              break;
            case 'SKIPPED':
              report.skippedMRs++;
              break;
          }

          report.totalReviewersAdded += mrRecord.addedReviewers.length;

          // Collect warnings and errors
          for (const failed of mrRecord.failedReviewers) {
            report.warnings.push(`MR !${mr.iid}: ${failed.reason}`);
          }
          if (mrRecord.errorMessage) {
            report.errors.push(`MR !${mr.iid}: ${mrRecord.errorMessage}`);
          }
        } catch (error) {
          this.logger.error(`Failed to process MR !${mr.iid}: ${error}`);
          report.errors.push(`MR !${mr.iid}: ${error}`);
          report.failedMRs++;
        }
      }

      this.logger.info(`Execution completed: ${report.successfulMRs} success, ${report.partialSuccessMRs} partial, ${report.failedMRs} failed`);
      
      return report;
    } catch (error) {
      this.logger.error(`Execution failed: ${error}`);
      report.errors.push(`Execution failed: ${error}`);
      return report;
    }
  }

  /**
   * Process single MR
   */
  private async processMR(mr: any, rules: CodeownersRule[]): Promise<MRProcessingRecord> {
    this.logger.info(`Processing MR !${mr.iid}: ${mr.title}`);

    const record: MRProcessingRecord = {
      mrId: mr.id,
      mrIid: mr.iid,
      mrTitle: mr.title,
      mrUrl: mr.web_url,
      changedFiles: [],
      matchedOwners: [],
      resolvedReviewers: [],
      existingReviewers: [],
      addedReviewers: [],
      failedReviewers: [],
      processStatus: ProcessStatus.SUCCESS,
    };

    try {
      // Get changed files
      record.changedFiles = await this.gitlabClient.getMRChanges(mr.iid);
      this.logger.debug(`MR !${mr.iid} has ${record.changedFiles.length} changed files`);

      if (record.changedFiles.length === 0) {
        this.logger.info(`MR !${mr.iid} has no file changes, skipping`);
        record.processStatus = ProcessStatus.SKIPPED;
        return record;
      }

      // Match files to owners
      const fileOwnerMap = findOwnersForFiles(record.changedFiles, rules);
      record.matchedOwners = getUniqueOwners(fileOwnerMap);
      
      if (record.matchedOwners.length === 0) {
        this.logger.info(`MR !${mr.iid} has no matching owners, skipping`);
        record.processStatus = ProcessStatus.SKIPPED;
        return record;
      }

      this.logger.info(`MR !${mr.iid} matched ${record.matchedOwners.length} owners`);

      // Resolve users
      for (const ownerIdentifier of record.matchedOwners) {
        const user = await this.userResolver.resolveUser(ownerIdentifier);
        if (user) {
          record.resolvedReviewers.push(user);
        } else {
          record.failedReviewers.push({
            identifier: ownerIdentifier,
            reason: `User identifier ${ownerIdentifier} not found in GitLab`,
          });
        }
      }

      if (record.resolvedReviewers.length === 0) {
        this.logger.warn(`MR !${mr.iid} has no valid reviewers`);
        record.processStatus = ProcessStatus.FAILED;
        record.errorMessage = 'No valid reviewers found';
        return record;
      }

      // Get existing reviewers
      record.existingReviewers = await this.gitlabClient.getMRReviewers(mr.iid);
      const existingReviewerIds = new Set(record.existingReviewers.map(r => r.id));

      // Calculate new reviewers
      const newReviewers = record.resolvedReviewers.filter(r => !existingReviewerIds.has(r.id));
      
      if (newReviewers.length === 0) {
        this.logger.info(`MR !${mr.iid} already has all required reviewers`);
        record.processStatus = ProcessStatus.SKIPPED;
        return record;
      }

      // Add reviewers
      if (!this.config.dryRun) {
        const reviewerIds = newReviewers.map(r => r.id);
        await this.gitlabClient.addReviewers(mr.iid, reviewerIds);
        record.addedReviewers = newReviewers;
        this.logger.info(`Added ${newReviewers.length} reviewers to MR !${mr.iid}`);
      } else {
        this.logger.info(`[DRY RUN] Would add ${newReviewers.length} reviewers to MR !${mr.iid}`);
        record.addedReviewers = newReviewers;
      }

      // Set status
      if (record.failedReviewers.length > 0) {
        record.processStatus = ProcessStatus.PARTIAL_SUCCESS;
      } else {
        record.processStatus = ProcessStatus.SUCCESS;
      }

      return record;
    } catch (error) {
      record.processStatus = ProcessStatus.FAILED;
      record.errorMessage = `${error}`;
      throw error;
    }
  }
}

export default Executor;
