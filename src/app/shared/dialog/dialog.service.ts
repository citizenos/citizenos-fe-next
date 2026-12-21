import { Overlay, OverlayRef, ComponentType } from '@angular/cdk/overlay';
import { ConfigurableFocusTrapFactory } from '@angular/cdk/a11y';
import { ComponentPortal } from '@angular/cdk/portal';
import { inject, Service, Injector, DOCUMENT } from '@angular/core';
import { take } from 'rxjs';
import { DialogRef } from './dialog-ref';
import { DIALOG_DATA } from './dialog-tokens';

export interface DialogConfig<D = unknown> {
  data?: D;
  panelClass?: string | string[];
}

@Service()
export class DialogService {
  private overlay = inject(Overlay);
  private injector = inject(Injector);
  private focusTrapFactory = inject(ConfigurableFocusTrapFactory);
  private document = inject(DOCUMENT);

  private openDialogs: DialogRef<unknown>[] = [];

  open<T, R = unknown>(component: ComponentType<T>, config?: DialogConfig): DialogRef<T, R> {
    const previousScrollY = typeof window !== 'undefined' ? window.scrollY : 0;
    const previousActiveElement = this.document.activeElement as HTMLElement | null;

    const positionStrategy = this.overlay
      .position()
      .global()
      .centerHorizontally()
      .centerVertically();

    const panelClass = config?.panelClass
      ? (Array.isArray(config.panelClass) ? config.panelClass : [config.panelClass])
      : 'cos-dialog-panel';

    const overlayRef = this.overlay.create({
      positionStrategy,
      hasBackdrop: true,
      backdropClass: 'cos-dialog-backdrop',
      panelClass,
      scrollStrategy: this.overlay.scrollStrategies.block(),
    });

    overlayRef.overlayElement.setAttribute('role', 'dialog');
    overlayRef.overlayElement.setAttribute('aria-modal', 'true');

    const childInjector = Injector.create({
      parent: this.injector,
      providers: [
        { provide: DialogRef, useClass: DialogRef },
        { provide: DIALOG_DATA, useValue: config?.data ?? {} },
        { provide: OverlayRef, useValue: overlayRef },
      ],
    });

    const dialogRef = childInjector.get(DialogRef) as DialogRef<T, R>;
    dialogRef.setComponent(component as unknown as { name: string });

    const portal = new ComponentPortal(component, null, childInjector);
    overlayRef.attach(portal);
    this.openDialogs.push(dialogRef as DialogRef<unknown>);

    const focusTrap = this.focusTrapFactory.create(overlayRef.overlayElement);
    void focusTrap.focusInitialElementWhenReady();

    overlayRef.backdropClick().subscribe(() => dialogRef.close());
    overlayRef.keydownEvents().subscribe(event => {
      if (event.key === 'Escape') {
        dialogRef.close();
      }
    });

    dialogRef
      .afterClosed()
      .pipe(take(1))
      .subscribe(() => {
        focusTrap.destroy();
        const idx = this.openDialogs.indexOf(dialogRef as DialogRef<unknown>);
        if (idx >= 0) this.openDialogs.splice(idx, 1);
        if (previousActiveElement && previousActiveElement.isConnected && typeof previousActiveElement.focus === 'function') {
          previousActiveElement.focus();
        }
        setTimeout(() => {
          if (typeof window !== 'undefined') {
            window.scrollTo(0, previousScrollY);
          }
        });
      });

    return dialogRef;
  }

  hasOpenDialog<T>(component?: ComponentType<T>): boolean {
    if (!component) return this.openDialogs.length > 0;
    const targetName = (component as unknown as { name: string }).name;
    return this.openDialogs.some((d) => d.component?.name === targetName);
  }

  closeAll() {
    [...this.openDialogs].forEach((d) => d.close());
  }
}
