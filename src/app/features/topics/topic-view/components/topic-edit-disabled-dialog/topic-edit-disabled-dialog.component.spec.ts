import { vi, describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { TopicEditDisabledDialogComponent } from './topic-edit-disabled-dialog.component';
import { DialogRef } from '../../../../../shared/dialog/dialog-ref';

describe('TopicEditDisabledDialogComponent', () => {
  let component: TopicEditDisabledDialogComponent;
  let fixture: ComponentFixture<TopicEditDisabledDialogComponent>;
  const mockDialogRef = { close: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    await TestBed.configureTestingModule({
      imports: [TopicEditDisabledDialogComponent],
      providers: [provideTranslateService(), { provide: DialogRef, useValue: mockDialogRef }],
    })
      .overrideComponent(TopicEditDisabledDialogComponent, { set: { schemas: [NO_ERRORS_SCHEMA] } })
      .compileComponents();

    fixture = TestBed.createComponent(TopicEditDisabledDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => expect(component).toBeTruthy());

  it('should render the heading', () => {
    const heading = fixture.nativeElement.querySelector('.small_heading');
    expect(heading?.textContent).toContain('MODALS.TOPIC_EDIT_DISABLED_HEADING');
  });

  it('should render the description', () => {
    const desc = fixture.nativeElement.querySelector('.delete_info_text');
    expect(desc?.textContent).toContain('MODALS.TOPIC_EDIT_DISABLED_DESCRIPTION');
  });

  it('should have a close button with dialogClose attribute', () => {
    const btn = fixture.nativeElement.querySelector('button[dialogClose]');
    expect(btn).toBeTruthy();
  });

  it('close button should call dialogRef.close when clicked', () => {
    const btn = fixture.nativeElement.querySelector('button[dialogClose]') as HTMLElement;
    btn.click();
    expect(mockDialogRef.close).toHaveBeenCalled();
  });
});
