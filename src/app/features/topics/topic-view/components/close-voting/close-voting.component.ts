import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe, TranslateDirective } from '@ngx-translate/core';
import { DIALOG_DATA } from '../../../../../shared/dialog/dialog-tokens';
import { DialogCloseDirective, DialogRef } from '../../../../../shared/dialog/dialog-ref';
import { Topic } from '../../../../../core/interfaces/topic';
import { IconComponent } from '../../../../../shared/components/icon/icon.component';

@Component({
  selector: 'app-close-voting',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, TranslateDirective, DialogCloseDirective, IconComponent],
  templateUrl: './close-voting.component.html'
})
export class CloseVotingComponent {
  data = inject<{ topic: Topic }>(DIALOG_DATA);
  dialogRef = inject(DialogRef);
}
