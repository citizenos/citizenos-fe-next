import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ComponentRef, Component, Input } from '@angular/core';
import { TooltipComponent } from './tooltip.component';

@Component({ selector: 'cos-icon', standalone: true, template: '' })
class MockIconComponent { @Input() name = ''; @Input() size = 24; }

describe('TooltipComponent', () => {
  let component: TooltipComponent;
  let fixture: ComponentFixture<TooltipComponent>;
  let componentRef: ComponentRef<TooltipComponent>;
  const origInnerWidth = window.innerWidth;
  const origInnerHeight = window.innerHeight;

  const setViewport = (width: number, height: number) => {
    Object.defineProperty(window, 'innerWidth', { value: width, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: height, configurable: true });
  };

  beforeEach(async () => {
    setViewport(1280, 800);
    await TestBed.configureTestingModule({
      imports: [TooltipComponent],
    })
      .overrideComponent(TooltipComponent, { set: { imports: [MockIconComponent] } })
      .compileComponents();

    fixture = TestBed.createComponent(TooltipComponent);
    component = fixture.componentInstance;
    componentRef = fixture.componentRef;
    fixture.detectChanges();
  });

  afterEach(() => {
    setViewport(origInnerWidth, origInnerHeight);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should be hidden by default', () => {
    expect(component.visible()).toBe(false);
    expect(fixture.nativeElement.querySelector('.tooltip_container').classList.contains('visible')).toBe(false);
  });

  it('should show on mouse pointerenter and hide on mouse pointerleave', () => {
    const wrapper: HTMLElement = fixture.nativeElement.querySelector('.tooltip_wrapper');
    const enterEvent = new Event('pointerenter');
    Object.defineProperty(enterEvent, 'pointerType', { value: 'mouse' });
    wrapper.dispatchEvent(enterEvent);
    fixture.detectChanges();
    expect(component.visible()).toBe(true);
    expect(fixture.nativeElement.querySelector('.tooltip_container').classList.contains('visible')).toBe(true);

    const leaveEvent = new Event('pointerleave');
    Object.defineProperty(leaveEvent, 'pointerType', { value: 'mouse' });
    wrapper.dispatchEvent(leaveEvent);
    fixture.detectChanges();
    expect(component.visible()).toBe(false);
  });

  it('should stay open on touch tap (touch pointerenter + click) (#229)', () => {
    const wrapper: HTMLElement = fixture.nativeElement.querySelector('.tooltip_wrapper');
    const touchEnter = new Event('pointerenter');
    Object.defineProperty(touchEnter, 'pointerType', { value: 'touch' });
    wrapper.dispatchEvent(touchEnter);
    wrapper.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(component.visible()).toBe(true);
  });

  it('should show info icon by default', () => {
    expect(fixture.nativeElement.querySelector('.tooltip_icon')).toBeTruthy();
  });

  it('should hide info icon when noIcon is true', () => {
    componentRef.setInput('noIcon', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.tooltip_icon')).toBeNull();
  });

  it('should render title when provided', () => {
    componentRef.setInput('title', 'Helpful hint');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.content_title')?.textContent?.trim()).toBe('Helpful hint');
  });

  it('should not render title element when title is empty', () => {
    expect(fixture.nativeElement.querySelector('.content_title')).toBeNull();
  });

  it('should render description when provided', () => {
    componentRef.setInput('description', 'Some description');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.content_description')?.innerHTML).toContain('Some description');
  });

  it('should not render description element when description is empty', () => {
    expect(fixture.nativeElement.querySelector('.content_description')).toBeNull();
  });

  it('should show arrow_up when pos is bottom (default)', () => {
    expect(fixture.nativeElement.querySelector('.arrow_up')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.arrow_down')).toBeNull();
  });

  it('should show arrow_down when pos is top', () => {
    componentRef.setInput('pos', 'top');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.arrow_down')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.arrow_up')).toBeNull();
  });

  it('should apply pos class to tooltip container', () => {
    componentRef.setInput('pos', 'top');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.tooltip_container').classList.contains('top')).toBe(true);
  });

  it('should clamp leftPx inside viewport right edge and shift arrowLeftPx toward trigger center', () => {
    setViewport(1000, 800);
    componentRef.setInput('pos', 'top');
    fixture.detectChanges();

    const wrapperEl: HTMLElement = fixture.nativeElement.querySelector('.tooltip_wrapper');
    const containerEl: HTMLElement = fixture.nativeElement.querySelector('.tooltip_container');

    vi.spyOn(wrapperEl, 'getBoundingClientRect').mockReturnValue({
      top: 400,
      bottom: 432,
      left: 910,
      right: 990,
      width: 80,
      height: 32,
      x: 910,
      y: 400,
      toJSON: () => ({}),
    } as DOMRect);
    Object.defineProperty(containerEl, 'offsetWidth', { value: 220, configurable: true });
    Object.defineProperty(containerEl, 'offsetHeight', { value: 60, configurable: true });

    component.show();
    fixture.detectChanges();

    // triggerCenterX = 950; maxLeft = 1000 - 220 - 8 = 772
    expect(component.leftPx()).toBe(772);
    expect(component.topPx()).toBe(340);
    // arrowLeft = 950 - 772 = 178 (<= 220 - 16 = 204)
    expect(component.arrowLeftPx()).toBe(178);
    expect(containerEl.style.left).toBe('772px');
    expect(containerEl.style.top).toBe('340px');
  });

  it('should flip from top to bottom when there is not enough space above trigger', () => {
    setViewport(1000, 800);
    componentRef.setInput('pos', 'top');
    fixture.detectChanges();

    const wrapperEl: HTMLElement = fixture.nativeElement.querySelector('.tooltip_wrapper');
    const containerEl: HTMLElement = fixture.nativeElement.querySelector('.tooltip_container');

    vi.spyOn(wrapperEl, 'getBoundingClientRect').mockReturnValue({
      top: 20,
      bottom: 52,
      left: 400,
      right: 480,
      width: 80,
      height: 32,
      x: 400,
      y: 20,
      toJSON: () => ({}),
    } as DOMRect);
    Object.defineProperty(containerEl, 'offsetWidth', { value: 180, configurable: true });
    Object.defineProperty(containerEl, 'offsetHeight', { value: 60, configurable: true });

    component.show();
    fixture.detectChanges();

    expect(component.effectivePos()).toBe('bottom');
    expect(component.topPx()).toBe(52);
    expect(fixture.nativeElement.querySelector('.arrow_up')).toBeTruthy();
  });

  it('should flip from bottom to top when there is not enough space below trigger', () => {
    setViewport(1000, 800);
    componentRef.setInput('pos', 'bottom');
    fixture.detectChanges();

    const wrapperEl: HTMLElement = fixture.nativeElement.querySelector('.tooltip_wrapper');
    const containerEl: HTMLElement = fixture.nativeElement.querySelector('.tooltip_container');

    vi.spyOn(wrapperEl, 'getBoundingClientRect').mockReturnValue({
      top: 750,
      bottom: 782,
      left: 400,
      right: 480,
      width: 80,
      height: 32,
      x: 400,
      y: 750,
      toJSON: () => ({}),
    } as DOMRect);
    Object.defineProperty(containerEl, 'offsetWidth', { value: 180, configurable: true });
    Object.defineProperty(containerEl, 'offsetHeight', { value: 60, configurable: true });

    component.show();
    fixture.detectChanges();

    expect(component.effectivePos()).toBe('top');
    expect(component.topPx()).toBe(690);
    expect(fixture.nativeElement.querySelector('.arrow_down')).toBeTruthy();
  });

  it('should dismiss on Escape keydown and hide when scrolled out of viewport', () => {
    setViewport(1000, 800);
    const wrapperEl: HTMLElement = fixture.nativeElement.querySelector('.tooltip_wrapper');
    const rectSpy = vi.spyOn(wrapperEl, 'getBoundingClientRect').mockReturnValue({
      top: 200,
      bottom: 232,
      left: 400,
      right: 480,
      width: 80,
      height: 32,
      x: 400,
      y: 200,
      toJSON: () => ({}),
    } as DOMRect);

    component.show();
    expect(component.visible()).toBe(true);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(component.visible()).toBe(false);

    component.show();
    expect(component.visible()).toBe(true);

    rectSpy.mockReturnValue({
      top: -60,
      bottom: -10,
      left: 400,
      right: 480,
      width: 80,
      height: 50,
      x: 400,
      y: -60,
      toJSON: () => ({}),
    } as DOMRect);
    window.dispatchEvent(new Event('scroll'));
    expect(component.visible()).toBe(false);
  });
});
