import { describe, it, expect, beforeEach } from 'vitest';
import { JSONScanner } from '../../renderer/scanner/json-scanner.mjs';

describe('JSONScanner', () => {
  let scanner;
  beforeEach(() => { scanner = new JSONScanner(); });

  describe('empty input', () => {
    it('returns empty for empty string', () => {
      expect(scanner.scan('')).toEqual([]);
    });
    it('returns empty for whitespace', () => {
      expect(scanner.scan('   \n\t')).toEqual([]);
    });
    it('returns empty for null/undefined', () => {
      expect(scanner.scan(null)).toEqual([]);
      expect(scanner.scan(undefined)).toEqual([]);
    });
  });

  describe('single JSON object', () => {
    it('finds a simple object', () => {
      const result = scanner.scan('{"a": 1}');
      expect(result).toHaveLength(1);
      expect(result[0].valid).toBe(true);
      expect(result[0].type).toBe('object');
      expect(result[0].parsed).toEqual({ a: 1 });
    });

    it('finds a simple array', () => {
      const result = scanner.scan('[1, 2, 3]');
      expect(result).toHaveLength(1);
      expect(result[0].type).toBe('array');
      expect(result[0].parsed).toEqual([1, 2, 3]);
    });

    it('records correct offsets', () => {
      const text = 'prefix {"k":1} suffix';
      const result = scanner.scan(text);
      expect(result[0].startOffset).toBe(7);
      expect(result[0].endOffset).toBe(14);
    });
  });

  describe('nested structures', () => {
    it('handles nested objects', () => {
      const result = scanner.scan('{"a":{"b":{"c":1}}}');
      expect(result).toHaveLength(1);
      expect(result[0].valid).toBe(true);
    });

    it('handles nested arrays', () => {
      const result = scanner.scan('[[1,2],[3,4]]');
      expect(result).toHaveLength(1);
      expect(result[0].valid).toBe(true);
    });
  });

  describe('strings with special characters', () => {
    it('handles brackets inside strings', () => {
      const result = scanner.scan('{"k":"value with } and ]"}');
      expect(result).toHaveLength(1);
      expect(result[0].valid).toBe(true);
    });

    it('handles escaped quotes', () => {
      const result = scanner.scan('{"k":"a\\"b"}');
      expect(result).toHaveLength(1);
      expect(result[0].valid).toBe(true);
    });

    it('handles escaped backslash', () => {
      const result = scanner.scan('{"k":"a\\\\b"}');
      expect(result).toHaveLength(1);
      expect(result[0].valid).toBe(true);
    });
  });

  describe('multiple JSON blocks in text', () => {
    it('finds 2 blocks separated by text', () => {
      const result = scanner.scan('log A {"a":1} log B {"b":2} end');
      expect(result).toHaveLength(2);
      expect(result[0].parsed).toEqual({ a: 1 });
      expect(result[1].parsed).toEqual({ b: 2 });
    });

    it('finds object then array', () => {
      const result = scanner.scan('{"a":1} text [1,2]');
      expect(result).toHaveLength(2);
      expect(result[0].type).toBe('object');
      expect(result[1].type).toBe('array');
    });

    it('does NOT emit nested objects as separate blocks', () => {
      const result = scanner.scan('{"outer":{"inner":1}}');
      expect(result).toHaveLength(1);
    });
  });

  describe('invalid JSON', () => {
    it('marks unclosed object as invalid', () => {
      const result = scanner.scan('{"a":1');
      expect(result).toHaveLength(1);
      expect(result[0].valid).toBe(false);
      expect(result[0].partial).toBe(true);
    });

    it('marks syntactically broken JSON as invalid', () => {
      const result = scanner.scan('{"a":1,,}');
      expect(result).toHaveLength(1);
      expect(result[0].valid).toBe(false);
      expect(result[0].error).toBeTruthy();
    });
  });

  describe('findBlockAtOffset', () => {
    it('returns -1 when no blocks', () => {
      scanner.scan('no json here');
      expect(scanner.findBlockAtOffset(0)).toBe(-1);
    });

    it('finds block containing offset', () => {
      scanner.scan('prefix {"a":1} suffix');
      expect(scanner.findBlockAtOffset(10)).toBe(0);
    });

    it('returns -1 for offset outside any block', () => {
      scanner.scan('prefix {"a":1} suffix');
      expect(scanner.findBlockAtOffset(0)).toBe(-1);
      expect(scanner.findBlockAtOffset(20)).toBe(-1);
    });
  });

  describe('getBlockSummary', () => {
    it('returns "" for invalid index', () => {
      expect(scanner.getBlockSummary(0)).toBe('');
    });

    it('marks valid with checkmark', () => {
      scanner.scan('{"a":1}');
      expect(scanner.getBlockSummary(0)).toContain('✓');
    });

    it('marks syntactically invalid (closed, parse-error) block with cross', () => {
      scanner.scan('{bad}');
      const summary = scanner.getBlockSummary(0);
      expect(summary).toContain('✗');
    });

    it('includes (incomplete) label for partial blocks', () => {
      scanner.scan('{"a":1');
      expect(scanner.getBlockSummary(0)).toContain('(incomplete)');
    });
  });

  describe('getCount / getAllBlocks / getBlock', () => {
    it('getCount returns number of found blocks', () => {
      scanner.scan('{"a":1} text [1,2]');
      expect(scanner.getCount()).toBe(2);
    });

    it('getAllBlocks returns the same array as scan()', () => {
      const result = scanner.scan('{"a":1}');
      expect(scanner.getAllBlocks()).toStrictEqual(result);
    });

    it('getBlock returns block by index, null for out-of-range', () => {
      scanner.scan('{"a":1}');
      expect(scanner.getBlock(0).type).toBe('object');
      expect(scanner.getBlock(1)).toBeNull();
    });
  });

  describe('edge cases', () => {
    it('substring(startOffset, endOffset) equals the raw JSON', () => {
      const text = 'prefix {"k":1} suffix';
      const result = scanner.scan(text);
      expect(text.substring(result[0].startOffset, result[0].endOffset)).toBe('{"k":1}');
    });

    it('finds adjacent blocks with no separator', () => {
      const result = scanner.scan('{"a":1}{"b":2}');
      expect(result).toHaveLength(2);
      expect(result[0].parsed).toEqual({ a: 1 });
      expect(result[1].parsed).toEqual({ b: 2 });
    });

    it('ignores JSON primitives (numbers, booleans, bare strings)', () => {
      expect(scanner.scan('true')).toEqual([]);
      expect(scanner.scan('42')).toEqual([]);
      expect(scanner.scan('"hello"')).toEqual([]);
    });
  });
});
