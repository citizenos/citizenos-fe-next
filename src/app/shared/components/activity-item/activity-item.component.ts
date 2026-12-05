import { IconComponent } from '../icon/icon.component';
import { Component, ChangeDetectionStrategy, inject, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { TranslateService } from '@ngx-translate/core';
import { ActivityService, ActivityGroup, ActivityItem } from '../../../core/services/activity.service';
import { ActivityFeedState } from '../../../core/state/activity-feed.state';
import { escapeTranslationValues, sanitizeHtml } from '../../../core/utils/sanitize-html';

@Component({
  selector: 'cos-activity-item',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, IconComponent],
  templateUrl: './activity-item.component.html',
  styleUrls: ['./activity-item.component.scss']
})
export class ActivityItemComponent {
  activityGroup = input.required<ActivityGroup>();

  private sanitizer = inject(DomSanitizer);
  private translate = inject(TranslateService);
  readonly activityService = inject(ActivityService);
  private feedState = inject(ActivityFeedState);

  get activity() { return this.activityGroup().values[0]; }
  get count() { return this.activityGroup().values.length; }

  translate_activity(activity: ActivityItem): SafeHtml {
    const safeValues = escapeTranslationValues(activity.values);
    return this.sanitizer.bypassSecurityTrustHtml(
      sanitizeHtml(this.translate.instant(activity.string ?? '', safeValues))
    );
  }

  translate_group(group: ActivityGroup): SafeHtml {
    const values = escapeTranslationValues({
      ...group.values[0].values,
      groupCount: group.values.length,
    });
    if (values && group.referer.indexOf('USERACTIVITYGROUP') === -1) {
      values['groupCount'] = (values['groupCount'] as number) - 1;
    }
    return this.sanitizer.bypassSecurityTrustHtml(
      sanitizeHtml(this.translate.instant(group.referer.split(':')[0], values))
    );
  }

  translate_version(activity: ActivityItem, type: 'previous' | 'new'): SafeHtml {
    const key = type === 'previous'
      ? 'ACTIVITY_FEED.ACTIVITY_PREVIOUS_VERSION'
      : 'ACTIVITY_FEED.ACTIVITY_NEW_VERSION';
    const prev = activity.values?.['previousValue'] ?? '';
    const next = activity.values?.['newValue'] ?? '';
    const safeValues = escapeTranslationValues({
      previousValue: prev.toString().slice(0, 200) + (prev.toString().length > 200 ? '...' : ''),
      newValue: next.toString().slice(0, 200) + (next.toString().length > 200 ? '...' : ''),
    });
    return this.sanitizer.bypassSecurityTrustHtml(
      sanitizeHtml(this.translate.instant(key, safeValues))
    );
  }

  redirect(activity: ActivityItem): void {
    this.activityService.handleActivityRedirect(activity);
    this.feedState.close();
  }
}
