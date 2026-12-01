import { vi, describe, it, expect, beforeEach } from 'vitest';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, Component, Directive, Input } from '@angular/core';
import { provideTranslateService, TranslatePipe } from '@ngx-translate/core';
import { ConnectEidComponent } from './connect-eid.component';
import { DialogRef } from '../../../../shared/dialog/dialog-ref';

import { IconComponent } from '../../../../shared/components/icon/icon.component';

@Component({ selector: 'app-esteid', template: '', standalone: true })
class EstEidStub {}

@Component({ selector: 'cos-notifications', template: '', standalone: true })
class CosNotificationsStub {}

// eslint-disable-next-line @angular-eslint/directive-selector
@Directive({ selector: '[dialogClose]', standalone: true })
class DialogCloseStub {
  @Input() dialogClose: string | null = null;
}

function createFixture(): ComponentFixture<ConnectEidComponent> {
  TestBed.overrideComponent(ConnectEidComponent, {
    set: { imports: [EstEidStub, CosNotificationsStub, DialogCloseStub, IconComponent, TranslatePipe] },
  });
  TestBed.configureTestingModule({
    imports: [ConnectEidComponent],
    providers: [
      provideTranslateService(),
      { provide: DialogRef, useValue: { close: vi.fn() } }],
    schemas: [NO_ERRORS_SCHEMA],
  }).compileComponents();
  const fixture = TestBed.createComponent(ConnectEidComponent);
  fixture.detectChanges();
  return fixture;
}

describe('ConnectEidComponent', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.resetTestingModule();
  });

  it('renders without error', () => {
    const fixture = createFixture();
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('has a close button', () => {
    const fixture = createFixture();
    const btn = fixture.nativeElement.querySelector('.btn_dialog_close');
    expect(btn).toBeTruthy();
  });

  it('renders the esteid form', () => {
    const fixture = createFixture();
    const form = fixture.nativeElement.querySelector('app-esteid');
    expect(form).toBeTruthy();
  });
});
