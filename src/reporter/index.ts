import type { ExecutionReport, MRProcessingRecord, ProcessStatus } from '../types/index.js';

/**
 * Format execution report as text (ASCII only)
 */
export function formatTextReport(report: ExecutionReport): string {
  const lines: string[] = [];
  
  lines.push('=== CODEOWNERS Auto-Assign Execution Report ===');
  lines.push('');
  lines.push(`Execution Time: ${report.executionTime.toISOString().replace('T', ' ').split('.')[0]}`);
  lines.push(`Project: ${report.projectPath} (ID: ${report.projectId})`);
  lines.push(`CODEOWNERS: ${report.codeownersFile} (${report.totalRules} rules)`);
  lines.push('');
  
  lines.push('Processing Summary:');
  lines.push(`- Total MRs: ${report.totalMRs}`);
  lines.push(`- Success: ${report.successfulMRs}`);
  lines.push(`- Partial Success: ${report.partialSuccessMRs}`);
  lines.push(`- Failed: ${report.failedMRs}`);
  lines.push(`- Skipped: ${report.skippedMRs}`);
  lines.push('');
  
  lines.push('Reviewer Summary:');
  lines.push(`- Total Reviewers Added: ${report.totalReviewersAdded}`);
  lines.push('');
  
  if (report.mrRecords.length > 0) {
    lines.push('Detailed Results:');
    for (const record of report.mrRecords) {
      lines.push(formatMRRecord(record));
    }
    lines.push('');
  }
  
  if (report.warnings.length > 0) {
    lines.push(`Warnings (${report.warnings.length}):`);
    for (const warning of report.warnings) {
      lines.push(`- ${warning}`);
    }
    lines.push('');
  }
  
  if (report.errors.length > 0) {
    lines.push(`Errors (${report.errors.length}):`);
    for (const error of report.errors) {
      lines.push(`- ${error}`);
    }
    lines.push('');
  }
  
  lines.push('=== Execution Completed ===');
  
  return lines.join('\n');
}

/**
 * Format MR processing record
 */
function formatMRRecord(record: MRProcessingRecord): string {
  const lines: string[] = [];
  
  const statusSymbol = getStatusSymbol(record.processStatus);
  lines.push(`[${statusSymbol}] MR !${record.mrIid} "${record.mrTitle}"`);
  
  if (record.addedReviewers.length > 0) {
    const reviewerNames = record.addedReviewers.map(r => r.username).join(', ');
    lines.push(`    Added Reviewers: ${reviewerNames} (${record.addedReviewers.length})`);
  }
  
  if (record.failedReviewers.length > 0) {
    for (const failed of record.failedReviewers) {
      lines.push(`    Warning: ${failed.reason}`);
    }
  }
  
  if (record.errorMessage) {
    lines.push(`    Error: ${record.errorMessage}`);
  }
  
  return lines.join('\n');
}

/**
 * Get status symbol (ASCII only)
 */
function getStatusSymbol(status: ProcessStatus): string {
  switch (status) {
    case 'SUCCESS':
      return 'OK';
    case 'PARTIAL_SUCCESS':
      return 'WARN';
    case 'FAILED':
      return 'FAIL';
    case 'SKIPPED':
      return 'SKIP';
    default:
      return '??';
  }
}

/**
 * Format execution report as JSON
 */
export function formatJsonReport(report: ExecutionReport): string {
  return JSON.stringify(report, null, 2);
}


