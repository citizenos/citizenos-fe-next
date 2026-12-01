import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AddIdeasToFolderComponent } from './add-ideas-to-folder.component';
import { provideTranslateService } from '@ngx-translate/core';
import { TopicIdeationService } from '../../../../../core/services/topic-ideation.service';
import { DIALOG_DATA, DialogRef } from '../../../../../shared/dialog';
import { of } from 'rxjs';
import { vi, describe, it, expect, beforeEach, Mock } from 'vitest';
import { Component, Input } from '@angular/core';
import { IconComponent } from '../../../../../shared/components/icon/icon.component';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { Idea } from '../../../../../core/interfaces/idea';
import { IdeationFolder } from '../../../../../core/interfaces/ideation';

@Component({
  selector: 'cos-icon',
  standalone: true,
  template: ''
})
class MockIconComponent {
  @Input() name = '';
  @Input() size: number | string = 24;
}

describe('AddIdeasToFolderComponent', () => {
  let component: AddIdeasToFolderComponent;
  let fixture: ComponentFixture<AddIdeasToFolderComponent>;
  let mockIdeationService: {
    getIdeas: Mock;
    addIdeaToFolder: Mock;
    removeIdeaFromFolder: Mock;
  };
  let mockDialogRef: Partial<DialogRef>;
  let mockDialogData: { topicId: string; ideationId: string; folder: Partial<IdeationFolder> };

  beforeEach(async () => {
    mockIdeationService = {
      getIdeas: vi.fn(),
      addIdeaToFolder: vi.fn().mockReturnValue(of({})),
      removeIdeaFromFolder: vi.fn().mockReturnValue(of({}))
    };
    mockDialogRef = { close: vi.fn() };
    mockDialogData = {
      topicId: 'topic1',
      ideationId: 'ideation1',
      folder: { id: 'folder1', name: 'Test Folder' }
    };

    // First call: all ideas. Second call: folder ideas.
    mockIdeationService.getIdeas.mockReturnValueOnce(of({
      rows: [
        { id: 'idea1', statement: 'Idea 1', votes: { up: { count: 1 } } },
        { id: 'idea2', statement: 'Idea 2', votes: { up: { count: 2 } } }
      ],
      count: 2
    })).mockReturnValueOnce(of({
      rows: [{ id: 'idea1', statement: 'Idea 1', votes: { up: { count: 1 } } }],
      count: 1
    }));

    await TestBed.configureTestingModule({
      imports: [
        AddIdeasToFolderComponent, 
        NoopAnimationsModule
      ],
      providers: [
        provideTranslateService(),
        { provide: TopicIdeationService, useValue: mockIdeationService },
        { provide: DialogRef, useValue: mockDialogRef },
        { provide: DIALOG_DATA, useValue: mockDialogData }
      ]
    })
    .overrideComponent(AddIdeasToFolderComponent, {
        remove: { imports: [IconComponent] },
        add: { imports: [MockIconComponent] }
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddIdeasToFolderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load ideas and current folder assignments', () => {
    expect(component.ideas().length).toBe(2);
    expect(component.selectedIdeaIds().has('idea1')).toBe(true);
    expect(component.selectedIdeaIds().has('idea2')).toBe(false);
  });

  it('should add new ideas to folder', () => {
    component.toggleIdea({ id: 'idea2' } as Idea);
    component.addIdeas();
    expect(mockIdeationService.addIdeaToFolder).toHaveBeenCalledWith(
      expect.anything(),
      ['idea2']
    );
    expect(mockDialogRef.close).toHaveBeenCalledWith(true);
  });

  it('should remove ideas from folder', () => {
    component.toggleIdea({ id: 'idea1' } as Idea);
    component.addIdeas();
    expect(mockIdeationService.removeIdeaFromFolder).toHaveBeenCalled();
    expect(mockDialogRef.close).toHaveBeenCalledWith(true);
  });

  it('should close with false if no changes made', () => {
    component.addIdeas();
    expect(mockDialogRef.close).toHaveBeenCalledWith(false);
  });

  it('should handle combined add and remove ideas', () => {
    component.toggleIdea({ id: 'idea1' } as Idea);
    component.toggleIdea({ id: 'idea2' } as Idea);
    component.addIdeas();

    expect(mockIdeationService.addIdeaToFolder).toHaveBeenCalledWith(
      expect.anything(),
      ['idea2']
    );
    expect(mockIdeationService.removeIdeaFromFolder).toHaveBeenCalledWith({
      topicId: 'topic1',
      ideationId: 'ideation1',
      folderId: 'folder1',
      ideaId: 'idea1'
    });
    expect(mockDialogRef.close).toHaveBeenCalledWith(true);
  });

  it('should delegate createFolder to addIdeas', () => {
    const addIdeasSpy = vi.spyOn(component, 'addIdeas');
    component.createFolder();
    expect(addIdeasSpy).toHaveBeenCalled();
  });
});
