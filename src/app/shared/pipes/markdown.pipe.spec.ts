import { describe, it, expect } from 'vitest';
import { MarkdownPipe } from './markdown.pipe';

describe('MarkdownPipe', () => {
  const pipe = new MarkdownPipe();

  it('returns empty string for null or empty input', () => {
    expect(pipe.transform(null)).toBe('');
    expect(pipe.transform('')).toBe('');
  });

  it('escapes HTML inside fenced code blocks', () => {
    const result = pipe.transform('```\n<script>alert(1)</script>\n```');
    expect(result).toContain('<code>&lt;script&gt;alert(1)&lt;/script&gt;</code>');
    expect(result).not.toContain('<script>');
  });

  it('renders external links with target="_blank" and rel="noopener noreferrer"', () => {
    const result = pipe.transform('[CitizenOS](https://citizenos.com)');
    expect(result).toContain('href="https://citizenos.com"');
    expect(result).toContain('target="_blank"');
    expect(result).toContain('rel="noopener noreferrer"');
  });

  it('strips dangerous XSS tags and javascript: links', () => {
    const result = pipe.transform(
      '[Click](javascript:alert(1)) <img src=x onerror=alert(2)> <abbr title="test">ABC</abbr>'
    );
    expect(result).not.toContain('javascript:');
    expect(result).not.toContain('onerror');
    expect(result).toContain('<abbr title="test">ABC</abbr>');
    expect(result).not.toContain('<abbr target="_blank"');
  });
});
