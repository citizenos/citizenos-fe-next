import { vi } from 'vitest';
import { BehaviorSubject } from 'rxjs';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TopicStateItemsComponent } from './topic-state-items.component';
import { TopicService } from '../../../../../core/services/topic.service';
import { TopicIdeationService } from '../../../../../core/services/topic-ideation.service';
import { TopicArgumentService } from '../../../../../core/services/topic-argument.service';
import { TopicVoteService } from '../../../../../core/services/topic-vote.service';
import { UserStore } from '../../../../../core/state/user.store';
import { provideTranslateService } from '@ngx-translate/core';

import { HttpClientTestingModule } from '@angular/common/http/testing';
import { IconComponent } from '../../../../../shared/components/icon/icon.component';
import { DomainIconComponent } from '../../../../../shared/components/domain-icon/domain-icon.component';
import { Component, Input } from '@angular/core';
import { Topic } from '../../../../../core/interfaces/topic';
import { Vote } from '../../../../../core/interfaces/vote';

@Component({ selector: 'cos-icon', standalone: true, template: '' })
class MockIconComponent { @Input() name = ''; @Input() size = 24; }
@Component({ selector: 'cos-domain-icon', standalone: true, template: '' })
class MockDomainIconComponent {
  @Input() type = '';
  @Input() size = 40;
}


describe('TopicStateItemsComponent', () => {
  let component: TopicStateItemsComponent;
  let fixture: ComponentFixture<TopicStateItemsComponent>;

  const mockUserStore = {
    isAuthenticated: () => true
  };

  const mockTopicService = {
    STATUSES: {
      draft: 'draft',
      ideation: 'ideation',
      inProgress: 'inProgress',
      voting: 'voting',
      followUp: 'followUp',
      closed: 'closed'
    },
    LEVELS: {
      admin: 'admin'
    },
    canUpdate: () => true
  };

  const mockTopicIdeationService = {
    hasIdeationEndedExpired: () => false
  };

  const mockTopicVoteService = {
    hasVoteEndedExpired: () => false
  };

  const mockTopicArgumentService = {
    count: new BehaviorSubject({
      total: 10,
      pro: 4,
      con: 3,
      poi: 2,
      reply: 1
    })
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        TopicStateItemsComponent, 
        HttpClientTestingModule,
        MockIconComponent,
        MockDomainIconComponent
      ],
      providers: [
        provideTranslateService(),
        { provide: UserStore, useValue: mockUserStore },
        { provide: TopicService, useValue: mockTopicService },
        { provide: TopicIdeationService, useValue: mockTopicIdeationService },
        { provide: TopicVoteService, useValue: mockTopicVoteService },
        { provide: TopicArgumentService, useValue: mockTopicArgumentService }
      ]
    })
    .overrideComponent(TopicStateItemsComponent, {
      remove: { imports: [IconComponent, DomainIconComponent] },
      add: { imports: [MockIconComponent, MockDomainIconComponent] }
    })
    .compileComponents();

    fixture = TestBed.createComponent(TopicStateItemsComponent);
    component = fixture.componentInstance;
    
    component.topic.set({
      id: '123', status: 'inProgress', permission: { level: 'admin' },
      discussionId: '456', voteId: '789',
      title: null, intro: null, description: '', visibility: 'public', hashtag: null,
      join: { token: '', level: '' }, categories: [], endsAt: null, createdAt: '',
      updatedAt: '', sourcePartnerId: null, sourcePartnerObjectId: null, creator: { id: '', name: '' },
      lastActivity: null, country: null, language: null,
      members: { users: { count: 1 }, groups: { count: 0 } },
      comments: null, padUrl: '', imageUrl: null, authors: []
    } as Topic);
    
    component.ideation.set(null);
    component.vote.set({
      votersCount: 42
    } as unknown as Vote);
    component.eventCount.set(5);
    
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should emit navigateTab on state item click', () => {
    vi.spyOn(component.navigateTab, 'emit');
    const compiled = fixture.nativeElement as HTMLElement;
    const voteItem = compiled.querySelector('.state_item.vote') as HTMLElement;
    
    expect(voteItem).toBeTruthy();
    voteItem.click();
    
    expect(component.navigateTab.emit).toHaveBeenCalledWith('voting');
  });

  it('should calculate argument percentages correctly based on pro + con', () => {
    // 4 pro out of (4 pro + 3 con = 7)
    expect(component.getArgumentPercentage(4)).toBeCloseTo((4 / 7) * 100);
  });

  it('should render empty discussion state and emit startDiscussion on click when status is ideation and count is 0', () => {
    vi.spyOn(component.startDiscussion, 'emit');
    component.topic.set({
      ...component.topic(),
      status: 'ideation',
      discussionId: null
    } as Topic);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const discItem = compiled.querySelector('.state_item.discussion') as HTMLElement;
    expect(discItem).toBeTruthy();
    expect(discItem.classList.contains('empty')).toBe(true);

    discItem.click();
    expect(component.startDiscussion.emit).toHaveBeenCalledWith(component.topic());
  });
});
