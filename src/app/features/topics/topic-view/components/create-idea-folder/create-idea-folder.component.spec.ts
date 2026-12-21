import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CreateIdeaFolderComponent } from './create-idea-folder.component';
import { provideTranslateService } from '@ngx-translate/core';
import { ReactiveFormsModule } from '@angular/forms';
import { TopicIdeationService } from '../../../../../core/services/topic-ideation.service';
import { DIALOG_DATA, DialogRef } from '../../../../../shared/dialog';
import { of, throwError } from 'rxjs';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { Component, Input } from '@angular/core';
import { By } from '@angular/platform-browser';
import { ButtonComponent } from '../../../../../shared/components/button/button.component';
import { IconComponent } from '../../../../../shared/components/icon/icon.component';
import { Idea } from '../../../../../core/interfaces/idea';

@Component({
  selector: 'cos-icon',
  standalone: true,
  template: ''
})
class MockIconComponent {
  @Input() name = '';
  @Input() size: number | string = 24;
}

describe('CreateIdeaFolderComponent', () => {
  let component: CreateIdeaFolderComponent;
  let fixture: ComponentFixture<CreateIdeaFolderComponent>;
  let mockIdeationService: {
    getIdeas: ReturnType<typeof vi.fn>;
    createFolder: ReturnType<typeof vi.fn>;
    addIdeaToFolder: ReturnType<typeof vi.fn>;
  };
  let mockDialogRef: Partial<DialogRef<unknown>>;
  let mockDialogData: { topicId: string; ideationId: string };

  beforeEach(async () => {
    mockIdeationService = {
      getIdeas: vi.fn().mockReturnValue(of({ rows: [{ id: 'idea1', statement: 'Idea 1', votes: { up: { count: 5 } } }], count: 1 })),
      createFolder: vi.fn().mockReturnValue(of({ id: 'folder1', name: 'Test Folder' })),
      addIdeaToFolder: vi.fn().mockReturnValue(of({}))
    };
    mockDialogRef = { close: vi.fn() };
    mockDialogData = { topicId: 'topic1', ideationId: 'ideation1' };

    await TestBed.configureTestingModule({
      imports: [
        CreateIdeaFolderComponent,
        ReactiveFormsModule
      ],
      providers: [
        provideTranslateService(),
        { provide: TopicIdeationService, useValue: mockIdeationService },
        { provide: DialogRef, useValue: mockDialogRef },
        { provide: DIALOG_DATA, useValue: mockDialogData }
      ]
    })
    .overrideComponent(CreateIdeaFolderComponent, {
        remove: { imports: [IconComponent] },
        add: { imports: [MockIconComponent] }
    })
    .compileComponents();

    fixture = TestBed.createComponent(CreateIdeaFolderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load ideas on init', () => {
    expect(mockIdeationService.getIdeas).toHaveBeenCalledWith({
      topicId: 'topic1',
      ideationId: 'ideation1',
      limit: 100
    });
    expect(component.ideas().length).toBe(1);
  });

  it('should validate form', () => {
    component.model.update(m => ({ ...m, name: '' }));
    fixture.detectChanges();
    TestBed.flushEffects();
    expect(component.form().invalid()).toBe(true);

    component.model.update(m => ({ ...m, name: 'My Folder' }));
    fixture.detectChanges();
    TestBed.flushEffects();
    expect(component.form().invalid()).toBe(false);
  });

  it('should toggle idea selection', () => {
    const idea = { id: 'idea1' } as Idea;
    component.toggleIdea(idea);
    expect(component.isIdeaSelected(idea)).toBe(true);
    expect(component.selectedIdeaIds().size).toBe(1);

    component.toggleIdea(idea);
    expect(component.isIdeaSelected(idea)).toBe(false);
    expect(component.selectedIdeaIds().size).toBe(0);
  });

  it('should toggle all ideas', () => {
    component.toggleAllIdeas();
    expect(component.allChecked()).toBe(true);
    expect(component.selectedIdeaIds().size).toBe(1);

    component.toggleAllIdeas();
    expect(component.allChecked()).toBe(false);
    expect(component.selectedIdeaIds().size).toBe(0);
  });

  it('should create folder and close dialog', () => {
    component.model.update(m => ({ ...m, name: 'New Folder' }));
    fixture.detectChanges();
    TestBed.flushEffects();
    component.createFolder();

    expect(mockIdeationService.createFolder).toHaveBeenCalledWith({
      topicId: 'topic1',
      ideationId: 'ideation1',
      name: 'New Folder'
    });
    expect(mockDialogRef.close).toHaveBeenCalled();
  });

  it('should create folder and add selected ideas', () => {
    component.model.update(m => ({ ...m, name: 'New Folder' }));
    fixture.detectChanges();
    TestBed.flushEffects();
    component.toggleAllIdeas();
    component.createFolder();

    expect(mockIdeationService.createFolder).toHaveBeenCalled();
    expect(mockIdeationService.addIdeaToFolder).toHaveBeenCalledWith({
      topicId: 'topic1',
      ideationId: 'ideation1',
      folderId: 'folder1'
    }, ['idea1']);
    expect(mockDialogRef.close).toHaveBeenCalled();
  });

  it('should handle creation error', () => {
    mockIdeationService.createFolder.mockReturnValue(throwError(() => new Error('Error')));
    component.model.update(m => ({ ...m, name: 'New Folder' }));
    fixture.detectChanges();
    TestBed.flushEffects();
    component.createFolder();

    expect(component.loading()).toBe(false);
    expect(mockDialogRef.close).not.toHaveBeenCalled();
  });

  it('should close dialog when cancel button (clicked) event is fired', () => {
    const buttons = fixture.debugElement.queryAll(By.directive(ButtonComponent));
    const cancelButton = buttons[0];
    cancelButton.triggerEventHandler('clicked', null);
    expect(mockDialogRef.close).toHaveBeenCalled();
  });

  it('should call createFolder when create button (clicked) event is fired', () => {
    const createSpy = vi.spyOn(component, 'createFolder');
    const buttons = fixture.debugElement.queryAll(By.directive(ButtonComponent));
    const createButton = buttons[1];
    createButton.triggerEventHandler('clicked', null);
    expect(createSpy).toHaveBeenCalled();
  });

  it('should start with no ideas selected and allChecked false', () => {
    expect(component.selectedIdeaIds().size).toBe(0);
    expect(component.allChecked()).toBe(false);
  });
});
