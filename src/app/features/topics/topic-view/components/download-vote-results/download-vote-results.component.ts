import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { TranslatePipe, TranslateDirective } from '@ngx-translate/core';
import { DialogCloseDirective, DialogRef } from '../../../../../shared/dialog/dialog-ref';
import { IconComponent } from '../../../../../shared/components/icon/icon.component';
import { ButtonComponent } from '../../../../../shared/components/button/button.component';

@Component({
  selector: 'app-download-vote-results',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, TranslateDirective, DialogCloseDirective, IconComponent, ButtonComponent],
  templateUrl: './download-vote-results.component.html'
})
export class DownloadVoteResultsComponent {
  dialogRef = inject(DialogRef);
}
