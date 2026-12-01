import { vi, describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { signal } from '@angular/core';

import { TopicVoteSignComponent } from './topic-vote-sign.component';
import { DIALOG_DATA } from '../../../../../shared/dialog/dialog-tokens';
import { DialogRef } from '../../../../../shared/dialog/dialog-ref';
import { DialogService } from '../../../../../shared/dialog/dialog.service';
import { TopicVoteService } from '../../../../../core/services/topic-vote.service';
import { NotificationService } from '../../../../../core/services/notification.service';

const mockData = { topic: { id: 't1', voteId: 'v1' }, options: [{ id: 'o1', value: 'Yes', selected: true }] };
const mockDialogRef = { close: vi.fn() };
const mockDialogService = { open: vi.fn(() => ({ afterClosed: () => of(undefined) })) };
const mockTopicVoteService = { reloadVote: vi.fn(), loadVote$: of(null) };
const mockNotification = { notifications: signal([]), dismiss: vi.fn() };

describe('TopicVoteSignComponent', () => {
  let component: TopicVoteSignComponent;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        { provide: DIALOG_DATA, useValue: mockData },
        { provide: DialogRef, useValue: mockDialogRef },
        { provide: DialogService, useValue: mockDialogService },
        { provide: TopicVoteService, useValue: mockTopicVoteService }
      ]
    });
    component = TestBed.runInInjectionContext(() => new TopicVoteSignComponent());
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('doSignEsteId should close the current dialog', () => {
    component.doSignEsteId();
    expect(mockDialogRef.close).toHaveBeenCalled();
  });

  it('doSignEsteId should open the eID sign dialog', () => {
    component.doSignEsteId();
    expect(mockDialogService.open).toHaveBeenCalled();
  });

  it('doSignSmartId should close the current dialog', () => {
    component.doSignSmartId();
    expect(mockDialogRef.close).toHaveBeenCalled();
  });

  it('doSignSmartId should open the Smart-ID sign dialog', () => {
    component.doSignSmartId();
    expect(mockDialogService.open).toHaveBeenCalled();
  });

  it('doSignEsteId should reload vote after dialog closes', () => {
    component.doSignEsteId();
    expect(mockTopicVoteService.reloadVote).toHaveBeenCalled();
  });
});

describe('TopicVoteSignComponent (template)', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await TestBed.configureTestingModule({
      imports: [TopicVoteSignComponent],
      providers: [
        provideTranslateService(),
        { provide: DIALOG_DATA, useValue: mockData },
        { provide: DialogRef, useValue: mockDialogRef },
        { provide: DialogService, useValue: mockDialogService },
        { provide: TopicVoteService, useValue: mockTopicVoteService },
        { provide: NotificationService, useValue: mockNotification }
      ]
    }).compileComponents();
  });

  it('should render verbatim 40x40 brand SVGs for Est-ID and Smart-ID', () => {
    const fixture = TestBed.createComponent(TopicVoteSignComponent);
    fixture.detectChanges();

    const svgs = Array.from(fixture.nativeElement.querySelectorAll('.btn-sign svg')) as SVGElement[];
    expect(svgs.length).toBe(2);

    const estIdSvg = svgs[0];
    expect(estIdSvg.getAttribute('width')).toBe('40');
    expect(estIdSvg.getAttribute('height')).toBe('40');
    expect(estIdSvg.innerHTML).toContain('#006CBF');
    expect(estIdSvg.innerHTML).toContain('#F5762D');

    const smartIdSvg = svgs[1];
    expect(smartIdSvg.getAttribute('width')).toBe('40');
    expect(smartIdSvg.getAttribute('height')).toBe('40');
    expect(smartIdSvg.innerHTML).toContain('#00AFAA');
  });
});
