import {
  Component,
  ChangeDetectionStrategy,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { IconComponent } from '../icon/icon.component';

const VIEWPORT_PADDING = 8;
const MOBILE_BREAKPOINT = 600;
const ARROW_EDGE_PADDING = 16;

@Component({
  selector: 'cos-tooltip, [cos-tooltip], [tooltip]',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tooltip.component.html',
  styleUrl: './tooltip.component.scss',
})
export class TooltipComponent {
  private platformId = inject(PLATFORM_ID);
  private document = inject(DOCUMENT);
  private destroyRef = inject(DestroyRef);

  wrapperRef = viewChild<ElementRef<HTMLElement>>('tooltipWrapper');
  containerRef = viewChild<ElementRef<HTMLElement>>('tooltipContainer');

  /** Heading shown at the top of the tooltip panel. */
  title = input<string>('');
  /** Optional HTML description rendered via [innerHTML]. Ignored if ng-content is used. */
  description = input<string>('');
  /** 'bottom' (default) shows arrow above panel; 'top' shows arrow below panel. */
  pos = input<'top' | 'bottom'>('bottom');
  /** If true, the info icon is hidden. Useful when wrapping a custom trigger element. */
  noIcon = input<boolean>(false);

  visible = signal(false);
  private flippedPos = signal<'top' | 'bottom' | null>(null);
  effectivePos = computed<'top' | 'bottom'>(() => this.flippedPos() ?? this.pos());
  topPx = signal<number | null>(null);
  leftPx = signal<number | null>(null);
  arrowLeftPx = signal<number | null>(null);

  private listenersAttached = false;

  private readonly onScroll = () => {
    if (!this.visible()) return;
    const wrapperEl = this.wrapperRef()?.nativeElement;
    const win = this.document.defaultView;
    if (!wrapperEl || !win) return;

    const rect = wrapperEl.getBoundingClientRect();
    const outOfView =
      rect.bottom < 0 ||
      rect.top > win.innerHeight ||
      rect.right < 0 ||
      rect.left > win.innerWidth;
    if (outOfView) {
      this.hide();
      return;
    }
    this.updatePosition();
  };

  private readonly onResize = () => {
    if (!this.visible()) return;
    this.updatePosition();
  };

  private readonly onKeydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && this.visible()) {
      this.hide();
    }
  };

  private readonly onDocumentClick = (event: Event) => {
    if (!this.visible()) return;
    const wrapperEl = this.wrapperRef()?.nativeElement;
    const target = event.target as Node | null;
    if (wrapperEl && target && wrapperEl.contains(target)) return;
    this.hide();
  };

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.detachListeners();
    });
  }

  onPointerEnter(event: PointerEvent) {
    if (event.pointerType === 'mouse') {
      this.show();
    }
  }

  onPointerLeave(event: PointerEvent) {
    if (event.pointerType === 'mouse') {
      this.hide();
    }
  }

  toggle(event?: Event) {
    event?.stopPropagation();
    if (this.visible()) {
      this.hide();
    } else {
      this.show();
    }
  }

  show() {
    this.updatePosition();
    this.visible.set(true);
    this.attachListeners();
  }

  hide() {
    this.detachListeners();
    this.visible.set(false);
  }

  updatePosition() {
    if (!isPlatformBrowser(this.platformId)) return;
    const win = this.document.defaultView;
    if (!win) return;

    const viewportWidth = win.visualViewport?.width ?? win.innerWidth;
    if (viewportWidth <= MOBILE_BREAKPOINT) {
      this.topPx.set(null);
      this.leftPx.set(null);
      this.arrowLeftPx.set(null);
      this.flippedPos.set(null);
      return;
    }

    const wrapperEl = this.wrapperRef()?.nativeElement;
    const containerEl = this.containerRef()?.nativeElement;
    if (!wrapperEl || !containerEl) return;

    const triggerRect = wrapperEl.getBoundingClientRect();
    const tipRect = containerEl.getBoundingClientRect();
    const tipWidth = containerEl.offsetWidth || tipRect.width;
    const tipHeight = containerEl.offsetHeight || tipRect.height;

    if (
      triggerRect.width === 0 &&
      triggerRect.height === 0 &&
      tipWidth === 0 &&
      tipHeight === 0
    ) {
      this.topPx.set(null);
      this.leftPx.set(null);
      this.arrowLeftPx.set(null);
      this.flippedPos.set(null);
      return;
    }

    const triggerCenterX = triggerRect.left + triggerRect.width / 2;
    const maxLeft = Math.max(VIEWPORT_PADDING, viewportWidth - tipWidth - VIEWPORT_PADDING);
    const desiredLeft = triggerCenterX - tipWidth / 2;
    const clampedLeft = Math.min(Math.max(VIEWPORT_PADDING, desiredLeft), maxLeft);

    const arrowLeft =
      tipWidth <= ARROW_EDGE_PADDING * 2
        ? tipWidth / 2
        : Math.min(
            Math.max(ARROW_EDGE_PADDING, triggerCenterX - clampedLeft),
            tipWidth - ARROW_EDGE_PADDING
          );

    const preferred = this.pos();
    let activePos: 'top' | 'bottom' = preferred;
    let computedTop: number;

    if (preferred === 'top') {
      const topAbove = triggerRect.top - tipHeight;
      if (topAbove < VIEWPORT_PADDING && triggerRect.bottom + tipHeight <= win.innerHeight - VIEWPORT_PADDING) {
        activePos = 'bottom';
        computedTop = triggerRect.bottom;
      } else {
        computedTop = Math.max(VIEWPORT_PADDING, topAbove);
      }
    } else {
      const bottomBelow = triggerRect.bottom + tipHeight;
      if (bottomBelow > win.innerHeight - VIEWPORT_PADDING && triggerRect.top - tipHeight >= VIEWPORT_PADDING) {
        activePos = 'top';
        computedTop = triggerRect.top - tipHeight;
      } else {
        const maxTop = Math.max(VIEWPORT_PADDING, win.innerHeight - tipHeight - VIEWPORT_PADDING);
        computedTop = Math.min(Math.max(VIEWPORT_PADDING, triggerRect.bottom), maxTop);
      }
    }

    this.flippedPos.set(activePos === preferred ? null : activePos);
    this.leftPx.set(Math.round(clampedLeft));
    this.topPx.set(Math.round(computedTop));
    this.arrowLeftPx.set(Math.round(arrowLeft));
  }

  private attachListeners() {
    if (this.listenersAttached || !isPlatformBrowser(this.platformId)) return;
    const win = this.document.defaultView;
    if (!win) return;

    win.addEventListener('scroll', this.onScroll, { capture: true, passive: true });
    win.addEventListener('resize', this.onResize, { passive: true });
    win.addEventListener('keydown', this.onKeydown);
    this.document.addEventListener('click', this.onDocumentClick, { capture: true });
    this.listenersAttached = true;
  }

  private detachListeners() {
    if (!this.listenersAttached || !isPlatformBrowser(this.platformId)) return;
    const win = this.document.defaultView;
    if (!win) return;

    win.removeEventListener('scroll', this.onScroll, { capture: true });
    win.removeEventListener('resize', this.onResize);
    win.removeEventListener('keydown', this.onKeydown);
    this.document.removeEventListener('click', this.onDocumentClick, { capture: true });
    this.listenersAttached = false;
  }
}
