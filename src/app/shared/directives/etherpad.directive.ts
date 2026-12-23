import { Directive, ElementRef, HostListener, Input, inject, output } from '@angular/core';
import { ConfigStore } from '../../core/state/config.store';

@Directive({
  selector: '[cosEtherpad]',
  standalone: true
})
export class EtherpadDirective {
  private element = inject(ElementRef);
  private configStore = inject(ConfigStore);

  private get etherpadOrigin(): string {
    try {
      return new URL(this.configStore.etherpad.baseUrl()).origin;
    } catch {
      return '';
    }
  }
  
  width = '';
  height = '';
  minWidth = 0;
  minHeight = 0;
  
  @Input('cosEtherpad') params: unknown;
  restoreRevision = output<number>();

  constructor() {
    const el = this.element.nativeElement;
    this.width = el.width;
    this.height = el.height;
    
    if (this.width && this.valueNotPercent(this.width)) {
      this.minWidth = parseFloat(this.width);
    }

    if (this.height && this.valueNotPercent(this.height)) {
      this.minHeight = parseFloat(this.height);
    }
  }



  private valueNotPercent(value: string | number) {
    return (value + '').indexOf('%') < 0;
  }

  private debounce(func: (...args: unknown[]) => unknown, timeout = 300) {
    let timer: ReturnType<typeof setTimeout>;
    return (...args: unknown[]) => {
      clearTimeout(timer);
      timer = setTimeout(() => { func.apply(this, args); }, timeout);
    };
  }

  @HostListener('window:message', ['$event'])
  receiveMessageHandler(e: MessageEvent) {
    const allowedOrigin = this.etherpadOrigin;
    if (!allowedOrigin || e.origin !== allowedOrigin) {
      return;
    }
    if (e && e.data) {
      const msg = e.data;
      if (msg.name === 'ep_resize') {
        const height = Math.round(msg.data?.height);

        if (Number.isSafeInteger(height) && height > this.minHeight) {
          const newHeight = height + 'px';
          if (newHeight !== this.element.nativeElement.style.height) {
            this.element.nativeElement.style.height = newHeight;
          }
        }
      } else if (msg.name === 'ep_restore_revision') {
        const rev = msg.data?.rev;
        if (typeof rev === 'number' && Number.isInteger(rev) && rev >= 0) {
          this.restoreRevision.emit(rev);
        }
      }
    }
  }

  @HostListener('window:scroll')
  sendScrollMessage = this.debounce(() => {
    const targetWindow = this.element.nativeElement.contentWindow;
    const allowedOrigin = this.etherpadOrigin;
    if (!targetWindow || !allowedOrigin) return;

    let yOffsetExtra = 0;
    const mobileHeader = window.document.getElementById('mobile_header');
    if (mobileHeader) {
      yOffsetExtra = parseFloat(window.getComputedStyle(mobileHeader).height);
    }

    const data = {
      scroll: {
        top: window.pageYOffset + yOffsetExtra,
        left: window.pageXOffset
      },
      frameOffset: this.getFrameOffset()
    };

    targetWindow.postMessage({
      name: 'ep_embed_floating_toolbar_scroll',
      data: data
    }, allowedOrigin);
  }, 100);

  private getFrameOffset() {
    const elem = this.element.nativeElement;

    if (!elem.getClientRects().length) {
      return { top: 0, left: 0 };
    }

    const rect = elem.getBoundingClientRect();
    const doc = elem.ownerDocument;
    const docElem = doc.documentElement;
    const win = doc.defaultView;

    if (!win) return { top: rect.top, left: rect.left };

    return {
      top: rect.top + win.pageYOffset - docElem.clientTop,
      left: rect.left + win.pageXOffset - docElem.clientLeft
    };
  }
}
