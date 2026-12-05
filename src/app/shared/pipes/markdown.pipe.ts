import { Pipe, PipeTransform } from '@angular/core';
import { Marked, Renderer, Tokens } from 'marked';
import { escapeHtml, sanitizeHtml } from '../../core/utils/sanitize-html';
import { isSafeHttpUrl } from '../../core/utils/url-validation';

@Pipe({
  name: 'markdown',
  standalone: true,
})
export class MarkdownPipe implements PipeTransform {
  private readonly md: Marked;

  constructor() {
    const renderer = new Renderer();
    renderer.code = ({ text }: Tokens.Code) => `<code>${escapeHtml(text)}</code>`;
    renderer.heading = ({ depth, text }: Tokens.Heading) => `<h${depth}>${text}</h${depth}>`;
    renderer.link = function ({ href, title, tokens }: Tokens.Link) {
      const inner = this.parser.parseInline(tokens);
      if (!isSafeHttpUrl(href)) {
        return escapeHtml(inner);
      }
      const safeHref = escapeHtml(href);
      const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
      return `<a href="${safeHref}"${titleAttr} target="_blank" rel="noopener noreferrer">${inner}</a>`;
    };
    this.md = new Marked({ renderer });
  }

  transform(input: string | null | undefined): string {
    if (!input) return '';
    const html = this.md.parse(input) as string;
    return sanitizeHtml(html);
  }
}
