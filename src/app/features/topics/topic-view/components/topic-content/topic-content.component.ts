import { Component, signal, ViewChild, ElementRef, AfterViewInit, OnDestroy, inject, ChangeDetectionStrategy, model, effect, Injector, afterNextRender, AfterRenderRef } from '@angular/core';
import { NgClass, UpperCasePipe } from '@angular/common';
import { TranslateDirective } from '@ngx-translate/core';
import { Topic } from '../../../../../core/interfaces/topic';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { Subscription, timer, take } from 'rxjs';
import { IconComponent } from '../../../../../shared/components/icon/icon.component';
import { sanitizeHtml } from '../../../../../core/utils/sanitize-html';
import { withImageCacheBust } from '../../../../../core/utils/image-url';

@Component({
  selector: 'app-topic-content',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgClass, UpperCasePipe, TranslateDirective, IconComponent],
  templateUrl: './topic-content.component.html',
  styleUrls: ['./topic-content.component.scss']
})
export class TopicContentComponent implements AfterViewInit, OnDestroy {
  private readonly COLLAPSED_HEIGHT = 384;
  private sanitizer = inject(DomSanitizer);
  private injector = inject(Injector);

  topic = model.required<Topic>();
  tabTablet = model<string>('');

  @ViewChild('topicText') topicTextEl?: ElementRef<HTMLElement>;

  readMoreButton = signal(false);
  readMore = signal(false);
  maxHeight = signal<string | null>(null);

  private resizeObserver?: ResizeObserver;
  private rafId?: number;
  private scrollTimerSub?: Subscription;
  private pendingRenderRef?: AfterRenderRef;

  constructor() {
    effect(() => {
      this.topic();
      queueMicrotask(() => this.checkReadMore());
    });
  }

  private checkReadMore() {
    const el = this.topicTextEl?.nativeElement;
    if (!el) return;
    this.readMoreButton.set(el.scrollHeight > this.COLLAPSED_HEIGHT);
  }

  ngAfterViewInit() {
    if (this.topicTextEl?.nativeElement) {
      this.resizeObserver = new ResizeObserver(() => this.checkReadMore());
      this.resizeObserver.observe(this.topicTextEl.nativeElement);
      this.checkReadMore();
    }
  }

  getTopicImageUrl(): string {
    const t = this.topic();
    return withImageCacheBust(t.imageUrl, t.updatedAt);
  }

  ngOnDestroy() {
    this.resizeObserver?.disconnect();
    this.cancelPendingAnimation();
  }

  private cancelPendingAnimation() {
    if (this.rafId !== undefined) {
      cancelAnimationFrame(this.rafId);
      this.rafId = undefined;
    }
    this.pendingRenderRef?.destroy();
    this.pendingRenderRef = undefined;
    this.scrollTimerSub?.unsubscribe();
    this.scrollTimerSub = undefined;
  }

  private scheduleScrollIntoView(delayMs: number) {
    this.scrollTimerSub = timer(delayMs).pipe(take(1)).subscribe(() => {
      this.scrollTimerSub = undefined;
      this.topicTextEl?.nativeElement.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'nearest'
      });
    });
  }

  toggleReadMore() {
    this.cancelPendingAnimation();
    const el = this.topicTextEl?.nativeElement;
    const nextOpen = !this.readMore();
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!el || prefersReducedMotion) {
      this.maxHeight.set(null);
      this.readMore.set(nextOpen);
      if (!nextOpen) {
        this.scheduleScrollIntoView(0);
      }
      return;
    }

    if (nextOpen) {
      const startHeight = el.getBoundingClientRect().height || el.offsetHeight || this.COLLAPSED_HEIGHT;
      this.maxHeight.set(`${startHeight}px`);
      this.readMore.set(true);
      this.pendingRenderRef = afterNextRender(() => {
        this.pendingRenderRef = undefined;
        const target = this.topicTextEl?.nativeElement;
        if (!target || !this.readMore()) return;
        void target.offsetHeight;
        this.rafId = requestAnimationFrame(() => {
          this.rafId = undefined;
          if (!this.readMore()) return;
          const fullHeight = target.scrollHeight;
          this.maxHeight.set(fullHeight > startHeight ? `${fullHeight}px` : null);
        });
      }, { injector: this.injector });
    } else {
      const startHeight = el.getBoundingClientRect().height || el.scrollHeight || this.COLLAPSED_HEIGHT;
      el.style.maxHeight = `${startHeight}px`;
      void el.offsetHeight;
      this.maxHeight.set(`${startHeight}px`);
      this.readMore.set(false);
      this.pendingRenderRef = afterNextRender(() => {
        this.pendingRenderRef = undefined;
        const target = this.topicTextEl?.nativeElement;
        if (!target || this.readMore()) return;
        void target.offsetHeight;
        this.rafId = requestAnimationFrame(() => {
          this.rafId = undefined;
          if (this.readMore()) return;
          this.maxHeight.set(null);
        });
      }, { injector: this.injector });
      this.scheduleScrollIntoView(350);
    }
  }

  onTransitionEnd(event: TransitionEvent) {
    if (event.target !== this.topicTextEl?.nativeElement || event.propertyName !== 'max-height') {
      return;
    }
    if (this.readMore()) {
      this.maxHeight.set(null);
    }
  }

  getSafeHtml(html: string | null): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(sanitizeHtml(html, { openLinksInNewTab: true }));
  }
}
