import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CreateWizardShellComponent } from './create-wizard-shell.component';
import { provideTranslateService, TranslatePipe, TranslateDirective } from '@ngx-translate/core';
import { Component, Input, output } from '@angular/core';
import { TopicService } from '../../../core/services/topic.service';

@Component({ selector: 'cos-domain-icon', standalone: true, template: '' })
class MockDomainIconComponent { @Input() type?: string; }

@Component({ selector: 'cos-step-navigator', standalone: true, template: '' })
class MockStepNavigatorComponent {
  @Input() steps: { key: string; label: string }[] = [];
  @Input() currentStep = '';
  stepChange = output<string>();
}

@Component({ selector: 'cos-icon', standalone: true, template: '' })
class MockIconComponent { @Input() name = ''; @Input() size?: string | number; }

const MOCK_STEPS = [
  { key: 'step1', label: 'Step 1' },
  { key: 'step2', label: 'Step 2' }
];

describe('CreateWizardShellComponent', () => {
  let component: CreateWizardShellComponent;
  let fixture: ComponentFixture<CreateWizardShellComponent>;

  const mockTopicService = {
    getDownloadUrl: vi.fn().mockReturnValue('http://api/dl/topic-1'),
    canDelete: vi.fn().mockReturnValue(true)
  };

  const originalResizeObserver = globalThis.ResizeObserver;
  let originalInnerWidth: number;
  let resizeObserverCallback: ResizeObserverCallback | undefined;
  let observedElements: Element[] = [];

  beforeEach(async () => {
    originalInnerWidth = window.innerWidth;
    resizeObserverCallback = undefined;
    observedElements = [];
    globalThis.ResizeObserver = class {
      constructor(cb: ResizeObserverCallback) {
        resizeObserverCallback = cb;
      }
      observe(el: Element) {
        observedElements.push(el);
      }
      unobserve = vi.fn();
      disconnect = vi.fn();
    } as unknown as typeof ResizeObserver;

    await TestBed.configureTestingModule({
      imports: [CreateWizardShellComponent],
      providers: [
        provideTranslateService(),
        { provide: TopicService, useValue: mockTopicService }
      ]
    })
    .overrideComponent(CreateWizardShellComponent, {
      set: { imports: [MockDomainIconComponent, MockStepNavigatorComponent, MockIconComponent, TranslatePipe, TranslateDirective] }
    })
    .compileComponents();

    fixture = TestBed.createComponent(CreateWizardShellComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('domainType', 'topic');
    fixture.componentRef.setInput('headingKey', 'CREATE_HEADING');
    fixture.componentRef.setInput('steps', MOCK_STEPS);
    fixture.componentRef.setInput('currentStep', 'step1');
    fixture.componentRef.setInput('topic', { id: 'topic-1' });
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should compute isFirstStep correctly', () => {
    expect(component.isFirstStep()).toBe(true);
    fixture.componentRef.setInput('currentStep', 'step2');
    expect(component.isFirstStep()).toBe(false);
  });

  it('should compute isLastStep correctly', () => {
    expect(component.isLastStep()).toBe(false);
    fixture.componentRef.setInput('currentStep', 'step2');
    expect(component.isLastStep()).toBe(true);
  });

  it('should not render back button on first step', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.btn_medium_submit_ghost')).toBeFalsy();
  });

  it('should render back button on non-first step', async () => {
    fixture.componentRef.setInput('currentStep', 'step2');
    fixture.detectChanges();
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.btn_medium_submit_ghost')).toBeTruthy();
  });

  it('should emit footerBack when back button clicked', async () => {
    fixture.componentRef.setInput('currentStep', 'step2');
    fixture.detectChanges();
    await fixture.whenStable();
    const spy = vi.fn();
    component.footerBack.subscribe(spy);
    const el: HTMLElement = fixture.nativeElement;
    const backBtn = el.querySelector<HTMLButtonElement>('.btn_medium_submit_ghost');
    backBtn?.click();
    expect(spy).toHaveBeenCalled();
  });

  it('should emit saveDraft when save draft clicked', () => {
    const spy = vi.fn();
    component.saveDraft.subscribe(spy);
    const el: HTMLElement = fixture.nativeElement;
    const btn = el.querySelector<HTMLButtonElement>('.btn_medium_secondary');
    btn?.click();
    expect(spy).toHaveBeenCalled();
  });

  it('should emit footerContinue when continue clicked', () => {
    const spy = vi.fn();
    component.footerContinue.subscribe(spy);
    const el: HTMLElement = fixture.nativeElement;
    const btn = el.querySelector<HTMLButtonElement>('.btn_medium_submit');
    btn?.click();
    expect(spy).toHaveBeenCalled();
  });

  it('should show sidebar slot when hasSidebar is true', async () => {
    fixture.componentRef.setInput('hasSidebar', true);
    fixture.detectChanges();
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.wizard-sidebar')).toBeTruthy();
  });

  it('should not show sidebar when hasSidebar is false', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.wizard-sidebar')).toBeFalsy();
  });

  it('should call topicService.getDownloadUrl with correct topic id', () => {
    expect(component.getDownloadUrl()).toBe('http://api/dl/topic-1');
    expect(mockTopicService.getDownloadUrl).toHaveBeenCalledWith('topic-1');
  });

  it('should disable continue button when isNextDisabled is true', () => {
    fixture.componentRef.setInput('isNextDisabled', true);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const btn = el.querySelector<HTMLButtonElement>('.btn_medium_submit');
    expect(btn?.disabled).toBe(true);
  });

  it('should emit footerPublish and footerClose in edit mode', async () => {
    fixture.componentRef.setInput('topic', { id: 'topic-1', status: 'inProgress' });
    fixture.detectChanges();
    await fixture.whenStable();

    const publishSpy = vi.fn();
    const closeSpy = vi.fn();
    component.footerPublish.subscribe(publishSpy);
    component.footerClose.subscribe(closeSpy);

    const el: HTMLElement = fixture.nativeElement;
    const closeBtn = el.querySelector<HTMLButtonElement>('.footer-left .btn_medium_submit_ghost');
    closeBtn?.click();
    expect(closeSpy).toHaveBeenCalled();

    const buttons = el.querySelectorAll<HTMLButtonElement>('.footer-right .btn_medium_submit');
    const publishBtn = buttons[buttons.length - 1];
    publishBtn?.click();
    expect(publishSpy).toHaveBeenCalled();
  });

  afterEach(() => {
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: originalInnerWidth,
    });
    globalThis.ResizeObserver = originalResizeObserver;
  });

  it('should render #create_footer inside .wizard-content', () => {
    const el: HTMLElement = fixture.nativeElement;
    const contentEl = el.querySelector('.wizard-content');
    const footerEl = contentEl?.querySelector('#create_footer');
    expect(footerEl).toBeTruthy();
  });

  it('should align #create_footer left and width with .wizard-content on desktop', () => {
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: 1440,
    });

    const el: HTMLElement = fixture.nativeElement;
    const contentEl = el.querySelector<HTMLElement>('.wizard-content')!;
    const footerEl = el.querySelector<HTMLElement>('#create_footer')!;

    vi.spyOn(contentEl, 'getBoundingClientRect').mockReturnValue({
      left: 240,
      width: 816,
      top: 0,
      right: 1056,
      bottom: 600,
      height: 600,
      x: 240,
      y: 0,
      toJSON: () => ({}),
    });

    component.syncFooterBounds();
    fixture.detectChanges();

    expect(component.footerLeftPx()).toBe(240);
    expect(component.footerWidthPx()).toBe(816);
    expect(footerEl.style.left).toBe('240px');
    expect(footerEl.style.width).toBe('816px');
  });

  it('should update #create_footer bounds when observed container resizes', () => {
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: 1600,
    });

    const el: HTMLElement = fixture.nativeElement;
    const bodyEl = el.querySelector<HTMLElement>('.wizard-body')!;
    const contentEl = el.querySelector<HTMLElement>('.wizard-content')!;
    const footerEl = el.querySelector<HTMLElement>('#create_footer')!;

    expect(observedElements).toContain(bodyEl);
    expect(observedElements).toContain(contentEl);

    vi.spyOn(contentEl, 'getBoundingClientRect').mockReturnValue({
      left: 310,
      width: 872,
      top: 0,
      right: 1182,
      bottom: 600,
      height: 600,
      x: 310,
      y: 0,
      toJSON: () => ({}),
    });

    resizeObserverCallback?.([], {} as ResizeObserver);
    fixture.detectChanges();

    expect(footerEl.style.left).toBe('310px');
    expect(footerEl.style.width).toBe('872px');

    vi.spyOn(contentEl, 'getBoundingClientRect').mockReturnValue({
      left: 240,
      width: 740,
      top: 0,
      right: 980,
      bottom: 600,
      height: 600,
      x: 240,
      y: 0,
      toJSON: () => ({}),
    });

    window.dispatchEvent(new Event('resize'));
    fixture.detectChanges();

    expect(footerEl.style.left).toBe('240px');
    expect(footerEl.style.width).toBe('740px');
  });

  it('should clear inline left and width styles at tablet/mobile width <= 1024px', () => {
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: 1440,
    });

    const el: HTMLElement = fixture.nativeElement;
    const contentEl = el.querySelector<HTMLElement>('.wizard-content')!;
    const footerEl = el.querySelector<HTMLElement>('#create_footer')!;

    vi.spyOn(contentEl, 'getBoundingClientRect').mockReturnValue({
      left: 240,
      width: 816,
      top: 0,
      right: 1056,
      bottom: 600,
      height: 600,
      x: 240,
      y: 0,
      toJSON: () => ({}),
    });

    component.syncFooterBounds();
    fixture.detectChanges();
    expect(footerEl.style.width).toBe('816px');

    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: 1024,
    });

    window.dispatchEvent(new Event('resize'));
    fixture.detectChanges();

    expect(component.footerLeftPx()).toBeNull();
    expect(component.footerWidthPx()).toBeNull();
    expect(footerEl.style.left).toBe('');
    expect(footerEl.style.width).toBe('');
  });
});
