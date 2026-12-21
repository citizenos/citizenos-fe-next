import { ChangeDetectionStrategy, Component, inject, Input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { DIALOG_DATA, DialogCloseDirective } from '../../../../../shared/dialog';

@Component({
  selector: 'cos-anonymous-dialog',
  standalone: true,
  imports: [TranslatePipe, DialogCloseDirective],
  template: `
    <div id="anonymous_dialog" class="modals-base">
      <div class="modal-header">
        <div class="header-text">
          @if (type === 'draft') {
            {{ 'MODALS.TOPIC_IDEA_POSTING_DRAFT_ANONYMOUSLY' | translate }}
          } @else {
            {{ 'MODALS.TOPIC_IDEA_POSTING_ANONIMOUSLY' | translate }}
          }
        </div>
        <div dialogClose class="close-icon-container">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M7.72152 6.29537C7.3277 5.90154 6.68919 5.90154 6.29537 6.29537C5.90154 6.68919 5.90154 7.3277 6.29537 7.72153L10.5738 12L6.29541 16.2785C5.90159 16.6723 5.90159 17.3108 6.29541 17.7046C6.68923 18.0985 7.32774 18.0985 7.72156 17.7046L12 13.4262L16.2784 17.7046C16.6723 18.0985 17.3108 18.0985 17.7046 17.7046C18.0984 17.3108 18.0984 16.6723 17.7046 16.2785L13.4262 12L17.7046 7.72153C18.0985 7.3277 18.0985 6.68919 17.7046 6.29537C17.3108 5.90154 16.6723 5.90154 16.2785 6.29537L12 10.5739L7.72152 6.29537Z"
              fill="#2C3B47"
            />
          </svg>
        </div>
      </div>
      <div class="modal-content">
        <div class="info-content-container">
          <div class="icon-container">
            <!-- Colored circle with white icon - domain-like illustration exception for inline SVG -->
            <svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect width="40" height="40" rx="20" fill="#1168A8" />
              <path
                d="M23 11.5292C23 12.926 21.9255 14.0583 20.6 14.0583C19.2745 14.0583 18 12.926 18 11.5292C18 10.1323 19.2745 9 20.6 9C21.9255 9 23 10.1323 23 11.5292Z"
                fill="white"
              />
              <path
                d="M17.3359 16.5357L22.8319 15.8098L20.4295 27.7096C20.2591 28.5695 20.4991 29.0576 21.1591 29.0576C21.6247 29.0576 22.3255 28.8806 22.8055 28.4354L22.5943 29.4876C21.9055 30.3626 20.3863 31 19.0783 31C17.3911 31 16.6735 29.9327 17.1391 27.664L18.9103 18.8929C19.0639 18.1518 18.9247 17.8837 18.2191 17.7067L17.1391 17.4968L17.3359 16.5357Z"
                fill="white"
              />
            </svg>
          </div>
          <div class="text-container">
            @if (type === 'idea') {
              <div class="bold-text">
                {{ 'MODALS.TOPIC_IDEA_POSTING_ANONIMOUSLY_TEXT_1' | translate }}
              </div>
              <div class="light-text">
                {{ 'MODALS.TOPIC_IDEA_POSTING_ANONIMOUSLY_TEXT_2' | translate }}
              </div>
            } @else {
              <div class="bold-text">
                {{ 'MODALS.TOPIC_IDEA_POSTING_DRAFT_ANONIMOUSLY_TEXT_1' | translate }}
              </div>
              <div class="light-text">
                {{ 'MODALS.TOPIC_IDEA_POSTING_DRAFT_ANONIMOUSLY_TEXT_2' | translate }}
              </div>
            }
          </div>
        </div>
        <div class="footer-buttons-container">
          @if (type === 'draft') {
            <button type="button" class="btn_big_submit" [dialogClose]="true">
              {{ 'MODALS.TOPIC_IDEA_POSTING_DRAFT_ANONIMOUSLY_BTN_GOT_IT' | translate }}
            </button>
          } @else {
            <button type="button" class="btn_big_submit" [dialogClose]="true">
              {{ 'VIEWS.IDEATION_CREATE.NO_IDEAS_BTN_ADD' | translate }}
            </button>
            <button type="button" class="btn-clear" dialogClose>
              {{ 'VIEWS.IDEATION_CREATE.KEEP_EDITING' | translate }}
            </button>
          }
        </div>
      </div>
    </div>
  `,
  styles: [`
    .modals-base {
      padding: 0;
      width: 100%;
      max-width: min(600px, calc(100vw - 32px));
      box-sizing: border-box;
      overflow-x: hidden;
      background: white;
      border-radius: 4px;
    }

    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 24px 32px;
      border-bottom: 1px solid #e7e9eb;

      .header-text {
        font-size: 20px;
        font-weight: 700;
        color: #2c3b47;
      }

      .close-icon-container {
        cursor: pointer;
        color: #727c84;
        display: flex;
        align-items: center;
        justify-content: center;

        &:hover {
          color: #2c3b47;
        }
      }
    }

    .modal-content {
      padding: 32px;

      .info-content-container {
        display: flex;
        gap: 24px;
        margin-bottom: 32px;

        .icon-container {
          flex-shrink: 0;
        }

        .text-container {
          display: flex;
          flex-direction: column;
          gap: 16px;
          min-width: 0;
          overflow-wrap: anywhere;

          .bold-text {
            font-size: 16px;
            font-weight: 700;
            color: #2c3b47;
          }

          .light-text {
            font-size: 16px;
            color: #2c3b47;
          }
        }
      }

      .footer-buttons-container {
        display: flex;
        justify-content: flex-end;
        align-items: center;
        gap: 16px;

        .btn_big_submit {
          background-color: var(--color-primary, #1168a8);
          color: white;
          border: none;
          border-radius: 48px;
          padding: 12px 32px;
          font-weight: 600;
          font-size: 16px;
          cursor: pointer;
          min-width: 140px;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: background-color 0.2s ease-in-out;

          &:hover {
            background-color: var(--color-primary-hover, #0d5284);
          }
        }

        .btn-clear {
          background: none;
          border: none;
          cursor: pointer;
          color: #727c84;
          padding: 12px 24px;
          font-weight: 600;
          font-size: 14px;
          text-decoration: underline;

          &:hover {
            color: #2c3b47;
          }
        }
      }
    }

    @media (max-width: 600px) {
      .modal-header {
        padding: 16px 24px;
      }

      .modal-content {
        padding: 24px;

        .info-content-container {
          gap: 16px;
        }

        .footer-buttons-container {
          flex-direction: column;
          gap: 12px;
          width: 100%;

          .btn_big_submit,
          .btn-clear {
            width: 100%;
            text-align: center;
            justify-content: center;
          }
        }
      }
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnonymousDialogComponent {
  private data = inject<{ type?: 'idea' | 'draft' }>(DIALOG_DATA, { optional: true });

  /**
   * Type of dialog:
   * - 'idea': Standard anonymous idea posting info
   * - 'draft': Info when saving a draft anonymously
   */
  @Input()
  get type(): 'idea' | 'draft' {
    return this._type;
  }
  set type(value: 'idea' | 'draft') {
    this._type = value;
  }
  private _type: 'idea' | 'draft' = this.data?.type ?? 'idea';
}
