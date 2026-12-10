import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { TopicPreviewComponent } from './topic-preview.component';
import { provideTranslateService } from '@ngx-translate/core';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { Topic } from '../../../core/interfaces/topic';

describe('TopicPreviewComponent', () => {
  let component: TopicPreviewComponent;
  let fixture: ComponentFixture<TopicPreviewComponent>;

  const mockTopic: Topic = {
    id: 'topic-1', title: 'Preview Topic', intro: 'Introduction text',
    description: '<html></html>', status: 'draft', visibility: 'public',
    hashtag: null, join: { token: '', level: '' },
    categories: ['education', 'science'], endsAt: null, createdAt: '', updatedAt: '',
    sourcePartnerId: null, sourcePartnerObjectId: null,
    permission: { level: 'admin' }, creator: { id: '', name: '' }, lastActivity: null,
    country: 'Estonia', language: 'Estonian',
    members: { users: { count: 1 }, groups: { count: 0 } },
    voteId: null, discussionId: null, comments: null, padUrl: '',
    imageUrl: 'https://example.com/image.jpg', authors: [],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideTranslateService()],
      imports: [TopicPreviewComponent],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(TopicPreviewComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    component.topic.set(mockTopic);
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  it('should display topic title', () => {
    component.topic.set(mockTopic);
    fixture.detectChanges();
    const title = fixture.nativeElement.querySelector('.main_heading');
    expect(title.textContent).toContain('Preview Topic');
  });

  it('should display intro', () => {
    component.topic.set(mockTopic);
    fixture.detectChanges();
    const intro = fixture.nativeElement.querySelector('.topic_intro');
    expect(intro.textContent).toContain('Introduction text');
  });

  it('should display image when imageUrl is set', () => {
    component.topic.set(mockTopic);
    fixture.detectChanges();
    const img = fixture.nativeElement.querySelector('.topic_image img');
    expect(img).toBeTruthy();
    expect(img.src).toContain('example.com/image.jpg');
  });

  it('should display VIEWS.TOPIC_CREATE.PREVIEW_INFO by default and when empty ideation/vote objects are passed', () => {
    component.topic.set(mockTopic);
    fixture.componentRef.setInput('ideation', {});
    fixture.componentRef.setInput('vote', {});
    fixture.detectChanges();
    const infoBar = fixture.nativeElement.querySelector('.info_bar span');
    expect(infoBar.textContent).toContain('VIEWS.TOPIC_CREATE.PREVIEW_INFO');
    expect(fixture.nativeElement.querySelector('.ideation_wrap')).toBeNull();
  });

  it('should display VIEWS.VOTE_CREATE.PREVIEW_INFO when vote has a question', () => {
    component.topic.set(mockTopic);
    fixture.componentRef.setInput('vote', { question: 'Vote question?', options: [] });
    fixture.detectChanges();
    const infoBar = fixture.nativeElement.querySelector('.info_bar span');
    expect(infoBar.textContent).toContain('VIEWS.VOTE_CREATE.PREVIEW_INFO');
  });

  it('should render full legacy ideation preview with action button, deadline, disabled add button, and description', () => {
    component.topic.set(mockTopic);
    fixture.componentRef.setInput('ideation', {
      question: 'What ideas do you have?',
      deadline: '2026-12-31T14:30:00.000Z'
    });
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.info_bar span')?.textContent).toContain('VIEWS.IDEATION_CREATE.PREVIEW_INFO');

    const ideationWrap = el.querySelector('.ideation_wrap');
    expect(ideationWrap).toBeTruthy();
    expect(ideationWrap?.querySelector('.ideation_header .question')?.textContent).toContain('What ideas do you have?');
    expect(ideationWrap?.querySelector('.ideation_header .setting_button')?.textContent).toContain('COMPONENTS.TOPIC_IDEATION.BTN_IDEATION_ACTIONS');
    expect(ideationWrap?.querySelector('.ideation_header .data_section .title')?.textContent).toContain('COMPONENTS.TOPIC_IDEATION.LBL_DEADLINE');
    expect(ideationWrap?.querySelector('.ideation_header .data_section .deadline .bold')?.textContent).toMatch(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}/);

    const addBtn = ideationWrap?.querySelector('.ideation_content .button cos-button button') as HTMLButtonElement | null;
    expect(addBtn).toBeTruthy();
    expect(addBtn?.disabled).toBe(true);
    expect(addBtn?.textContent).toContain('VIEWS.IDEATION_CREATE.NO_IDEAS_BTN_ADD');

    const contentText = ideationWrap?.querySelector('.ideation_content')?.textContent || '';
    expect(contentText).toContain('VIEWS.IDEATION_CREATE.NO_IDEAS_HEADING');
    expect(contentText).toContain('VIEWS.IDEATION_CREATE.NO_IDEAS_DESC_HEADING');
    expect(contentText).toContain('VIEWS.IDEATION_CREATE.NO_IDEAS_DESC_BEFORE');
    expect(contentText).toContain('VIEWS.IDEATION_CREATE.NO_IDEAS_DESC_AFTER');
  });
});
