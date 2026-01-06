import { readFileSync } from 'fs';
import { parse } from '@iarna/toml';
import dotenv from 'dotenv';
import type { Config, TomlConfig, MRState, LogLevel, OutputFormat } from '../types/index.js';

// Load environment variables
dotenv.config();

/**
 * Replace environment variables in string
 */
function replaceEnvVars(value: string): string {
  return value.replace(/\$\{([^}]+)\}/g, (_, envVar) => {
    return process.env[envVar] || '';
  });
}

/**
 * Load configuration from TOML file
 */
export function loadConfigFromFile(filePath: string): Partial<Config> {
  try {
    const content = readFileSync(filePath, 'utf-8');
    const toml = parse(content) as TomlConfig;
    
    const config: Partial<Config> = {};
    
    if (toml.gitlab?.url) {
      config.gitlabUrl = replaceEnvVars(toml.gitlab.url);
    }
    if (toml.gitlab?.token) {
      config.gitlabToken = replaceEnvVars(toml.gitlab.token);
    }
    if (toml.project?.id) {
      config.projectId = toml.project.id;
    }
    if (toml.codeowners?.file) {
      config.codeownersFile = toml.codeowners.file;
    }
    if (toml.filter?.mrState) {
      config.mrState = toml.filter.mrState;
    }
    if (toml.filter?.mrLabels) {
      config.mrLabels = toml.filter.mrLabels;
    }
    if (toml.execution?.dryRun !== undefined) {
      config.dryRun = toml.execution.dryRun;
    }
    if (toml.execution?.concurrency !== undefined) {
      config.concurrency = toml.execution.concurrency;
    }
    if (toml.logging?.level) {
      config.logLevel = toml.logging.level;
    }
    if (toml.logging?.outputFormat) {
      config.outputFormat = toml.logging.outputFormat;
    }
    if (toml.cache?.expiration !== undefined) {
      config.cacheExpiration = toml.cache.expiration;
    }
    
    return config;
  } catch (error) {
    throw new Error(`Failed to load config file: ${error}`);
  }
}

/**
 * Build configuration from multiple sources
 * Priority: CLI args > env vars > config file > defaults
 */
export function buildConfig(
  fileConfig: Partial<Config>,
  cliOptions: Partial<Config>,
): Config {
  const defaults: Config = {
    gitlabUrl: '',
    gitlabToken: '',
    projectId: '',
    codeownersFile: '',
    mrState: 'opened' as MRState,
    mrLabels: [],
    dryRun: false,
    concurrency: 5,
    logLevel: 'info' as LogLevel,
    outputFormat: 'text' as OutputFormat,
    cacheExpiration: 3600,
  };
  
  // Merge config sources with priority
  const config: Config = {
    ...defaults,
    ...fileConfig,
    ...cliOptions,
  };
  
  // Environment variables override
  if (process.env.GITLAB_URL) {
    config.gitlabUrl = process.env.GITLAB_URL;
  }
  if (process.env.GITLAB_TOKEN) {
    config.gitlabToken = process.env.GITLAB_TOKEN;
  }
  
  return config;
}

/**
 * Validate configuration
 */
export function validateConfig(config: Config): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  if (!config.gitlabUrl) {
    errors.push('GitLab URL is required');
  }
  if (!config.gitlabToken) {
    errors.push('GitLab token is required');
  }
  if (!config.projectId) {
    errors.push('Project ID is required');
  }
  if (!config.codeownersFile) {
    errors.push('CODEOWNERS file path is required');
  }
  
  return {
    valid: errors.length === 0,
    errors,
  };
}
