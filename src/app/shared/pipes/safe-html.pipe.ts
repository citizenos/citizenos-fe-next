import { Pipe, PipeTransform, inject } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { sanitizeHtml } from '../../core/utils/sanitize-html';

@Pipe({
  name: 'safeHtml',
  standalone: true,
})
export class SafeHtmlPipe implements PipeTransform {
  private sanitizer = inject(DomSanitizer);

  transform(html: string | null | undefined, openLinksInNewTab = false): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(
      sanitizeHtml(html, { openLinksInNewTab })
    );
  }
}
