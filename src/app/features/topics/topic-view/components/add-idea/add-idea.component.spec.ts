import { Router, ActivatedRoute } from "@angular/router";
import { UploadService } from "../../../../../core/services/upload.service";
import { UserStore } from "../../../../../core/state/user.store";
import { AuthDialogService } from '../../../../../core/services/auth-dialog.service';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { signal } from '@angular/core';
import { runInInjectionContext, EnvironmentInjector } from '@angular/core';
import { AddIdeaComponent } from './add-idea.component';
import { TopicIdeationService } from '../../../../../core/services/topic-ideation.service';
import { NotificationService } from '../../../../../core/services/notification.service';
import { DialogService } from '../../../../../shared/dialog';
import { AnonymousDialogComponent } from '../anonymous-dialog/anonymous-dialog.component';
import { CloseWithoutSavingDialogComponent } from '../close-without-saving-dialog/close-without-saving-dialog.component';
import { of, throwError } from 'rxjs';
import { provideTranslateService } from '@ngx-translate/core';
import { Topic } from '../../../../../core/interfaces/topic';
import { Ideation } from '../../../../../core/interfaces/ideation';
import { Idea, IdeaStatus } from '../../../../../core/interfaces/idea';

const mockTopic = { id: 't1', status: 'ideation', country: 'ee' } as Topic;
const mockIdeation = {
  id: 'i1',
  template: 'Template description',
  allowAnonymous: false,
  demographicsConfig: null
} as Ideation;

const mockCreatedIdea = { id: 'new-idea', status: IdeaStatus.published } as Idea;
const mockIdeationService = {
  createIdea: vi.fn().mockReturnValue(of(mockCreatedIdea)),
  updateIdea: vi.fn().mockReturnValue(of(mockCreatedIdea)),
  deleteIdea: vi.fn().mockReturnValue(of({})),
  hasIdeationEnded: vi.fn().mockReturnValue(false),
};
const mockNotification = {
  addError: vi.fn(),
  success: vi.fn(),
  show: vi.fn(),
  error: vi.fn(),
};
const mockAuthDialog = {
  openLogin: vi.fn().mockReturnValue({
    afterClosed: () => of(true),
    close: vi.fn(),
  }),
};
const mockDialogService = {
  open: vi.fn().mockReturnValue({
    afterClosed: () => of(true),
    close: vi.fn(),
  }),
};
const mockRouter = {
  navigate: vi.fn(),
  url: '/topics/t1',
};

describe('AddIdeaComponent', () => {
  let injector: EnvironmentInjector;

  beforeEach(() => {
    vi.clearAllMocks();
    mockIdeationService.createIdea.mockReturnValue(of(mockCreatedIdea));
    mockIdeationService.updateIdea.mockReturnValue(of(mockCreatedIdea));
    mockIdeationService.hasIdeationEnded.mockReturnValue(false);
    mockDialogService.open.mockReturnValue({
      afterClosed: () => of(true),
      close: vi.fn(),
    });
    TestBed.configureTestingModule({
      imports: [],
      providers: [
        provideTranslateService(),
        { provide: TopicIdeationService, useValue: mockIdeationService },
        { provide: NotificationService, useValue: mockNotification },
        { provide: UploadService, useValue: { upload: vi.fn() } },
        { provide: UserStore, useValue: { user: vi.fn(), isAuthenticated: vi.fn().mockReturnValue(false) } },
        { provide: Router, useValue: mockRouter },
        { provide: ActivatedRoute, useValue: {} },
        { provide: AuthDialogService, useValue: mockAuthDialog },
        { provide: DialogService, useValue: mockDialogService }],
    });
    injector = TestBed.inject(EnvironmentInjector);
  });

  function makeComp(ideationOverride?: Partial<Ideation>, topicOverride?: Partial<Topic>) {
    return runInInjectionContext(injector, () => {
      const comp = new AddIdeaComponent();
      (comp as unknown as { topic: unknown }).topic = signal({ ...mockTopic, ...topicOverride });
      (comp as unknown as { ideation: unknown }).ideation = signal({ ...mockIdeation, ...ideationOverride });
      comp.ngOnInit();
      return comp;
    });
  }

  it('should instantiate', () => {
    expect(makeComp()).toBeTruthy();
  });

  it('statement and description start empty', () => {
    const comp = makeComp();
    expect(comp.ideaForm.get('statement')?.value).toBe('');
    expect(comp.ideaForm.get('description')?.value).toBe('');
  });

  describe('Form Initialization on isOpen changes', () => {
    it('initializes description to ideation template when isOpen changes to true', () => {
      const comp = makeComp({ template: 'Custom idea template' });
      expect(comp.description()).toBe('');
      
      comp.isOpen.set(true);
      TestBed.flushEffects();

      expect(comp.description()).toBe('Custom idea template');
      expect(comp.ideaForm.get('description')?.value).toBe('Custom idea template');
    });

    it('openAddIdea opens login dialog when unauthenticated and opens form on login', async () => {
      const comp = makeComp({ template: 'Login template' });
      await comp.openAddIdea();
      expect(mockAuthDialog.openLogin).toHaveBeenCalledWith(window.location.href);
      expect(comp.isOpen()).toBe(true);
      expect(comp.description()).toBe('Login template');
    });

    it('openAddIdea opens form directly when authenticated', () => {
      const userStore = TestBed.inject(UserStore);
      (userStore.isAuthenticated as unknown as ReturnType<typeof vi.fn>).mockReturnValue(true);
      const comp = makeComp({ template: 'Auth template' });
      comp.openAddIdea();
      expect(mockAuthDialog.openLogin).not.toHaveBeenCalled();
      expect(comp.isOpen()).toBe(true);
      expect(comp.description()).toBe('Auth template');
    });

    it('does not overwrite existing description with template on isOpen if user already entered text', () => {
      const comp = makeComp({ template: 'Default template' });
      comp.ideaForm.patchValue({ description: 'My existing user description' });
      comp.description.set('My existing user description');

      comp.isOpen.set(true);
      TestBed.flushEffects();

      expect(comp.description()).toBe('My existing user description');
      expect(comp.ideaForm.get('description')?.value).toBe('My existing user description');
    });

    it('openAddIdea does not open form when ideation has ended', () => {
      mockIdeationService.hasIdeationEnded.mockReturnValue(true);
      const comp = makeComp();
      comp.isOpen.set(false);
      comp.openAddIdea();
      expect(comp.hasIdeationEnded()).toBe(true);
      expect(comp.isOpen()).toBe(false);
    });

    it('hasIdeationEnded disabled state in template when ideation has ended', () => {
      if (typeof Range !== 'undefined') {
        Range.prototype.getBoundingClientRect = () => ({ width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0, x: 0, y: 0, toJSON: () => ({}) });
        Range.prototype.getClientRects = () => ({ length: 0, item: () => null } as unknown as DOMRectList);
      }
      mockIdeationService.hasIdeationEnded.mockReturnValue(true);
      const fixture = TestBed.createComponent(AddIdeaComponent);
      fixture.componentRef.setInput('topic', mockTopic);
      fixture.componentRef.setInput('ideation', mockIdeation);
      fixture.detectChanges();

      const footerBtn = fixture.nativeElement.querySelector('#create_idea_footer_menu cos-button');
      expect(footerBtn).toBeTruthy();
      expect(fixture.componentInstance.hasIdeationEnded()).toBe(true);

      const tabletBtn = fixture.nativeElement.querySelector('#create_idea_tablet_btn button');
      expect(tabletBtn?.disabled).toBe(true);
    });
  });

  describe('Demographics Validation and Error Messages', () => {
    it('does not require demographics fields if allowAnonymous is false', () => {
      const comp = makeComp({
        allowAnonymous: false,
        demographicsConfig: {
          residence: { required: true, value: '' },
          gender: { required: true, value: '' },
          age: { required: true, value: '' },
        } as never,
      });

      comp.ideaForm.patchValue({
        statement: 'Valid statement',
        description: 'Valid description',
      });

      const isValid = comp.validateRequiredFieldsForPublish();
      expect(isValid).toBe(true);
      expect(comp.filtersData()['residence'].error).toBe(false);
      expect(comp.filtersData()['gender'].error).toBe(false);
    });

    it('validates required demographics when allowAnonymous is true', () => {
      const comp = makeComp({
        allowAnonymous: true,
        demographicsConfig: {
          residence: { required: true, value: '' },
          gender: { required: true, value: '' },
          age: { required: true, value: '' },
        } as never,
      });

      comp.ideaForm.patchValue({
        statement: 'Valid statement',
        description: 'Valid description',
      });

      const isValid = comp.validateRequiredFieldsForPublish();
      expect(isValid).toBe(false);
      expect(comp.filtersData()['residence'].error).toBe(true);
      expect(comp.filtersData()['gender'].error).toBe(true);
      expect(comp.ideaForm.get('demographics_age')?.invalid).toBe(true);
    });

    it('clears error when setDemographicsValue or setFilterValue is called', () => {
      const comp = makeComp({
        allowAnonymous: true,
        demographicsConfig: {
          residence: { required: true, value: '' },
          gender: { required: true, value: '' },
        } as never,
      });

      comp.validateRequiredFieldsForPublish();
      expect(comp.filtersData()['residence'].error).toBe(true);
      expect(comp.filtersData()['gender'].error).toBe(true);

      comp.setDemographicsValue('residence', 'Tallinn');
      expect(comp.filtersData()['residence'].error).toBe(false);
      expect(comp.filtersData()['residence'].selectedValue).toBe('Tallinn');
      expect(comp.ideaForm.get('demographics_residence')?.value).toBe('Tallinn');

      comp.setFilterValue('gender', 'female');
      expect(comp.filtersData()['gender'].error).toBe(false);
      expect(comp.filtersData()['gender'].selectedValue).toBe('female');
      expect(comp.ideaForm.get('demographics_gender')?.value).toBe('female');
    });

    it('validates other demographic input when other is selected but text input is empty', () => {
      const comp = makeComp({
        allowAnonymous: true,
        demographicsConfig: {
          residence: { required: true, value: '' },
        } as never,
      });

      comp.ideaForm.patchValue({
        statement: 'Valid statement',
        description: 'Valid description',
      });

      comp.setDemographicsValue('residence', 'other');
      comp.ideaForm.get('demographics_residence')?.setValue('');

      const isValid = comp.validateRequiredFieldsForPublish();
      expect(isValid).toBe(false);
      expect(comp.ideaForm.get('demographics_residence')?.invalid).toBe(true);
    });

    it('does not write other into input control when other is selected and getDemographicValues returns other: <text>', () => {
      const comp = makeComp({
        allowAnonymous: true,
        demographicsConfig: {
          residence: { required: true, value: '' },
          gender: { required: true, value: '' },
        } as never,
      });

      // Select 'other' for residence
      comp.setDemographicsValue('residence', 'other');
      expect(comp.filtersData()['residence'].selectedValue).toBe('other');
      expect(comp.ideaForm.get('demographics_residence')?.value).toBe('');

      // User enters custom municipality
      comp.ideaForm.get('demographics_residence')?.setValue('Tartu vald');

      // Select 'other' for gender
      comp.setDemographicsValue('gender', 'other');
      expect(comp.filtersData()['gender'].selectedValue).toBe('other');
      expect(comp.ideaForm.get('demographics_gender')?.value).toBe('');

      // User enters custom gender
      comp.ideaForm.get('demographics_gender')?.setValue('non-binary');

      const values = comp.getDemographicValues();
      expect(values?.['residence']).toBe('other: Tartu vald');
      expect(values?.['gender']).toBe('other: non-binary');
    });

    it('formats full demographics payload with age, gender other, and residence other', () => {
      const comp = makeComp({
        allowAnonymous: true,
        demographicsConfig: {
          residence: { required: true, value: '' },
          gender: { required: true, value: '' },
          age: { required: true, value: '' },
        } as never,
      });

      comp.ideaForm.patchValue({
        statement: 'Solar-Powered Electric Transport',
        description: 'Transition municipal buses to electric.',
      });

      // Age input
      comp.ideaForm.get('demographics_age')?.setValue('38');

      // Select other for residence & enter text without pre-filled 'other'
      comp.setDemographicsValue('residence', 'other');
      expect(comp.ideaForm.get('demographics_residence')?.value).toBe('');
      comp.ideaForm.get('demographics_residence')?.setValue('Tartu suburb');

      // Select other for gender & enter text without pre-filled 'other'
      comp.setDemographicsValue('gender', 'other');
      expect(comp.ideaForm.get('demographics_gender')?.value).toBe('');
      comp.ideaForm.get('demographics_gender')?.setValue('Non-binary');

      const values = comp.getDemographicValues();
      expect(values).toEqual({
        age: '38',
        gender: 'other: Non-binary',
        residence: 'other: Tartu suburb',
      });
      expect(comp.validateRequiredFieldsForPublish()).toBe(true);
    });
  });

  describe('Confirmation Dialogs', () => {
    it('opens AnonymousDialogComponent when allowAnonymous is true and saves on confirmation', () => {
      const comp = makeComp({ allowAnonymous: true });
      comp.ideaForm.patchValue({
        statement: 'Anonymous statement',
        description: 'Anonymous description',
      });

      mockDialogService.open.mockReturnValue({
        afterClosed: () => of(true),
        close: vi.fn(),
      });

      comp.publishIdea();

      expect(mockDialogService.open).toHaveBeenCalledWith(AnonymousDialogComponent);
      expect(mockIdeationService.createIdea).toHaveBeenCalledWith(expect.objectContaining({
        statement: 'Anonymous statement',
        description: 'Anonymous description',
        status: IdeaStatus.published,
      }));
    });

    it('does not save when user cancels AnonymousDialogComponent', () => {
      const comp = makeComp({ allowAnonymous: true });
      comp.ideaForm.patchValue({
        statement: 'Anonymous statement',
        description: 'Anonymous description',
      });

      mockDialogService.open.mockReturnValue({
        afterClosed: () => of(false),
        close: vi.fn(),
      });

      comp.publishIdea();

      expect(mockDialogService.open).toHaveBeenCalledWith(AnonymousDialogComponent);
      expect(mockIdeationService.createIdea).not.toHaveBeenCalled();
    });

    it('saves directly without opening AnonymousDialogComponent when allowAnonymous is false', () => {
      const comp = makeComp({ allowAnonymous: false });
      comp.ideaForm.patchValue({
        statement: 'Normal statement',
        description: 'Normal description',
      });

      comp.publishIdea();

      expect(mockDialogService.open).not.toHaveBeenCalledWith(AnonymousDialogComponent);
      expect(mockIdeationService.createIdea).toHaveBeenCalled();
    });

    it('close() closes immediately without dialog when form has no changes', () => {
      const comp = makeComp({ template: 'Default template' });
      comp.isOpen.set(true);
      comp.description.set('Default template');
      comp.ideaForm.patchValue({ statement: '', description: 'Default template' });

      comp.close();

      expect(mockDialogService.open).not.toHaveBeenCalledWith(CloseWithoutSavingDialogComponent);
      expect(comp.isOpen()).toBe(false);
    });

    it('close() opens CloseWithoutSavingDialogComponent when statement has changes', () => {
      const comp = makeComp();
      comp.isOpen.set(true);
      comp.ideaForm.patchValue({ statement: 'Draft text' });

      mockDialogService.open.mockReturnValue({
        afterClosed: () => of(undefined), // User confirms Close
        close: vi.fn(),
      });

      comp.close();

      expect(mockDialogService.open).toHaveBeenCalledWith(CloseWithoutSavingDialogComponent);
      expect(comp.isOpen()).toBe(false);
      expect(comp.ideaForm.get('statement')?.value).toBe('');
    });

    it('close() keeps form open when user cancels CloseWithoutSavingDialogComponent', () => {
      const comp = makeComp();
      comp.isOpen.set(true);
      comp.ideaForm.patchValue({ statement: 'Draft text' });

      mockDialogService.open.mockReturnValue({
        afterClosed: () => of(true), // User clicks Back / Keep editing
        close: vi.fn(),
      });

      comp.close();

      expect(mockDialogService.open).toHaveBeenCalledWith(CloseWithoutSavingDialogComponent);
      expect(comp.isOpen()).toBe(true);
      expect(comp.ideaForm.get('statement')?.value).toBe('Draft text');
    });

    it('closeAddIdea delegates to close()', () => {
      const comp = makeComp();
      comp.isOpen.set(true);
      const closeSpy = vi.spyOn(comp, 'close');
      comp.closeAddIdea();
      expect(closeSpy).toHaveBeenCalled();
      expect(comp.isOpen()).toBe(false);
    });
  });

  describe('Saving, Form Closing, Notifications and Error Handling', () => {
    it('saveIdea calls updateIdea when autosavedIdea exists', () => {
      const comp = makeComp();
      comp.autosavedIdea.set({ id: 'draft-1', status: IdeaStatus.draft } as Idea);
      comp.ideaForm.patchValue({
        statement: 'Draft statement',
        description: 'Draft description',
      });

      comp.publishIdea();

      expect(mockIdeationService.updateIdea).toHaveBeenCalledWith(expect.objectContaining({
        ideaId: 'draft-1',
        statement: 'Draft statement',
        status: IdeaStatus.published,
      }));
    });

    it('deleteDraftIdea calls deleteIdea and resets form', () => {
      const comp = makeComp();
      comp.isOpen.set(true);
      const draft = { id: 'draft-to-delete' } as Idea;

      comp.deleteDraftIdea(draft);

      expect(mockIdeationService.deleteIdea).toHaveBeenCalledWith({
        topicId: 't1',
        ideationId: 'i1',
        ideaId: 'draft-to-delete',
      });
      expect(comp.isOpen()).toBe(false);
    });
    it('afterPost resets form, closes immediately, emits ideaAdded, and shows success notification', () => {
      const comp = makeComp();
      comp.isOpen.set(true);
      const emitSpy = vi.spyOn(comp.ideaAdded, 'emit');

      comp.afterPost(mockCreatedIdea);

      expect(comp.isOpen()).toBe(false);
      expect(comp.ideaForm.get('statement')?.value).toBe('');
      expect(emitSpy).toHaveBeenCalledWith(mockCreatedIdea);
      expect(mockNotification.show).toHaveBeenCalledWith('success', 'COMPONENTS.ADD_IDEA.MSG_SUCCESS');
      expect(mockRouter.navigate).toHaveBeenCalledWith(
        ['/', 'en', 'topics', 't1'],
        expect.objectContaining({ queryParams: { ideaId: 'new-idea' } })
      );
    });

    it('saveIdea displays error notification and resets isSubmitting on API error', () => {
      const comp = makeComp();
      mockIdeationService.createIdea.mockReturnValue(throwError(() => ({
        error: { status: { message: 'Failed to create idea' } },
      })));

      comp.ideaForm.patchValue({
        statement: 'Error statement',
        description: 'Error description',
      });

      comp.publishIdea();

      expect(mockNotification.error).toHaveBeenCalledWith('Failed to create idea');
      expect(comp.isSubmitting()).toBe(false);
      expect(comp.errors()).toBeTruthy();
    });

    it('getDemographicValues returns null when demographicsConfig is empty object', () => {
      const comp = makeComp({ allowAnonymous: true, demographicsConfig: {} });
      expect(comp.getDemographicValues()).toBeNull();
    });
  });

  describe('Template rendering for anonymous info and demographics', () => {
    it('renders tooltip inside #anonymous_info_wrap and demographics fields when allowAnonymous is true', () => {
      if (typeof Range !== 'undefined') {
        Range.prototype.getBoundingClientRect = () => ({ width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0, x: 0, y: 0, toJSON: () => ({}) });
        Range.prototype.getClientRects = () => ({ length: 0, item: () => null } as unknown as DOMRectList);
      }

      const fixture = TestBed.createComponent(AddIdeaComponent);
      fixture.componentRef.setInput('topic', mockTopic);
      fixture.componentRef.setInput('ideation', {
        ...mockIdeation,
        allowAnonymous: true,
        demographicsConfig: {
          age: { required: true },
          gender: { required: true },
          residence: { required: true }
        }
      });
      TestBed.flushEffects();
      fixture.detectChanges();

      const anonWrap = fixture.nativeElement.querySelector('#anonymous_info_wrap');
      expect(anonWrap).toBeTruthy();
      expect(anonWrap.querySelector('cos-tooltip')).toBeTruthy();

      const demographicsSection = fixture.nativeElement.querySelector('.anonymous_info.demographics_section');
      expect(demographicsSection).toBeTruthy();
      expect(demographicsSection.querySelector('#demographics_age')).toBeTruthy();
    });
  });
});
