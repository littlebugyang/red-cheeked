import { minimatch } from 'minimatch';
import type { CodeownersRule } from '../types/index.js';
import { getLogger } from '../logger/index.js';

/**
 * Normalize file path (ensure it starts with /)
 */
export function normalizePath(path: string): string {
  if (!path.startsWith('/')) {
    return '/' + path;
  }
  return path;
}

/**
 * Match file against pattern
 */
export function matchPattern(filePath: string, pattern: string): boolean {
  const normalizedPath = normalizePath(filePath);
  
  // Handle directory patterns (ending with /)
  if (pattern.endsWith('/')) {
    const dirPattern = pattern.slice(0, -1);
    if (dirPattern.startsWith('/')) {
      // Root directory pattern like /docs/
      return normalizedPath.startsWith(dirPattern + '/');
    } else {
      // Non-root directory pattern
      return (
        normalizedPath.includes('/' + dirPattern + '/') ||
        normalizedPath.startsWith('/' + dirPattern + '/')
      );
    }
  }
  
  // Handle root patterns (starting with /)
  if (pattern.startsWith('/')) {
    return minimatch(normalizedPath, pattern, { dot: true });
  }
  
  // For non-root patterns, check if it matches anywhere in the path
  // Try both with and without leading slash
  return (
    minimatch(normalizedPath, pattern, { dot: true, matchBase: true }) ||
    minimatch(normalizedPath, '**/' + pattern, { dot: true })
  );
}

/**
 * Find matching owners for a file
 * Returns the owners from the LAST matching rule (GitHub CODEOWNERS behavior)
 */
export function findOwnersForFile(filePath: string, rules: CodeownersRule[]): string[] {
  const logger = getLogger();
  const normalizedPath = normalizePath(filePath);
  
  let matchedOwners: string[] = [];
  
  // Process rules in order, last match wins
  for (const rule of rules) {
    if (matchPattern(normalizedPath, rule.pattern)) {
      matchedOwners = rule.owners;
      logger.debug(`File ${filePath} matched pattern ${rule.pattern}`);
    }
  }
  
  return matchedOwners;
}

/**
 * Find all owners for changed files
 */
export function findOwnersForFiles(
  changedFiles: string[],
  rules: CodeownersRule[],
): Map<string, string[]> {
  const logger = getLogger();
  const fileOwnerMap = new Map<string, string[]>();
  
  for (const file of changedFiles) {
    const normalizedFile = normalizePath(file);
    const owners = findOwnersForFile(file, rules);
    fileOwnerMap.set(normalizedFile, owners);
    if (owners.length > 0) {
      logger.debug(`File ${file} -> owners: ${owners.join(', ')}`);
    }
  }
  
  return fileOwnerMap;
}

/**
 * Get unique owners from all changed files
 */
export function getUniqueOwners(fileOwnerMap: Map<string, string[]>): string[] {
  const ownersSet = new Set<string>();
  
  for (const owners of fileOwnerMap.values()) {
    for (const owner of owners) {
      ownersSet.add(owner);
    }
  }
  
  return Array.from(ownersSet);
}
