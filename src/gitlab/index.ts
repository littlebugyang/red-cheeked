import { Gitlab } from '@gitbeaker/rest';
import type { Config } from '../types/index.js';
import { getLogger } from '../logger/index.js';

export interface MergeRequest {
  id: number;
  iid: number;
  title: string;
  web_url: string;
  changes?: Array<{ new_path: string; old_path: string; deleted_file: boolean }>;
}

export interface User {
  id: number;
  username: string;
  name: string;
  email?: string;
}

export class GitLabClient {
  private client: InstanceType<typeof Gitlab>;
  private projectId: string;
  private logger = getLogger();

  constructor(config: Config) {
    this.client = new Gitlab({
      host: config.gitlabUrl,
      token: config.gitlabToken,
    });
    this.projectId = config.projectId;
  }

  /**
   * Get project information
   */
  async getProject() {
    try {
      const project = await this.client.Projects.show(this.projectId);
      return project;
    } catch (error) {
      throw new Error(`Failed to get project: ${error}`);
    }
  }

  /**
   * Get merge requests
   */
  async getMergeRequests(state: string, labels?: string[]): Promise<MergeRequest[]> {
    try {
      const params: any = {
        state: state === 'all' ? undefined : state,
        perPage: 50,
      };

      if (labels && labels.length > 0) {
        params.labels = labels.join(',');
      }

      const mrs = await this.client.MergeRequests.all({
        projectId: this.projectId,
        ...params,
      });

      return mrs as MergeRequest[];
    } catch (error) {
      throw new Error(`Failed to get merge requests: ${error}`);
    }
  }

  /**
   * Get MR changes (file list)
   */
  async getMRChanges(mrIid: number): Promise<string[]> {
    try {
      const mr: any = await this.client.MergeRequests.show(this.projectId, mrIid, {
        showExpanded: true,
      });
      
      const changes = mr.changes || [];
      const files = changes
        .filter((change: any) => !change.deleted_file)
        .map((change: any) => change.new_path || change.old_path);
      
      return files;
    } catch (error) {
      throw new Error(`Failed to get MR changes: ${error}`);
    }
  }

  /**
   * Get MR reviewers
   */
  async getMRReviewers(mrIid: number): Promise<User[]> {
    try {
      const mr = await this.client.MergeRequests.show(this.projectId, mrIid);
      return (mr.reviewers as User[]) || [];
    } catch (error) {
      this.logger.warn(`Failed to get MR reviewers: ${error}`);
      return [];
    }
  }

  /**
   * Add reviewers to MR
   */
  async addReviewers(mrIid: number, userIds: number[]): Promise<void> {
    try {
      await this.client.MergeRequests.edit(this.projectId, mrIid, {
        reviewerIds: userIds,
      });
      this.logger.info(`Added ${userIds.length} reviewers to MR !${mrIid}`);
    } catch (error) {
      throw new Error(`Failed to add reviewers to MR: ${error}`);
    }
  }

  /**
   * Search user by username
   */
  async searchUserByUsername(username: string): Promise<User | null> {
    try {
      const users: any = await this.client.Users.all({ username });
      
      // Find exact match
      const user = users.find((u: any) => u.username === username);
      return user as User || null;
    } catch (error) {
      this.logger.warn(`Failed to search user ${username}: ${error}`);
      return null;
    }
  }
}

export default GitLabClient;
