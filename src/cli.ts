#!/usr/bin/env node

import { Command } from 'commander';
import { existsSync } from 'fs';
import { initLogger } from './logger/index.js';
import { loadConfigFromFile, buildConfig, validateConfig } from './config/index.js';
import { Executor } from './executor/index.js';
import { formatTextReport, formatJsonReport } from './reporter/index.js';
import type { Config } from './types/index.js';

const program = new Command();

program
  .name('codeowners-assign')
  .description('Automatically assign reviewers to GitLab merge requests based on CODEOWNERS file')
  .version('1.0.0')
  .option('--config <path>', 'Path to configuration file (TOML)')
  .option('--gitlab-url <url>', 'GitLab server URL')
  .option('--gitlab-token <token>', 'GitLab personal access token')
  .option('--project <id>', 'Project ID or path (e.g., group/project)')
  .option('--codeowners-file <path>', 'Path to CODEOWNERS file')
  .option('--mr-state <state>', 'Filter MRs by state (opened/closed/merged/all)', 'opened')
  .option('--mr-labels <labels>', 'Filter MRs by labels (comma-separated)')
  .option('--dry-run', 'Run without actually adding reviewers')
  .option('--concurrency <number>', 'Number of concurrent MR processing', '5')
  .option('--log-level <level>', 'Log level (debug/info/warn/error)', 'info')
  .option('--output-format <format>', 'Output format (text/json)', 'text')
  .parse(process.argv);

const options = program.opts();

async function main() {
  try {
    // Load configuration from file if specified
    let fileConfig: Partial<Config> = {};
    if (options.config) {
      if (!existsSync(options.config)) {
        console.error(`Configuration file not found: ${options.config}`);
        process.exit(1);
      }
      fileConfig = loadConfigFromFile(options.config);
    }

    // Build CLI options
    const cliOptions: Partial<Config> = {};
    if (options.gitlabUrl) cliOptions.gitlabUrl = options.gitlabUrl;
    if (options.gitlabToken) cliOptions.gitlabToken = options.gitlabToken;
    if (options.project) cliOptions.projectId = options.project;
    if (options.codeownersFile) cliOptions.codeownersFile = options.codeownersFile;
    if (options.mrState) cliOptions.mrState = options.mrState;
    if (options.mrLabels) cliOptions.mrLabels = options.mrLabels.split(',').map((l: string) => l.trim());
    if (options.dryRun) cliOptions.dryRun = true;
    if (options.concurrency) cliOptions.concurrency = parseInt(options.concurrency, 10);
    if (options.logLevel) cliOptions.logLevel = options.logLevel;
    if (options.outputFormat) cliOptions.outputFormat = options.outputFormat;

    // Build final configuration
    const config = buildConfig(fileConfig, cliOptions);

    // Initialize logger
    initLogger(config.logLevel);

    // Validate configuration
    const validation = validateConfig(config);
    if (!validation.valid) {
      console.error('Configuration errors:');
      for (const error of validation.errors) {
        console.error(`  - ${error}`);
      }
      process.exit(1);
    }

    // Check CODEOWNERS file exists
    if (!existsSync(config.codeownersFile)) {
      console.error(`CODEOWNERS file not found: ${config.codeownersFile}`);
      process.exit(1);
    }

    // Execute
    const executor = new Executor(config);
    const report = await executor.execute();

    // Output report
    if (config.outputFormat === 'json') {
      console.log(formatJsonReport(report));
    } else {
      console.log(formatTextReport(report));
    }

    // Exit with appropriate code
    if (report.errors.length > 0) {
      process.exit(1);
    }
  } catch (error) {
    console.error(`Fatal error: ${error}`);
    process.exit(1);
  }
}

main();
