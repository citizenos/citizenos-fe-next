import { Component, input, output, inject, ChangeDetectionStrategy, computed, model, signal } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { RouterLink } from '@angular/router';
import { TopicService } from '../../../../../core/services/topic.service';
import { Topic, TopicAttachment, TopicGroup } from '../../../../../core/interfaces/topic';
import { UserStore } from '../../../../../core/state/user.store';
import { IconComponent } from '../../../../../shared/components/icon/icon.component';
import { DatePipe } from '@angular/common';
import { CosDropdownDirective } from '../../../../../shared/directives/cos-dropdown.directive';

@Component({
  selector: 'app-topic-info-sidebar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, RouterLink, IconComponent, DatePipe, CosDropdownDirective],
  templateUrl: './topic-info-sidebar.component.html',
  styleUrls: ['./topic-info-sidebar.component.scss']
})
export class TopicInfoSidebarComponent {
  topic = model.required<Topic>();
  attachments = model<TopicAttachment[]>([]);
  groups = model<TopicGroup[]>([]);
  previewMode = input<boolean>(false);
  appTopicNotificationSettings = model<() => void>();

  toggleFavourite = output<Topic>();
  leaveTopic = output<Topic>();
  inviteEditors = output<Topic>();
  duplicateTopic = output<Topic>();
  addGroupsDialog = output<Topic>();
  closeTopic = output<Topic>();
  deleteTopic = output<Topic>();
  downloadAttachment = output<TopicAttachment>();

  topicService = inject(TopicService);
  userStore = inject(UserStore);
  private translate = inject(TranslateService);

  showAttachments = signal(false);
  showGroups = signal(false);
  showCategories = signal(false);
  manageOpen = signal(false);
  lang = computed(() => this.translate.currentLang() || 'en');

  isLoggedIn = computed(() => this.userStore.isAuthenticated());

  onDownloadAttachment(event: Event, attachment: TopicAttachment) {
    event.preventDefault();
    this.downloadAttachment.emit(attachment);
  }
}
