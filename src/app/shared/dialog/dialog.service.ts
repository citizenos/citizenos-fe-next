import { Overlay, OverlayRef, ComponentType, ScrollStrategy } from '@angular/cdk/overlay';
import { ConfigurableFocusTrapFactory } from '@angular/cdk/a11y';
import { ComponentPortal } from '@angular/cdk/portal';
import { inject, Service, Injector, DOCUMENT } from '@angular/core';
import { Router, NavigationStart } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter, take } from 'rxjs';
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
  private router = inject(Router, { optional: true });

  private openDialogs: DialogRef<unknown>[] = [];
  private rootScrollStrategy: ScrollStrategy | null = null;
  private savedScrollY: number | null = null;

  constructor() {
    this.router?.events.pipe(
      filter((e): e is NavigationStart => e instanceof NavigationStart && e.navigationTrigger === 'popstate'),
      takeUntilDestroyed()
    ).subscribe(() => this.closeAll());
  }

  open<T, R = unknown>(component: ComponentType<T>, config?: DialogConfig): DialogRef<T, R> {
    if (this.openDialogs.length === 0) {
      this.savedScrollY = typeof window !== 'undefined' ? window.scrollY : 0;
      this.rootScrollStrategy = this.overlay.scrollStrategies.block();
      this.rootScrollStrategy.enable();
    }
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
      scrollStrategy: this.overlay.scrollStrategies.noop(),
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
          previousActiveElement.focus({ preventScroll: true });
        }
        if (this.openDialogs.length === 0) {
          const targetScrollY = this.savedScrollY;
          this.rootScrollStrategy?.disable();
          this.rootScrollStrategy = null;
          this.savedScrollY = null;
          if (typeof window !== 'undefined' && targetScrollY !== null && window.scrollY !== targetScrollY) {
            window.scrollTo(0, targetScrollY);
          }
        }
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
