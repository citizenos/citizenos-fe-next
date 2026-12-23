import { vi, describe, it, expect, beforeEach } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { StepTopicInfoComponent } from './step-topic-info.component';
import { Topic } from '../../../../../core/interfaces/topic';
import { TopicService } from '../../../../../core/services/topic.service';
import { DialogService } from '../../../../../shared/dialog';

describe('StepTopicInfoComponent (business logic)', () => {
  let component: StepTopicInfoComponent;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideTranslateService()],
    });
    component = TestBed.runInInjectionContext(() => new StepTopicInfoComponent());
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should emit topicUpdate on onUpdate', () => {
    const spy = vi.spyOn(component.topicUpdate, 'emit');
    component.onUpdate({ title: 'New' });
    expect(spy).toHaveBeenCalledWith({ title: 'New' });
  });

  it('should return title from signal', () => {
    vi.spyOn(component, 'topic').mockReturnValue({ title: 'Mock' } as unknown as Topic);
    expect(component.topic().title).toBe('Mock');
  });

  it('should open blocks reactively when existing topic data loads asynchronously', () => {
    const topicSignal = signal<Partial<Topic>>({
      title: '',
      description: '<html><head></head><body></body></html>',
    });
    vi.spyOn(component, 'topic').mockImplementation(() => topicSignal());

    TestBed.flushEffects();
    expect(component.block().title).toBe(false);
    expect(component.block().description).toBe(false);

    topicSignal.set({
      title: 'Existing Topic Title',
      intro: 'Existing intro',
      description: '<html><body><h1>Existing Topic Title</h1><p>Existing content</p></body></html>',
      padUrl: 'https://etherpad.test/p/11111111-2222-3333-4444-555555555555?jwt=abc',
    });

    TestBed.flushEffects();
    expect(component.block().title).toBe(true);
    expect(component.block().intro).toBe(true);
    expect(component.block().description).toBe(true);
  });

  it('should refresh padUrl when opening collapsed description without padUrl (#316)', () => {
    const topicServiceMock = {
      get: vi.fn().mockReturnValue(of({ id: 't-1', padUrl: 'https://etherpad.test/p/t-1?jwt=fresh' })),
      revert: vi.fn().mockReturnValue(of({}))
    };
    const dialogMock = { open: vi.fn().mockReturnValue({ afterClosed: () => of(true) }) };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        { provide: TopicService, useValue: topicServiceMock },
        { provide: DialogService, useValue: dialogMock }
      ]
    });
    const inst = TestBed.runInInjectionContext(() => new StepTopicInfoComponent());
    vi.spyOn(inst, 'topic').mockReturnValue({ id: 't-1', description: '' } as unknown as Topic);
    const openedSpy = vi.spyOn(inst.descriptionOpened, 'emit');
    const refreshedSpy = vi.spyOn(inst.padRefreshed, 'emit');

    inst.toggleBlock('description');

    expect(openedSpy).toHaveBeenCalled();
    expect(topicServiceMock.get).toHaveBeenCalledWith('t-1');
    expect(refreshedSpy).toHaveBeenCalledWith('https://etherpad.test/p/t-1?jwt=fresh');
  });

  it('should confirm and revert revision then refresh padUrl on onRestoreRevision (#112)', () => {
    const topicServiceMock = {
      get: vi.fn().mockReturnValue(of({ id: 't-1', padUrl: 'https://etherpad.test/p/t-1?jwt=new' })),
      revert: vi.fn().mockReturnValue(of({}))
    };
    const dialogMock = { open: vi.fn().mockReturnValue({ afterClosed: () => of(true) }) };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        { provide: TopicService, useValue: topicServiceMock },
        { provide: DialogService, useValue: dialogMock }
      ]
    });
    const inst = TestBed.runInInjectionContext(() => new StepTopicInfoComponent());
    vi.spyOn(inst, 'topic').mockReturnValue({ id: 't-1', padUrl: 'https://etherpad.test/p/t-1?jwt=old' } as unknown as Topic);
    const restoreSpy = vi.spyOn(inst.restoreRevision, 'emit');

    inst.onRestoreRevision(5);

    expect(dialogMock.open).toHaveBeenCalled();
    expect(topicServiceMock.revert).toHaveBeenCalledWith('t-1', 5);
    expect(topicServiceMock.get).toHaveBeenCalledWith('t-1');
    expect(restoreSpy).toHaveBeenCalledWith(5);
  });
});
