import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { UserStore } from '../../state/user.store';
import { AuthDialogService } from '../../services/auth-dialog.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-not-found',
  standalone: true,
  imports: [TranslatePipe],
  templateUrl: './page-not-found.component.html',
  styleUrl: './page-not-found.component.scss'
})
export class PageNotFoundComponent {
  private readonly userStore = inject(UserStore);
  private readonly authDialog = inject(AuthDialogService);

  loggedIn(): boolean {
    return this.userStore.isAuthenticated();
  }

  doShowLogin(): void {
    this.authDialog.openLogin();
  }
}
