import {
  Component,
  ElementRef,
  PLATFORM_ID,
  input,
  output,
  computed,
  ChangeDetectionStrategy,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { TranslatePipe, TranslateDirective } from '@ngx-translate/core';
import { StepNavigatorComponent, StepConfig } from '../step-navigator/step-navigator.component';
import { DomainIconComponent, DomainType } from '../domain-icon/domain-icon.component';
import { IconComponent } from '../icon/icon.component';
import { TopicService } from '../../../core/services/topic.service';
import { Topic } from '../../../core/interfaces/topic';
import { ConfigStore } from '../../../core/state/config.store';

const TABLET_BREAKPOINT = 1024;

@Component({
  selector: 'cos-create-wizard-shell',
  standalone: true,
  imports: [TranslatePipe, TranslateDirective, StepNavigatorComponent, DomainIconComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './create-wizard-shell.component.html',
  styleUrl: './create-wizard-shell.component.scss'
})
export class CreateWizardShellComponent {
  private platformId = inject(PLATFORM_ID);
  private document = inject(DOCUMENT);
  topicService = inject(TopicService);
  configStore = inject(ConfigStore);

  wizardBodyRef = viewChild<ElementRef<HTMLElement>>('wizardBody');
  wizardContentRef = viewChild<ElementRef<HTMLElement>>('wizardContent');

  domainType = input.required<DomainType>();
  headingKey = input.required<string>();
  steps = input.required<StepConfig[]>();
  currentStep = input.required<string>();
  hasSidebar = input(false);
  isNextDisabled = input(false);
  isPublishing = input(false);
  topic = input<Partial<Topic>>();

  stepChange = output<string>();
  saveDraft = output<void>();
  footerContinue = output<void>();
  footerBack = output<void>();
  footerClose = output<void>();
  footerPublish = output<void>();
  deleteTopic = output<void>();

  footerLeftPx = signal<number | null>(null);
  footerWidthPx = signal<number | null>(null);

  isEditMode = computed(() => {
    if (this.isPublishing()) return false;
    const s = this.topic()?.status;
    return !!s && s !== 'draft';
  });

  isFirstStep = computed(() => {
    const s = this.steps();
    return s.length === 0 || s[0].key === this.currentStep();
  });

  isLastStep = computed(() => {
    const s = this.steps();
    return s.length === 0 || s[s.length - 1].key === this.currentStep();
  });

  constructor() {
    effect((onCleanup) => {
      const bodyEl = this.wizardBodyRef()?.nativeElement;
      const contentEl = this.wizardContentRef()?.nativeElement;
      const win = this.document.defaultView;
      if (!isPlatformBrowser(this.platformId) || !win || !bodyEl || !contentEl) return;

      const onResize = () => this.syncFooterBounds();
      win.addEventListener('resize', onResize, { passive: true });

      let observer: ResizeObserver | undefined;
      if (typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver(() => this.syncFooterBounds());
        observer.observe(bodyEl);
        observer.observe(contentEl);
      }

      this.syncFooterBounds();

      onCleanup(() => {
        win.removeEventListener('resize', onResize);
        observer?.disconnect();
      });
    });

    effect((onCleanup) => {
      this.hasSidebar();
      const win = this.document.defaultView;
      if (!isPlatformBrowser(this.platformId) || !win) return;

      this.syncFooterBounds();
      const rafId = win.requestAnimationFrame(() => this.syncFooterBounds());
      onCleanup(() => win.cancelAnimationFrame(rafId));
    });
  }

  syncFooterBounds(): void {
    const win = this.document.defaultView;
    const contentEl = this.wizardContentRef()?.nativeElement;
    if (!isPlatformBrowser(this.platformId) || !win || !contentEl) return;

    if (win.innerWidth <= TABLET_BREAKPOINT) {
      this.footerLeftPx.set(null);
      this.footerWidthPx.set(null);
      return;
    }

    const rect = contentEl.getBoundingClientRect();
    if (rect.width <= 0) {
      this.footerLeftPx.set(null);
      this.footerWidthPx.set(null);
      return;
    }

    this.footerLeftPx.set(rect.left);
    this.footerWidthPx.set(rect.width);
  }

  getDownloadUrl(): string {
    const t = this.topic();
    if (!t?.id) return '';
    return this.topicService.getDownloadUrl(t.id);
  }
}
