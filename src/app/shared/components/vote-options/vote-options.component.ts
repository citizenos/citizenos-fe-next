import { Component, input, output, ChangeDetectionStrategy } from '@angular/core';
import { NgClass, UpperCasePipe } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';
import { VoteOption } from '../../../core/interfaces/vote';
import { IconComponent } from '../icon/icon.component';
import { ButtonComponent } from '../button/button.component';

@Component({
  selector: 'cos-vote-options',
  standalone: true,
  imports: [NgClass, UpperCasePipe, TranslatePipe, IconComponent, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './vote-options.component.html',
  styleUrls: ['./vote-options.component.scss']
})
export class VoteOptionsComponent {
  options = input.required<VoteOption[]>();
  maxChoices = input<number>(1);
  disabled = input<boolean>(false);
  canVote = input<boolean>(true);
  isPreview = input<boolean>(false);
  showLockIcon = input<boolean>(false);
  selectionChange = output<VoteOption>();
  viewIdea = output<VoteOption>();

  isSelected(opt: VoteOption): boolean {
    return !!opt.selected;
  }

  onOptionClick(event: Event, opt: VoteOption) {
    event.preventDefault();
    this.toggleOption(opt);
  }

  toggleOption(opt: VoteOption) {
    if (!this.disabled() && this.canVote()) {
      this.selectionChange.emit(opt);
    }
  }
}
