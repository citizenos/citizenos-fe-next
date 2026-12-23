import { IconComponent } from '../../../shared/components/icon/icon.component';
import { Component, inject, signal, OnInit, ElementRef, ViewChild, ChangeDetectionStrategy, DestroyRef } from '@angular/core';
import { KeyValuePipe, UpperCasePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { form, FormRoot, FormField, required, maxLength, email } from '@angular/forms/signals';
import { TranslatePipe, TranslateDirective, TranslateService } from '@ngx-translate/core';
import { UserStore } from '../../../core/state/user.store';
import { ConfigStore } from '../../../core/state/config.store';
import { UserService } from '../../../core/services/user.service';
import { NotificationService } from '../../../core/services/notification.service';
import { TopicNotificationService } from '../../../core/services/topic-notification.service';
import { ToggleComponent } from '../../../shared/components/toggle/toggle.component';
import { DropdownComponent } from '../../../shared/components/dropdown/dropdown.component';
import { InputComponent } from '../../../shared/components/input/input.component';
import { TermsLinksComponent } from '../../../shared/components/terms-links/terms-links.component';
import { firstValueFrom, take } from 'rxjs';
import { ActivatedRoute, PRIMARY_OUTLET, Router, RouterLink } from '@angular/router';
import { DialogService } from '../../../shared/dialog/dialog.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { InitialsComponent } from '../../../shared/components/initials/initials.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { ImageEditorComponent } from '../../../shared/components/image-editor/image-editor.component';


type ProfileTab = 'profile' | 'notifications';

@Component({
  selector: 'app-profile',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    FormRoot,
    FormField,
    TranslatePipe,
    TranslateDirective,
    ToggleComponent,
    DropdownComponent,
    InputComponent,
    RouterLink,
    TermsLinksComponent,
    KeyValuePipe,
    UpperCasePipe,
    InitialsComponent,
    PaginationComponent,
    ImageEditorComponent,
    IconComponent
  ],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.scss'
})
export class ProfileComponent implements OnInit {
  @ViewChild('imageUpload') fileInput?: ElementRef;

  store = inject(UserStore);
  configStore = inject(ConfigStore);
  userService = inject(UserService);
  notification = inject(NotificationService);
  topicNotificationService = inject(TopicNotificationService);
  translate = inject(TranslateService);
  route = inject(ActivatedRoute);
  router = inject(Router);
  dialog = inject(DialogService);

  private destroyRef = inject(DestroyRef);
  notificationParams = this.topicNotificationService.params;

  activeTab = signal<ProfileTab>('profile');

  formModel = signal({
    name: '',
    email: '',
    company: '',
    language: '',
    password: '',
    newPassword: '',
    passwordConfirm: '',
    imageUrl: '',
    preferences: {
      showInSearch: false
    }
  });

  profileForm = form(this.formModel, (path) => {
    required(path.name);
    maxLength(path.name, 255);
    required(path.email);
    email(path.email);
    maxLength(path.email, 254);
    maxLength(path.company, 255);
    maxLength(path.password, 64);
    maxLength(path.newPassword, 64);
    maxLength(path.passwordConfirm, 64);
  });

  errors: { name?: string; company?: string; email?: string; password?: string; newPassword?: string; general?: string } = {};
  resetPasswordMode = signal<boolean>(false);
  topicSearch = signal<string>('');
  imageFile = signal<File | null>(null);
  uploadedImage = signal<File | null>(null);

  languages: Record<string, string> = {
    en: 'English',
    et: 'Eesti',
    ru: 'Русский'
  };

  ngOnInit() {

    // Initialize form with user data
    const user = this.store.user();
    if (user) {
      this.formModel.update(m => ({
        ...m,
        name: user.name,
        email: user.email || '',
        company: user.company || '',
        language: user.language,
        imageUrl: user.imageUrl || '',
        preferences: {
          showInSearch: user.preferences?.showInSearch || false
        }
      }));
    }

    // Handle tab fragments
    this.route.fragment.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(fragment => {
      if (fragment === 'notifications') {
        this.activeTab.set('notifications');
      } else {
        this.activeTab.set('profile');
      }
    });
  }

  selectTab(tab: ProfileTab) {
    this.router.navigate([], { fragment: tab });
  }

  async logout() {
    await this.store.logout();
    await this.router.navigate(['/', (this.translate.currentLang() || 'en')]);
  }

  toggleResetPassword() {
    this.resetPasswordMode.set(!this.resetPasswordMode());
  }

  async doUpdateProfile() {
    this.errors = {};
    if (this.profileForm().invalid()) return;

    const formVal = this.formModel();
    const params: Record<string, unknown> = {
      name: formVal.name,
      email: formVal.email,
      company: formVal.company,
      language: formVal.language,
      preferences: formVal.preferences,
      imageUrl: formVal.imageUrl
    };

    if (this.resetPasswordMode()) {
      if (formVal.newPassword !== formVal.passwordConfirm) {
        this.errors.newPassword = 'MODALS.PASSWORD_MISMATCH';
        return;
      }
      params['password'] = formVal.password;
      params['newPassword'] = formVal.newPassword;
    }

    const currentImageFile = this.imageFile();
    if (currentImageFile) {
      try {
        const res = await firstValueFrom(this.userService.uploadUserImage(currentImageFile)) as { link?: string; imageUrl?: string };
        const uploadedUrl = res?.link || res?.imageUrl;
        if (!uploadedUrl) {
          this.errors.general = 'ERRORS.GENERAL';
          return;
        }
        params['imageUrl'] = uploadedUrl;
        this.formModel.update(m => ({ ...m, imageUrl: uploadedUrl }));
      } catch (err) {
        console.error('Image upload failed', err);
        this.errors.general = 'ERRORS.GENERAL';
        return;
      }
    }

    const emailChanged = Boolean(formVal.email && formVal.email !== this.store.user()?.email);
    try {
      await this.store.updateProfile(params);
      if (emailChanged) {
        this.notification.info('MSG_INFO_CHECK_EMAIL_TO_VERIFY_YOUR_NEW_EMAIL_ADDRESS');
      } else {
        this.notification.success('MSG_SUCCESS_PUT_API_USERS_SELF');
      }
      this.resetPasswordMode.set(false);
      this.formModel.update(m => ({
        ...m,
        password: '',
        newPassword: '',
        passwordConfirm: ''
      }));
      this.imageFile.set(null);
      this.uploadedImage.set(null);
    } catch (err: unknown) {
      const error = err as { error?: { errors?: { name?: string; company?: string; email?: string; password?: string; newPassword?: string } } };
      this.errors = error.error?.errors || { general: 'ERRORS.GENERAL' };
    }
  }

  async doDeleteAccount() {
    const deleteDialog = this.dialog.open(ConfirmDialogComponent, {
      data: {
        level: 'delete',
        heading: 'MODALS.USER_DELETE_CONFIRM_HEADING',
        title: 'MODALS.USER_DELETE_CONFIRM_TXT_ARE_YOU_SURE',
        description: 'MODALS.USER_DELETE_CONFIRM_TXT_NO_UNDO',
        points: ['MODALS.USER_DELETE_CONFIRM_TXT_USER_DELETED', 'MODALS.USER_DELETE_CONFIRM_TXT_KEEP_DATA_ANONYMOUSLY'],
        confirmBtn: 'MODALS.USER_DELETE_CONFIRM_YES',
        closeBtn: 'MODALS.USER_DELETE_CONFIRM_NO'
      }
    });

    deleteDialog.afterClosed().subscribe(async (result) => {
      if (result === true) {
        try {
          await this.store.deleteAccount();
          this.router.navigate(['/']);
        } catch (err) {
          console.error('Failed to delete account', err);
        }
      }
    });
  }

  async setProfileLanguage(lang: string) {
    this.formModel.update(m => ({ ...m, language: lang }));
    this.configStore.setLanguage(lang);
    try {
      const parsedUrl = this.router.parseUrl(this.router.url);
      const outlet = parsedUrl.root?.children?.[PRIMARY_OUTLET];
      if (outlet?.segments?.length) {
        const segments = outlet.segments.map(s => s.path);
        segments[0] = lang;
        this.router.navigate(segments, {
          queryParams: parsedUrl.queryParams,
          fragment: parsedUrl.fragment || undefined,
          replaceUrl: true
        });
      }
    } catch {
      // ignore invalid router url in tests
    }
    try {
      await this.store.updateProfile({ language: lang });
    } catch (err) {
      console.error('Failed to update language', err);
    }
  }

  searchTopics() {
    this.topicNotificationService.setParam('search', this.topicSearch());
  }

  openTopicNotificationSettings(topic: { topicId: string }) {
    import('../../topics/topic-view/components/topic-notification-settings/topic-notification-settings.component').then(m => {
      const ref = this.dialog.open(m.TopicNotificationSettingsComponent, {
        data: { topicId: topic.topicId }
      });
      ref?.afterClosed?.().pipe(take(1)).subscribe((saved) => {
        if (saved) {
          this.topicNotificationService.reload?.();
        }
      });
    });
  }

  toggleTopicNotifications(topic: { topicId: string, allowNotifications: boolean }, nextValue?: boolean) {
    if (typeof nextValue === 'boolean') {
      topic.allowNotifications = nextValue;
    }
    if (!topic.allowNotifications) {
      const removeDialog = this.dialog.open(ConfirmDialogComponent, {
        data: {
          level: 'delete',
          heading: 'MODALS.REMOVE_TOPIC_NOTIFICATIONS_CONFIRM_TITLE',
          title: 'MODALS.REMOVE_TOPIC_NOTIFICATIONS_CONFIRM_ARE_YOU_SURE',
          confirmBtn: 'MODALS.REMOVE_TOPIC_NOTIFICATIONS_CONFIRM_YES',
          closeBtn: 'MODALS.REMOVE_TOPIC_NOTIFICATIONS_CONFIRM_NO'
        }
      });

      removeDialog.afterClosed().subscribe((result) => {
        if (result === true) {
          this.topicNotificationService.delete(topic.topicId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: () => {
              this.topicNotificationService.reload?.();
            },
            error: () => {
              topic.allowNotifications = true;
              this.notification.error('MSG_ERROR_50000');
            }
          });
        } else {
          topic.allowNotifications = true;
        }
      });
    } else {
      const defaultPreferences = {
        Topic: true,
        Discussion: true,
        DiscussionComment: true,
        TopicDiscussion: true,
        CommentVote: true,
        TopicReport: true,
        TopicVoteList: true,
        TopicEvent: true,
        Ideation: true,
        Idea: true,
        IdeaVote: true,
        TopicIdeation: true,
        IdeaComment: true,
        IdeaReport: true,
        CommentReport: true
      };
      this.topicNotificationService.update(topic.topicId, {
        allowNotifications: true,
        preferences: defaultPreferences
      }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          this.topicNotificationService.reload?.();
        },
        error: () => {
          topic.allowNotifications = false;
          this.notification.error('MSG_ERROR_50000');
        }
      });
    }
  }

  triggerUploadImage() {
    this.fileInput?.nativeElement.click();
  }

  fileUpload(event: Event) {
    const target = event.target as HTMLInputElement;
    const file = target.files?.[0];
    target.value = '';
    if (!file) return;
    const allowedTypes = ['image/jpeg', 'image/png'];
    const maxBytes = 5 * 1024 * 1024;
    if (!allowedTypes.includes(file.type) || file.size > maxBytes) {
      this.errors.general = 'ERRORS.GENERAL';
      return;
    }
    this.errors.general = undefined;
    this.uploadedImage.set(file);
  }

  updateUserImage(file: File) {
    this.imageFile.set(file);
  }

  async deleteUserImage() {
    if (this.fileInput) {
      this.fileInput.nativeElement.value = null;
    }
    this.formModel.update(m => ({ ...m, imageUrl: '' }));
    this.imageFile.set(null);
    this.uploadedImage.set(null);

    try {
      await this.store.updateProfile({ imageUrl: '' });
    } catch (err) {
      console.error('Failed to delete image', err);
    }
  }
}
