import type { GitLabUser, UserCacheEntry } from '../types/index.js';
import type { GitLabClient } from './index.js';
import { getLogger } from '../logger/index.js';

export class UserResolver {
  private cache: Map<string, UserCacheEntry> = new Map();
  private gitlabClient: GitLabClient;
  private cacheExpiration: number;
  private logger = getLogger();

  constructor(gitlabClient: GitLabClient, cacheExpiration: number = 3600) {
    this.gitlabClient = gitlabClient;
    this.cacheExpiration = cacheExpiration * 1000; // Convert to milliseconds
  }

  /**
   * Parse username-email format
   * Format: username-email@domain.com
   * Returns: { username: 'username', email: 'email@domain.com' }
   */
  private parseIdentifier(identifier: string): { username: string; email: string } | null {
    // Find first dash, split into username and email
    const dashIndex = identifier.indexOf('-');
    if (dashIndex === -1 || dashIndex === 0) {
      this.logger.warn(`Invalid identifier format: ${identifier}`);
      return null;
    }

    const username = identifier.substring(0, dashIndex);
    const email = identifier.substring(dashIndex + 1);

    // Validate email format
    if (!email.includes('@')) {
      this.logger.warn(`Invalid email format in identifier: ${identifier}`);
      return null;
    }

    return { username, email };
  }

  /**
   * Resolve user identifier to GitLab user
   */
  async resolveUser(identifier: string): Promise<GitLabUser | null> {
    // Check cache
    const cached = this.cache.get(identifier);
    if (cached && Date.now() - cached.cacheTime < this.cacheExpiration) {
      this.logger.debug(`User ${identifier} found in cache`);
      return {
        id: cached.gitlabUserId,
        username: cached.gitlabUsername,
        name: '',
        email: cached.email,
      };
    }

    // Parse identifier
    const parsed = this.parseIdentifier(identifier);
    if (!parsed) {
      return null;
    }

    // Search user by username
    try {
      const user = await this.gitlabClient.searchUserByUsername(parsed.username);
      
      if (!user) {
        this.logger.warn(`User not found in GitLab: ${identifier}`);
        return null;
      }

      // Cache the result
      const cacheEntry: UserCacheEntry = {
        identifier,
        username: parsed.username,
        email: parsed.email,
        gitlabUserId: user.id,
        gitlabUsername: user.username,
        cacheTime: Date.now(),
      };
      this.cache.set(identifier, cacheEntry);

      this.logger.debug(`Resolved user ${identifier} -> GitLab user ID ${user.id}`);
      
      return user;
    } catch (error) {
      this.logger.error(`Failed to resolve user ${identifier}: ${error}`);
      return null;
    }
  }

  /**
   * Resolve multiple users
   */
  async resolveUsers(identifiers: string[]): Promise<GitLabUser[]> {
    const users: GitLabUser[] = [];
    
    for (const identifier of identifiers) {
      const user = await this.resolveUser(identifier);
      if (user) {
        users.push(user);
      }
    }
    
    return users;
  }
}

export default UserResolver;
