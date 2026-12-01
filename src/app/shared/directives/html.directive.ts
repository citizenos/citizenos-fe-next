import { Directive, ElementRef, inject, AfterViewInit, OnDestroy } from '@angular/core';
import { openExternalUrl } from '../../core/utils/url-validation';

@Directive({
  selector: '[cosHtmlwrap]',
  standalone: true,
})
export class HtmlDirective implements AfterViewInit, OnDestroy {
  private wrapper = inject(ElementRef<HTMLElement>);
  private readonly boundClickHandler = (e: MouseEvent) => this.linkClickHandler(e);

  ngAfterViewInit() {
    this.wrapper?.nativeElement.addEventListener('click', this.boundClickHandler);
  }

  ngOnDestroy() {
    this.wrapper?.nativeElement.removeEventListener('click', this.boundClickHandler);
  }

  linkClickHandler(e: MouseEvent) {
    const anchor = (e.target as HTMLElement | null)?.closest('a') as HTMLAnchorElement | null;
    if (anchor?.href) {
      e.preventDefault();
      openExternalUrl(anchor.href);
    }
  }
}
