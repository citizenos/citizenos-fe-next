import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { EtherpadDirective } from './etherpad.directive';

@Component({
  standalone: true,
  imports: [EtherpadDirective],
  template: `<iframe [cosEtherpad]="params" (restoreRevision)="onRestore($event)" width="800" height="600"></iframe>`
})
class TestHostComponent {
  params = {};
  restoredRev = signal<number | null>(null);
  onRestore(rev: number) {
    this.restoredRev.set(rev);
  }
}

describe('EtherpadDirective', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let iframe: HTMLIFrameElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
      providers: [provideTranslateService()],
    }).compileComponents();

    fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();
    iframe = fixture.nativeElement.querySelector('iframe');
  });

  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  const etherpadOrigin = 'https://dev.p.citizenos.com:9001';

  it('should not update dimensions on unrelated window message', () => {
    const originalWidth = iframe.width;
    window.dispatchEvent(new MessageEvent('message', { origin: etherpadOrigin, data: { name: 'other_event', data: { width: 999, height: 999 } } }));
    expect(iframe.width).toBe(originalWidth);
  });

  it('should update iframe height on ep_resize message from etherpad origin', () => {
    window.dispatchEvent(new MessageEvent('message', { origin: etherpadOrigin, data: { name: 'ep_resize', data: { height: 900 } } }));
    fixture.detectChanges();
    expect(iframe.style.height).toBe('900px');
  });

  it('should ignore ep_resize message from untrusted origin', () => {
    window.dispatchEvent(new MessageEvent('message', { origin: 'https://evil.example', data: { name: 'ep_resize', data: { height: 900 } } }));
    fixture.detectChanges();
    expect(iframe.style.height).not.toBe('900px');
  });

  it('should not update width when new width is not greater than minWidth (800)', () => {
    window.dispatchEvent(new MessageEvent('message', { origin: etherpadOrigin, data: { name: 'ep_resize', data: { width: 400, height: 600 } } }));
    fixture.detectChanges();
    expect(iframe.width).toBe('800');
  });

  it('should not update height when new height is not greater than minHeight (600)', () => {
    window.dispatchEvent(new MessageEvent('message', { origin: etherpadOrigin, data: { name: 'ep_resize', data: { width: 800, height: 200 } } }));
    fixture.detectChanges();
    expect(iframe.height).toBe('600');
  });

  it('should ignore message with no data', () => {
    expect(() => {
      window.dispatchEvent(new MessageEvent('message', { origin: etherpadOrigin, data: null }));
    }).not.toThrow();
  });

  it('should emit restoreRevision on valid ep_restore_revision from etherpad origin (#112)', () => {
    window.dispatchEvent(new MessageEvent('message', {
      origin: etherpadOrigin,
      data: { name: 'ep_restore_revision', data: { rev: 4 } }
    }));
    fixture.detectChanges();
    expect(fixture.componentInstance.restoredRev()).toBe(4);
  });

  it('should ignore ep_restore_revision from untrusted origin or invalid rev (#112)', () => {
    window.dispatchEvent(new MessageEvent('message', {
      origin: 'https://evil.example',
      data: { name: 'ep_restore_revision', data: { rev: 2 } }
    }));
    window.dispatchEvent(new MessageEvent('message', {
      origin: etherpadOrigin,
      data: { name: 'ep_restore_revision', data: { rev: -1 } }
    }));
    fixture.detectChanges();
    expect(fixture.componentInstance.restoredRev()).toBeNull();
  });
});
