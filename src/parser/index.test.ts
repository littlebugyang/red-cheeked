import { describe, it, expect } from 'vitest';
import { parseCodeownersContent } from './index.js';

describe('CODEOWNERS Parser', () => {
  describe('parseCodeownersContent', () => {
    it('should parse simple pattern with single owner', () => {
      const content = '*.js johndoe-john@example.com';
      const rules = parseCodeownersContent(content);
      
      expect(rules).toHaveLength(1);
      expect(rules[0].pattern).toBe('*.js');
      expect(rules[0].owners).toEqual(['johndoe-john@example.com']);
      expect(rules[0].lineNumber).toBe(1);
    });

    it('should parse pattern with multiple owners', () => {
      const content = '/src/** alice-alice@example.com bob-bob@example.com';
      const rules = parseCodeownersContent(content);
      
      expect(rules).toHaveLength(1);
      expect(rules[0].pattern).toBe('/src/**');
      expect(rules[0].owners).toEqual(['alice-alice@example.com', 'bob-bob@example.com']);
    });

    it('should ignore comments', () => {
      const content = `
# This is a comment
*.js johndoe-john@example.com
# Another comment
/src/** alice-alice@example.com
      `;
      const rules = parseCodeownersContent(content);
      
      expect(rules).toHaveLength(2);
      expect(rules[0].pattern).toBe('*.js');
      expect(rules[1].pattern).toBe('/src/**');
    });

    it('should ignore empty lines', () => {
      const content = `
*.js johndoe-john@example.com

/src/** alice-alice@example.com

      `;
      const rules = parseCodeownersContent(content);
      
      expect(rules).toHaveLength(2);
    });

    it('should detect root patterns', () => {
      const content = `
/README.md owner-owner@example.com
*.js owner-owner@example.com
      `;
      const rules = parseCodeownersContent(content);
      
      expect(rules[0].isRootPattern).toBe(true);
      expect(rules[1].isRootPattern).toBe(false);
    });

    it('should detect directory patterns', () => {
      const content = `
/docs/ owner-owner@example.com
*.js owner-owner@example.com
      `;
      const rules = parseCodeownersContent(content);
      
      expect(rules[0].isDirectoryPattern).toBe(true);
      expect(rules[1].isDirectoryPattern).toBe(false);
    });

    it('should detect double glob patterns', () => {
      const content = `
/src/** owner-owner@example.com
/docs/* owner-owner@example.com
      `;
      const rules = parseCodeownersContent(content);
      
      expect(rules[0].hasDoubleGlob).toBe(true);
      expect(rules[1].hasDoubleGlob).toBe(false);
    });

    it('should handle wildcard pattern', () => {
      const content = '* default-owner@example.com';
      const rules = parseCodeownersContent(content);
      
      expect(rules).toHaveLength(1);
      expect(rules[0].pattern).toBe('*');
    });

    it('should preserve line numbers', () => {
      const content = `# Comment line 1
# Comment line 2
*.js owner1-owner1@example.com

/src/** owner2-owner2@example.com`;
      const rules = parseCodeownersContent(content);
      
      expect(rules[0].lineNumber).toBe(3);
      expect(rules[1].lineNumber).toBe(5);
    });

    it('should return empty array for content with no rules', () => {
      const content = `
# Only comments
# No actual rules
      `;
      const rules = parseCodeownersContent(content);
      
      expect(rules).toHaveLength(0);
    });
  });
});
import { describe, it, expect } from 'vitest';
import { parseCodeownersContent } from './index.js';

describe('CODEOWNERS Parser', () => {
  describe('parseCodeownersContent', () => {
    it('should parse simple pattern with single owner', () => {
      const content = '*.js johndoe-john@example.com';
      const rules = parseCodeownersContent(content);
      
      expect(rules).toHaveLength(1);
      expect(rules[0].pattern).toBe('*.js');
      expect(rules[0].owners).toEqual(['johndoe-john@example.com']);
      expect(rules[0].lineNumber).toBe(1);
    });

    it('should parse pattern with multiple owners', () => {
      const content = '/src/** alice-alice@example.com bob-bob@example.com';
      const rules = parseCodeownersContent(content);
      
      expect(rules).toHaveLength(1);
      expect(rules[0].pattern).toBe('/src/**');
      expect(rules[0].owners).toEqual(['alice-alice@example.com', 'bob-bob@example.com']);
    });

    it('should ignore comments', () => {
      const content = `
# This is a comment
*.js johndoe-john@example.com
# Another comment
/src/** alice-alice@example.com
      `;
      const rules = parseCodeownersContent(content);
      
      expect(rules).toHaveLength(2);
      expect(rules[0].pattern).toBe('*.js');
      expect(rules[1].pattern).toBe('/src/**');
    });

    it('should ignore empty lines', () => {
      const content = `
*.js johndoe-john@example.com

/src/** alice-alice@example.com

      `;
      const rules = parseCodeownersContent(content);
      
      expect(rules).toHaveLength(2);
    });

    it('should detect root patterns', () => {
      const content = `
/README.md owner-owner@example.com
*.js owner-owner@example.com
      `;
      const rules = parseCodeownersContent(content);
      
      expect(rules[0].isRootPattern).toBe(true);
      expect(rules[1].isRootPattern).toBe(false);
    });

    it('should detect directory patterns', () => {
      const content = `
/docs/ owner-owner@example.com
*.js owner-owner@example.com
      `;
      const rules = parseCodeownersContent(content);
      
      expect(rules[0].isDirectoryPattern).toBe(true);
      expect(rules[1].isDirectoryPattern).toBe(false);
    });

    it('should detect double glob patterns', () => {
      const content = `
/src/** owner-owner@example.com
/docs/* owner-owner@example.com
      `;
      const rules = parseCodeownersContent(content);
      
      expect(rules[0].hasDoubleGlob).toBe(true);
      expect(rules[1].hasDoubleGlob).toBe(false);
    });

    it('should handle wildcard pattern', () => {
      const content = '* default-owner@example.com';
      const rules = parseCodeownersContent(content);
      
      expect(rules).toHaveLength(1);
      expect(rules[0].pattern).toBe('*');
    });

    it('should preserve line numbers', () => {
      const content = `# Comment line 1
# Comment line 2
*.js owner1-owner1@example.com

/src/** owner2-owner2@example.com`;
      const rules = parseCodeownersContent(content);
      
      expect(rules[0].lineNumber).toBe(3);
      expect(rules[1].lineNumber).toBe(5);
    });

    it('should return empty array for content with no rules', () => {
      const content = `
# Only comments
# No actual rules
      `;
      const rules = parseCodeownersContent(content);
      
      expect(rules).toHaveLength(0);
    });
  });
});
