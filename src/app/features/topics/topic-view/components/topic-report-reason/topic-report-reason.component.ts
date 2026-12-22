import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { UpperCasePipe } from '@angular/common';

import { DIALOG_DATA } from '../../../../../shared/dialog/dialog-tokens';
import { DialogCloseDirective } from '../../../../../shared/dialog/dialog-ref';
import { IconComponent } from '../../../../../shared/components/icon/icon.component';

export interface TopicReportReasonData {
  report: {
    type?: string | null;
    text?: string | null;
    moderatedReasonText?: string | null;
    moderatedReasonType?: string | null;
  };
}

@Component({
  selector: 'app-topic-report-reason',
  standalone: true,
  imports: [TranslatePipe, IconComponent, DialogCloseDirective, UpperCasePipe],
  templateUrl: './topic-report-reason.component.html',
  styleUrls: ['./topic-report-reason.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TopicReportReasonComponent {
  public data = inject<TopicReportReasonData>(DIALOG_DATA);

  get isModerated(): boolean {
    return !!this.data.report?.moderatedReasonType;
  }

  get reasonType(): string | null {
    return this.data.report?.moderatedReasonType || this.data.report?.type || null;
  }

  get reasonText(): string {
    return this.data.report?.moderatedReasonText || this.data.report?.text || '';
  }
}
