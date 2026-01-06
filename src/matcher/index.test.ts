import { describe, it, expect } from 'vitest';
import {
  normalizePath,
  matchPattern,
  findOwnersForFile,
  findOwnersForFiles,
  getUniqueOwners,
} from './index.js';
import type { CodeownersRule } from '../types/index.js';

describe('File Matcher', () => {
  describe('normalizePath', () => {
    it('should add leading slash to path without it', () => {
      expect(normalizePath('src/file.js')).toBe('/src/file.js');
    });

    it('should keep leading slash if already present', () => {
      expect(normalizePath('/src/file.js')).toBe('/src/file.js');
    });

    it('should handle empty path', () => {
      expect(normalizePath('')).toBe('/');
    });

    it('should handle root path', () => {
      expect(normalizePath('/')).toBe('/');
    });
  });

  describe('matchPattern', () => {
    it('should match wildcard pattern', () => {
      expect(matchPattern('/file.js', '*')).toBe(true);
      expect(matchPattern('/src/file.js', '*')).toBe(true);
    });

    it('should match file extension pattern', () => {
      expect(matchPattern('/file.js', '*.js')).toBe(true);
      expect(matchPattern('/src/file.js', '*.js')).toBe(true);
      expect(matchPattern('/file.ts', '*.js')).toBe(false);
    });

    it('should match directory pattern with double glob', () => {
      expect(matchPattern('/src/components/Button.tsx', '/src/**')).toBe(true);
      expect(matchPattern('/src/file.js', '/src/**')).toBe(true);
      expect(matchPattern('/docs/file.md', '/src/**')).toBe(false);
    });

    it('should match directory pattern with single glob', () => {
      expect(matchPattern('/src/file.js', '/src/*')).toBe(true);
      expect(matchPattern('/src/nested/file.js', '/src/*')).toBe(false);
    });

    it('should match root file pattern', () => {
      expect(matchPattern('/README.md', '/README.md')).toBe(true);
      expect(matchPattern('/src/README.md', '/README.md')).toBe(false);
    });

    it('should match directory-only pattern', () => {
      expect(matchPattern('/docs/file.md', '/docs/')).toBe(true);
      expect(matchPattern('/docs/nested/file.md', '/docs/')).toBe(true);
      expect(matchPattern('/src/file.js', '/docs/')).toBe(false);
    });

    it('should match specific file pattern in directory', () => {
      expect(matchPattern('/src/index.js', '/src/index.js')).toBe(true);
      expect(matchPattern('/src/other.js', '/src/index.js')).toBe(false);
    });
  });

  describe('findOwnersForFile', () => {
    const rules: CodeownersRule[] = [
      {
        pattern: '*',
        owners: ['default-owner@example.com'],
        lineNumber: 1,
        isRootPattern: false,
        isDirectoryPattern: false,
        hasDoubleGlob: false,
      },
      {
        pattern: '*.js',
        owners: ['js-owner@example.com'],
        lineNumber: 2,
        isRootPattern: false,
        isDirectoryPattern: false,
        hasDoubleGlob: false,
      },
      {
        pattern: '/src/**',
        owners: ['src-owner@example.com'],
        lineNumber: 3,
        isRootPattern: true,
        isDirectoryPattern: false,
        hasDoubleGlob: true,
      },
    ];

    it('should return owners from last matching rule', () => {
      // Matches both * and *.js, should return *.js owners (last match)
      const owners = findOwnersForFile('file.js', rules);
      expect(owners).toEqual(['js-owner@example.com']);
    });

    it('should return owners from most specific rule', () => {
      // Matches *, *.js, and /src/**, should return /src/** owners (last match)
      const owners = findOwnersForFile('/src/file.js', rules);
      expect(owners).toEqual(['src-owner@example.com']);
    });

    it('should return default owner when only wildcard matches', () => {
      const owners = findOwnersForFile('/docs/file.md', rules);
      expect(owners).toEqual(['default-owner@example.com']);
    });

    it('should return empty array when no rules match', () => {
      const noDefaultRules = rules.slice(1); // Remove wildcard rule
      const owners = findOwnersForFile('/docs/file.md', noDefaultRules);
      expect(owners).toEqual([]);
    });
  });

  describe('findOwnersForFiles', () => {
    const rules: CodeownersRule[] = [
      {
        pattern: '*.js',
        owners: ['js-owner@example.com'],
        lineNumber: 1,
        isRootPattern: false,
        isDirectoryPattern: false,
        hasDoubleGlob: false,
      },
      {
        pattern: '*.ts',
        owners: ['ts-owner@example.com'],
        lineNumber: 2,
        isRootPattern: false,
        isDirectoryPattern: false,
        hasDoubleGlob: false,
      },
    ];

    it('should return map of files to owners', () => {
      const files = ['file1.js', 'file2.ts', 'file3.js'];
      const map = findOwnersForFiles(files, rules);

      expect(map.get('/file1.js')).toEqual(['js-owner@example.com']);
      expect(map.get('/file2.ts')).toEqual(['ts-owner@example.com']);
      expect(map.get('/file3.js')).toEqual(['js-owner@example.com']);
    });

    it('should handle files with no matching owners', () => {
      const files = ['file.md'];
      const map = findOwnersForFiles(files, rules);

      expect(map.get('/file.md')).toEqual([]);
    });

    it('should handle empty file list', () => {
      const map = findOwnersForFiles([], rules);
      expect(map.size).toBe(0);
    });
  });

  describe('getUniqueOwners', () => {
    it('should return unique owners from map', () => {
      const map = new Map<string, string[]>();
      map.set('file1.js', ['owner1@example.com', 'owner2@example.com']);
      map.set('file2.js', ['owner2@example.com', 'owner3@example.com']);
      map.set('file3.ts', ['owner1@example.com']);

      const unique = getUniqueOwners(map);
      expect(unique.sort()).toEqual([
        'owner1@example.com',
        'owner2@example.com',
        'owner3@example.com',
      ]);
    });

    it('should handle map with no owners', () => {
      const map = new Map<string, string[]>();
      map.set('file1.md', []);
      map.set('file2.md', []);

      const unique = getUniqueOwners(map);
      expect(unique).toEqual([]);
    });

    it('should handle empty map', () => {
      const map = new Map<string, string[]>();
      const unique = getUniqueOwners(map);
      expect(unique).toEqual([]);
    });
  });
});
import { describe, it, expect } from 'vitest';
import {
  normalizePath,
  matchPattern,
  findOwnersForFile,
  findOwnersForFiles,
  getUniqueOwners,
} from './index.js';
import type { CodeownersRule } from '../types/index.js';

describe('File Matcher', () => {
  describe('normalizePath', () => {
    it('should add leading slash to path without it', () => {
      expect(normalizePath('src/file.js')).toBe('/src/file.js');
    });

    it('should keep leading slash if already present', () => {
      expect(normalizePath('/src/file.js')).toBe('/src/file.js');
    });

    it('should handle empty path', () => {
      expect(normalizePath('')).toBe('/');
    });

    it('should handle root path', () => {
      expect(normalizePath('/')).toBe('/');
    });
  });

  describe('matchPattern', () => {
    it('should match wildcard pattern', () => {
      expect(matchPattern('/file.js', '*')).toBe(true);
      expect(matchPattern('/src/file.js', '*')).toBe(true);
    });

    it('should match file extension pattern', () => {
      expect(matchPattern('/file.js', '*.js')).toBe(true);
      expect(matchPattern('/src/file.js', '*.js')).toBe(true);
      expect(matchPattern('/file.ts', '*.js')).toBe(false);
    });

    it('should match directory pattern with double glob', () => {
      expect(matchPattern('/src/components/Button.tsx', '/src/**')).toBe(true);
      expect(matchPattern('/src/file.js', '/src/**')).toBe(true);
      expect(matchPattern('/docs/file.md', '/src/**')).toBe(false);
    });

    it('should match directory pattern with single glob', () => {
      expect(matchPattern('/src/file.js', '/src/*')).toBe(true);
      expect(matchPattern('/src/nested/file.js', '/src/*')).toBe(false);
    });

    it('should match root file pattern', () => {
      expect(matchPattern('/README.md', '/README.md')).toBe(true);
      expect(matchPattern('/src/README.md', '/README.md')).toBe(false);
    });

    it('should match directory-only pattern', () => {
      expect(matchPattern('/docs/file.md', '/docs/')).toBe(true);
      expect(matchPattern('/docs/nested/file.md', '/docs/')).toBe(true);
      expect(matchPattern('/src/file.js', '/docs/')).toBe(false);
    });

    it('should match specific file pattern in directory', () => {
      expect(matchPattern('/src/index.js', '/src/index.js')).toBe(true);
      expect(matchPattern('/src/other.js', '/src/index.js')).toBe(false);
    });
  });

  describe('findOwnersForFile', () => {
    const rules: CodeownersRule[] = [
      {
        pattern: '*',
        owners: ['default-owner@example.com'],
        lineNumber: 1,
        isRootPattern: false,
        isDirectoryPattern: false,
        hasDoubleGlob: false,
      },
      {
        pattern: '*.js',
        owners: ['js-owner@example.com'],
        lineNumber: 2,
        isRootPattern: false,
        isDirectoryPattern: false,
        hasDoubleGlob: false,
      },
      {
        pattern: '/src/**',
        owners: ['src-owner@example.com'],
        lineNumber: 3,
        isRootPattern: true,
        isDirectoryPattern: false,
        hasDoubleGlob: true,
      },
    ];

    it('should return owners from last matching rule', () => {
      // Matches both * and *.js, should return *.js owners (last match)
      const owners = findOwnersForFile('file.js', rules);
      expect(owners).toEqual(['js-owner@example.com']);
    });

    it('should return owners from most specific rule', () => {
      // Matches *, *.js, and /src/**, should return /src/** owners (last match)
      const owners = findOwnersForFile('/src/file.js', rules);
      expect(owners).toEqual(['src-owner@example.com']);
    });

    it('should return default owner when only wildcard matches', () => {
      const owners = findOwnersForFile('/docs/file.md', rules);
      expect(owners).toEqual(['default-owner@example.com']);
    });

    it('should return empty array when no rules match', () => {
      const noDefaultRules = rules.slice(1); // Remove wildcard rule
      const owners = findOwnersForFile('/docs/file.md', noDefaultRules);
      expect(owners).toEqual([]);
    });
  });

  describe('findOwnersForFiles', () => {
    const rules: CodeownersRule[] = [
      {
        pattern: '*.js',
        owners: ['js-owner@example.com'],
        lineNumber: 1,
        isRootPattern: false,
        isDirectoryPattern: false,
        hasDoubleGlob: false,
      },
      {
        pattern: '*.ts',
        owners: ['ts-owner@example.com'],
        lineNumber: 2,
        isRootPattern: false,
        isDirectoryPattern: false,
        hasDoubleGlob: false,
      },
    ];

    it('should return map of files to owners', () => {
      const files = ['file1.js', 'file2.ts', 'file3.js'];
      const map = findOwnersForFiles(files, rules);

      expect(map.get('/file1.js')).toEqual(['js-owner@example.com']);
      expect(map.get('/file2.ts')).toEqual(['ts-owner@example.com']);
      expect(map.get('/file3.js')).toEqual(['js-owner@example.com']);
    });

    it('should handle files with no matching owners', () => {
      const files = ['file.md'];
      const map = findOwnersForFiles(files, rules);

      expect(map.get('/file.md')).toEqual([]);
    });

    it('should handle empty file list', () => {
      const map = findOwnersForFiles([], rules);
      expect(map.size).toBe(0);
    });
  });

  describe('getUniqueOwners', () => {
    it('should return unique owners from map', () => {
      const map = new Map<string, string[]>();
      map.set('file1.js', ['owner1@example.com', 'owner2@example.com']);
      map.set('file2.js', ['owner2@example.com', 'owner3@example.com']);
      map.set('file3.ts', ['owner1@example.com']);

      const unique = getUniqueOwners(map);
      expect(unique.sort()).toEqual([
        'owner1@example.com',
        'owner2@example.com',
        'owner3@example.com',
      ]);
    });

    it('should handle map with no owners', () => {
      const map = new Map<string, string[]>();
      map.set('file1.md', []);
      map.set('file2.md', []);

      const unique = getUniqueOwners(map);
      expect(unique).toEqual([]);
    });

    it('should handle empty map', () => {
      const map = new Map<string, string[]>();
      const unique = getUniqueOwners(map);
      expect(unique).toEqual([]);
    });
  });
});
