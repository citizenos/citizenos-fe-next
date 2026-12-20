import { vi, describe, it, expect, beforeEach } from 'vitest';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { DeadlinePickerComponent } from './deadline-picker.component';
import { provideTranslateService } from '@ngx-translate/core';

describe('DeadlinePickerComponent', () => {
  let component: DeadlinePickerComponent;
  let fixture: ComponentFixture<DeadlinePickerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideTranslateService()],
      imports: [DeadlinePickerComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(DeadlinePickerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should start disabled', () => {
    expect(component.enabled()).toBe(false);
  });

  it('should toggle enabled state', () => {
    component.toggleDeadline();
    expect(component.enabled()).toBe(true);

    component.toggleDeadline();
    expect(component.enabled()).toBe(false);
  });

  it('should emit null when disabled', () => {
    const emitSpy = vi.spyOn(component.deadlineChange, 'emit');
    component.toggleDeadline(); // enable
    component.toggleDeadline(); // disable
    expect(emitSpy).toHaveBeenCalledWith(null);
  });

  it('should emit deadline when enabled', () => {
    const emitSpy = vi.spyOn(component.deadlineChange, 'emit');
    const beforeToggle = Date.now();
    component.toggleDeadline();
    expect(emitSpy).toHaveBeenCalled();
    const emitted = emitSpy.mock.calls[emitSpy.mock.calls.length - 1][0] as Date;
    expect(emitted).toBeInstanceOf(Date);
    expect(emitted.getTime()).toBeGreaterThan(beforeToggle);
    expect(component.endsAtMin()).toBeGreaterThanOrEqual(0);
    expect(component.endsAtMin()).toBeLessThanOrEqual(59);
  });

  it('should format time correctly', () => {
    expect(component.formatTime(5)).toBe('05');
    expect(component.formatTime(12)).toBe('12');
    expect(component.formatTime(0)).toBe('00');
  });

  it('should initialize from deadline input', () => {
    const future = new Date(Date.now() + 86400000 * 3);
    fixture.componentRef.setInput('deadline', future);
    TestBed.flushEffects();

    expect(component.enabled()).toBe(true);
    expect(component.endsAtH()).toBe(future.getHours());
    expect(component.endsAtMin()).toBe(future.getMinutes());
  });

  it('should not show reminder section when showReminder is false', () => {
    component.toggleDeadline();
    fixture.detectChanges();
    const reminderSection = fixture.nativeElement.querySelector('.reminder-section');
    expect(reminderSection).toBeNull();
  });

  it('should toggle reminder', () => {
    component.toggleReminder();
    expect(component.reminderEnabled()).toBe(true);
    component.toggleReminder();
    expect(component.reminderEnabled()).toBe(false);
  });

  it('should clamp hours over 23, allow 2-digit typing, and zero-pad on blur', () => {
    const input = document.createElement('input');
    input.value = '1';
    component.onHoursInput({ target: input } as unknown as Event);
    expect(input.value).toBe('1');

    input.value = '15';
    component.onHoursInput({ target: input } as unknown as Event);
    expect(input.value).toBe('15');
    expect(component.endsAtH()).toBe(15);

    input.value = '25';
    component.onHoursInput({ target: input } as unknown as Event);
    expect(input.value).toBe('23');
    expect(component.endsAtH()).toBe(23);

    input.value = '5';
    component.onHoursBlur({ target: input } as unknown as Event);
    expect(input.value).toBe('05');
    expect(component.endsAtH()).toBe(5);
  });
});
