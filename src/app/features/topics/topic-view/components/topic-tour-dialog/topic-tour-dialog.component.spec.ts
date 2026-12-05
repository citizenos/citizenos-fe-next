import { vi, describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { TopicTourDialogComponent } from './topic-tour-dialog.component';
import { DialogRef } from '../../../../../shared/dialog/dialog-ref';

describe('TopicTourDialogComponent', () => {
  let component: TopicTourDialogComponent;
  let fixture: ComponentFixture<TopicTourDialogComponent>;
  const mockDialogRef = { close: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    await TestBed.configureTestingModule({
      imports: [TopicTourDialogComponent],
      providers: [provideTranslateService(), { provide: DialogRef, useValue: mockDialogRef }],
    })
      .overrideComponent(TopicTourDialogComponent, { set: { schemas: [NO_ERRORS_SCHEMA] } })
      .compileComponents();

    fixture = TestBed.createComponent(TopicTourDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => expect(component).toBeTruthy());

  it('should render the tour title', () => {
    const title = fixture.nativeElement.querySelector('#title');
    expect(title).toBeTruthy();
  });

  it('should render the tour description', () => {
    const desc = fixture.nativeElement.querySelector('.content');
    expect(desc).toBeTruthy();
  });

  it('should have a take-the-tour button that closes dialog with true', () => {
    const btn = fixture.nativeElement.querySelector('.btn_big_submit');
    expect(btn).toBeTruthy();
    btn.click();
    expect(mockDialogRef.close).toHaveBeenCalledWith(true);
  });

  it('should have a skip link that closes the dialog', () => {
    const skip = fixture.nativeElement.querySelector('.btn_link');
    expect(skip).toBeTruthy();
    skip.click();
    expect(mockDialogRef.close).toHaveBeenCalled();
  });
});
