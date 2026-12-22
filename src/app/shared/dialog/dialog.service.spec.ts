import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { DialogService } from './dialog.service';
import { DialogRef } from './dialog-ref';
import { DIALOG_DATA } from './dialog-tokens';

@Component({
  standalone: true,
  template: `<div class="test-dialog"><button type="button" id="dlg-btn">Action</button></div>`,
})
class TestDialogComponent {
  data = inject<{ title: string }>(DIALOG_DATA);
  dialogRef = inject(DialogRef<TestDialogComponent, string>);
}

describe('DialogService', () => {
  let service: DialogService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(DialogService);
  });

  afterEach(() => {
    service.closeAll();
  });

  it('sets role="dialog" and aria-modal="true" on overlay element', () => {
    service.open(TestDialogComponent, { data: { title: 'Hello' } });
    const dialogEl = document.querySelector('.cdk-overlay-pane[role="dialog"]');
    expect(dialogEl).toBeTruthy();
    expect(dialogEl?.getAttribute('aria-modal')).toBe('true');
  });

  it('closes on Escape key and restores focus to trigger element', () => {
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();

    let closed = false;
    const ref = service.open(TestDialogComponent, { data: { title: 'Test' } });
    ref.afterClosed().subscribe(() => {
      closed = true;
    });

    const overlayPane = document.querySelector('.cdk-overlay-pane')!;
    overlayPane.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    expect(closed).toBe(true);
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });

  it('tracks multiple dialogs by reference and closeAll closes all', () => {
    const ref1 = service.open(TestDialogComponent, { data: { title: 'First' } });
    const ref2 = service.open(TestDialogComponent, { data: { title: 'Second' } });

    let closed1 = false;
    let closed2 = false;
    ref1.afterClosed().subscribe(() => (closed1 = true));
    ref2.afterClosed().subscribe(() => (closed2 = true));

    service.closeAll();
    expect(closed1).toBe(true);
    expect(closed2).toBe(true);
  });

  it('restores focus with preventScroll and keeps initial scrollY across nested dialogs (#290)', () => {
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();
    const focusSpy = vi.spyOn(trigger, 'focus');
    const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);

    Object.defineProperty(window, 'scrollY', { value: 600, configurable: true });
    const ref1 = service.open(TestDialogComponent, { data: { title: 'Outer' } });

    // Simulate scrollblock resetting window.scrollY to 0 while outer dialog is open
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
    const ref2 = service.open(TestDialogComponent, { data: { title: 'Inner' } });

    ref2.close();
    expect(scrollToSpy).not.toHaveBeenCalledWith(0, 0);

    ref1.close();
    expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true });
    expect(scrollToSpy).toHaveBeenCalledWith(0, 600);
    scrollToSpy.mockRestore();
    trigger.remove();
  });
});
