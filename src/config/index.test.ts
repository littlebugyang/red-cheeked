import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { buildConfig, validateConfig } from './index.js';
import type { Config } from '../types/index.js';

describe('Configuration', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe('buildConfig', () => {
    it('should use default values when no config provided', () => {
      const config = buildConfig({}, {});

      expect(config.mrState).toBe('opened');
      expect(config.mrLabels).toEqual([]);
      expect(config.dryRun).toBe(false);
      expect(config.concurrency).toBe(5);
      expect(config.logLevel).toBe('info');
      expect(config.outputFormat).toBe('text');
      expect(config.cacheExpiration).toBe(3600);
    });

    it('should merge file config with defaults', () => {
      const fileConfig: Partial<Config> = {
        gitlabUrl: 'https://gitlab.example.com',
        gitlabToken: 'token123',
        projectId: 'group/project',
        codeownersFile: './CODEOWNERS',
      };

      const config = buildConfig(fileConfig, {});

      expect(config.gitlabUrl).toBe('https://gitlab.example.com');
      expect(config.gitlabToken).toBe('token123');
      expect(config.projectId).toBe('group/project');
      expect(config.codeownersFile).toBe('./CODEOWNERS');
      expect(config.mrState).toBe('opened'); // default
    });

    it('should prioritize CLI options over file config', () => {
      const fileConfig: Partial<Config> = {
        gitlabUrl: 'https://file.example.com',
        logLevel: 'info',
      };

      const cliOptions: Partial<Config> = {
        gitlabUrl: 'https://cli.example.com',
        logLevel: 'debug',
      };

      const config = buildConfig(fileConfig, cliOptions);

      expect(config.gitlabUrl).toBe('https://cli.example.com');
      expect(config.logLevel).toBe('debug');
    });

    it('should read environment variables', () => {
      process.env.GITLAB_URL = 'https://env.example.com';
      process.env.GITLAB_TOKEN = 'env-token';
      process.env.PROJECT_ID = 'env/project';

      const config = buildConfig({}, {});

      expect(config.gitlabUrl).toBe('https://env.example.com');
      expect(config.gitlabToken).toBe('env-token');
      expect(config.projectId).toBe('env/project');
    });

    it('should prioritize CLI > env > file > default', () => {
      process.env.GITLAB_URL = 'https://env.example.com';

      const fileConfig: Partial<Config> = {
        gitlabUrl: 'https://file.example.com',
      };

      const cliOptions: Partial<Config> = {
        gitlabUrl: 'https://cli.example.com',
      };

      const config = buildConfig(fileConfig, cliOptions);

      expect(config.gitlabUrl).toBe('https://cli.example.com');
    });

    it('should handle boolean environment variables', () => {
      process.env.DRY_RUN = 'true';
      const config = buildConfig({}, {});
      expect(config.dryRun).toBe(true);

      process.env.DRY_RUN = 'false';
      const config2 = buildConfig({}, {});
      expect(config2.dryRun).toBe(false);
    });

    it('should handle numeric environment variables', () => {
      process.env.CONCURRENCY = '10';
      process.env.CACHE_EXPIRATION = '7200';

      const config = buildConfig({}, {});

      expect(config.concurrency).toBe(10);
      expect(config.cacheExpiration).toBe(7200);
    });

    it('should parse comma-separated MR labels', () => {
      process.env.MR_LABELS = 'label1,label2,label3';

      const config = buildConfig({}, {});

      expect(config.mrLabels).toEqual(['label1', 'label2', 'label3']);
    });
  });

  describe('validateConfig', () => {
    const validConfig: Config = {
      gitlabUrl: 'https://gitlab.example.com',
      gitlabToken: 'token123',
      projectId: 'group/project',
      codeownersFile: './CODEOWNERS',
      mrState: 'opened',
      mrLabels: [],
      dryRun: false,
      concurrency: 5,
      logLevel: 'info',
      outputFormat: 'text',
      cacheExpiration: 3600,
    };

    it('should validate a valid configuration', () => {
      const result = validateConfig(validConfig);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject missing gitlabUrl', () => {
      const config = { ...validConfig, gitlabUrl: '' };
      const result = validateConfig(config);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('GitLab URL is required');
    });

    it('should reject missing gitlabToken', () => {
      const config = { ...validConfig, gitlabToken: '' };
      const result = validateConfig(config);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('GitLab token is required');
    });

    it('should reject missing projectId', () => {
      const config = { ...validConfig, projectId: '' };
      const result = validateConfig(config);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Project ID is required');
    });

    it('should reject missing codeownersFile', () => {
      const config = { ...validConfig, codeownersFile: '' };
      const result = validateConfig(config);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('CODEOWNERS file path is required');
    });

    it('should reject invalid mrState', () => {
      const config = { ...validConfig, mrState: 'invalid' as any };
      const result = validateConfig(config);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('MR state must be one of: opened, closed, merged, all');
    });

    it('should reject invalid logLevel', () => {
      const config = { ...validConfig, logLevel: 'invalid' as any };
      const result = validateConfig(config);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Log level must be one of: debug, info, warn, error');
    });

    it('should reject invalid outputFormat', () => {
      const config = { ...validConfig, outputFormat: 'invalid' as any };
      const result = validateConfig(config);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Output format must be one of: text, json');
    });

    it('should reject invalid concurrency', () => {
      const config1 = { ...validConfig, concurrency: 0 };
      const result1 = validateConfig(config1);
      expect(result1.valid).toBe(false);
      expect(result1.errors).toContain('Concurrency must be between 1 and 50');

      const config2 = { ...validConfig, concurrency: 51 };
      const result2 = validateConfig(config2);
      expect(result2.valid).toBe(false);
    });

    it('should collect multiple errors', () => {
      const config = {
        ...validConfig,
        gitlabUrl: '',
        gitlabToken: '',
        mrState: 'invalid' as any,
      };

      const result = validateConfig(config);

      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(1);
      expect(result.errors).toContain('GitLab URL is required');
      expect(result.errors).toContain('GitLab token is required');
    });
  });
});
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { buildConfig, validateConfig } from './index.js';
import type { Config } from '../types/index.js';

describe('Configuration', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe('buildConfig', () => {
    it('should use default values when no config provided', () => {
      const config = buildConfig({}, {});

      expect(config.mrState).toBe('opened');
      expect(config.mrLabels).toEqual([]);
      expect(config.dryRun).toBe(false);
      expect(config.concurrency).toBe(5);
      expect(config.logLevel).toBe('info');
      expect(config.outputFormat).toBe('text');
      expect(config.cacheExpiration).toBe(3600);
    });

    it('should merge file config with defaults', () => {
      const fileConfig: Partial<Config> = {
        gitlabUrl: 'https://gitlab.example.com',
        gitlabToken: 'token123',
        projectId: 'group/project',
        codeownersFile: './CODEOWNERS',
      };

      const config = buildConfig(fileConfig, {});

      expect(config.gitlabUrl).toBe('https://gitlab.example.com');
      expect(config.gitlabToken).toBe('token123');
      expect(config.projectId).toBe('group/project');
      expect(config.codeownersFile).toBe('./CODEOWNERS');
      expect(config.mrState).toBe('opened'); // default
    });

    it('should prioritize CLI options over file config', () => {
      const fileConfig: Partial<Config> = {
        gitlabUrl: 'https://file.example.com',
        logLevel: 'info',
      };

      const cliOptions: Partial<Config> = {
        gitlabUrl: 'https://cli.example.com',
        logLevel: 'debug',
      };

      const config = buildConfig(fileConfig, cliOptions);

      expect(config.gitlabUrl).toBe('https://cli.example.com');
      expect(config.logLevel).toBe('debug');
    });

    it('should read environment variables', () => {
      process.env.GITLAB_URL = 'https://env.example.com';
      process.env.GITLAB_TOKEN = 'env-token';
      process.env.PROJECT_ID = 'env/project';

      const config = buildConfig({}, {});

      expect(config.gitlabUrl).toBe('https://env.example.com');
      expect(config.gitlabToken).toBe('env-token');
      expect(config.projectId).toBe('env/project');
    });

    it('should prioritize CLI > env > file > default', () => {
      process.env.GITLAB_URL = 'https://env.example.com';

      const fileConfig: Partial<Config> = {
        gitlabUrl: 'https://file.example.com',
      };

      const cliOptions: Partial<Config> = {
        gitlabUrl: 'https://cli.example.com',
      };

      const config = buildConfig(fileConfig, cliOptions);

      expect(config.gitlabUrl).toBe('https://cli.example.com');
    });

    it('should handle boolean environment variables', () => {
      process.env.DRY_RUN = 'true';
      const config = buildConfig({}, {});
      expect(config.dryRun).toBe(true);

      process.env.DRY_RUN = 'false';
      const config2 = buildConfig({}, {});
      expect(config2.dryRun).toBe(false);
    });

    it('should handle numeric environment variables', () => {
      process.env.CONCURRENCY = '10';
      process.env.CACHE_EXPIRATION = '7200';

      const config = buildConfig({}, {});

      expect(config.concurrency).toBe(10);
      expect(config.cacheExpiration).toBe(7200);
    });

    it('should parse comma-separated MR labels', () => {
      process.env.MR_LABELS = 'label1,label2,label3';

      const config = buildConfig({}, {});

      expect(config.mrLabels).toEqual(['label1', 'label2', 'label3']);
    });
  });

  describe('validateConfig', () => {
    const validConfig: Config = {
      gitlabUrl: 'https://gitlab.example.com',
      gitlabToken: 'token123',
      projectId: 'group/project',
      codeownersFile: './CODEOWNERS',
      mrState: 'opened',
      mrLabels: [],
      dryRun: false,
      concurrency: 5,
      logLevel: 'info',
      outputFormat: 'text',
      cacheExpiration: 3600,
    };

    it('should validate a valid configuration', () => {
      const result = validateConfig(validConfig);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject missing gitlabUrl', () => {
      const config = { ...validConfig, gitlabUrl: '' };
      const result = validateConfig(config);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('GitLab URL is required');
    });

    it('should reject missing gitlabToken', () => {
      const config = { ...validConfig, gitlabToken: '' };
      const result = validateConfig(config);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('GitLab token is required');
    });

    it('should reject missing projectId', () => {
      const config = { ...validConfig, projectId: '' };
      const result = validateConfig(config);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Project ID is required');
    });

    it('should reject missing codeownersFile', () => {
      const config = { ...validConfig, codeownersFile: '' };
      const result = validateConfig(config);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('CODEOWNERS file path is required');
    });

    it('should reject invalid mrState', () => {
      const config = { ...validConfig, mrState: 'invalid' as any };
      const result = validateConfig(config);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('MR state must be one of: opened, closed, merged, all');
    });

    it('should reject invalid logLevel', () => {
      const config = { ...validConfig, logLevel: 'invalid' as any };
      const result = validateConfig(config);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Log level must be one of: debug, info, warn, error');
    });

    it('should reject invalid outputFormat', () => {
      const config = { ...validConfig, outputFormat: 'invalid' as any };
      const result = validateConfig(config);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Output format must be one of: text, json');
    });

    it('should reject invalid concurrency', () => {
      const config1 = { ...validConfig, concurrency: 0 };
      const result1 = validateConfig(config1);
      expect(result1.valid).toBe(false);
      expect(result1.errors).toContain('Concurrency must be between 1 and 50');

      const config2 = { ...validConfig, concurrency: 51 };
      const result2 = validateConfig(config2);
      expect(result2.valid).toBe(false);
    });

    it('should collect multiple errors', () => {
      const config = {
        ...validConfig,
        gitlabUrl: '',
        gitlabToken: '',
        mrState: 'invalid' as any,
      };

      const result = validateConfig(config);

      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(1);
      expect(result.errors).toContain('GitLab URL is required');
      expect(result.errors).toContain('GitLab token is required');
    });
  });
});
