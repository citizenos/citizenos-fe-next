import { Directive, ElementRef, inject, AfterViewInit, OnDestroy } from '@angular/core';
import { openExternalUrl } from '../../core/utils/url-validation';

@Directive({
  selector: '[cosDownload]',
  standalone: true,
})
export class DownloadDirective implements AfterViewInit, OnDestroy {
  private el = inject(ElementRef<HTMLElement>);
  private readonly boundClickHandler = (e: MouseEvent) => this.linkClickHandler(e);

  ngAfterViewInit() {
    this.el.nativeElement.addEventListener('click', this.boundClickHandler);
  }

  ngOnDestroy() {
    this.el.nativeElement.removeEventListener('click', this.boundClickHandler);
  }

  linkClickHandler(e: MouseEvent) {
    const element = e.target as HTMLLinkElement;
    if (element.href) {
      e.preventDefault();
      openExternalUrl(element.href);
    }
  }
}
