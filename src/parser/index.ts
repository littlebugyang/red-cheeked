import { readFileSync, existsSync } from 'fs';
import type { CodeownersRule } from '../types/index.js';
import { getLogger } from '../logger/index.js';

/**
 * Parse CODEOWNERS file
 */
export function parseCodeownersFile(filePath: string): CodeownersRule[] {
  const logger = getLogger();
  
  // Check if file exists
  if (!existsSync(filePath)) {
    throw new Error(`CODEOWNERS file not found: ${filePath}`);
  }
  
  logger.info(`Parsing CODEOWNERS file: ${filePath}`);
  
  try {
    const content = readFileSync(filePath, 'utf-8');
    return parseCodeownersContent(content);
  } catch (error) {
    throw new Error(`Failed to read CODEOWNERS file: ${error}`);
  }
}

/**
 * Parse CODEOWNERS content
 */
export function parseCodeownersContent(content: string): CodeownersRule[] {
  const logger = getLogger();
  const lines = content.split('\n');
  const rules: CodeownersRule[] = [];
  
  for (let i = 0; i < lines.length; i++) {
    const lineNumber = i + 1;
    let line = lines[i].trim();
    
    // Skip empty lines
    if (!line) {
      continue;
    }
    
    // Skip comment lines
    if (line.startsWith('#')) {
      continue;
    }
    
    // Remove inline comments
    const commentIndex = line.indexOf('#');
    if (commentIndex > 0) {
      line = line.substring(0, commentIndex).trim();
    }
    
    // Parse line
    const tokens = line.split(/\s+/);
    
    if (tokens.length < 2) {
      logger.warn(`Line ${lineNumber}: Invalid syntax, skipping`);
      continue;
    }
    
    const pattern = tokens[0];
    const owners = tokens.slice(1);
    
    // Validate pattern
    if (!pattern) {
      logger.warn(`Line ${lineNumber}: Empty pattern, skipping`);
      continue;
    }
    
    // Validate owners
    if (owners.length === 0) {
      logger.warn(`Line ${lineNumber}: No owners specified, skipping`);
      continue;
    }
    
    // Create rule
    const rule: CodeownersRule = {
      pattern,
      owners,
      lineNumber,
      isRootPattern: pattern.startsWith('/'),
      isDirectoryPattern: pattern.endsWith('/'),
      hasDoubleGlob: pattern.includes('**'),
    };
    
    rules.push(rule);
    logger.debug(`Parsed rule: ${pattern} -> ${owners.join(', ')}`);
  }
  
  logger.info(`Parsed ${rules.length} rules from CODEOWNERS file`);
  return rules;
}


