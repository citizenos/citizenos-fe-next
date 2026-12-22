import {
  ChangeDetectionStrategy, Component, ViewChild, ElementRef, AfterViewInit,
  OnChanges, OnDestroy, SimpleChanges, HostListener, input, output
} from '@angular/core';

@Component({
  selector: 'cos-image-editor',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './image-editor.component.html',
  styleUrl: './image-editor.component.scss'
})
export class ImageEditorComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('canvasElement') canvasElement!: ElementRef<HTMLCanvasElement>;

  file = input<File>();
  // eslint-disable-next-line @angular-eslint/no-input-rename
  canvasWidth = input<number>(320, { alias: 'width' });
  // eslint-disable-next-line @angular-eslint/no-input-rename
  canvasHeight = input<number>(320, { alias: 'heigth' });
  item = output<File>();

  private canvas: HTMLCanvasElement | null = null;
  private isDragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private panX = 0;
  private panY = 0;
  private objectUrl: string | null = null;
  private image = new Image();
  private naturalWidth = 0;
  private naturalHeight = 0;
  private baseScale = 1;
  scale = 1;

  ngAfterViewInit() {
    this.setInitialImage();
  }

  ngOnChanges(_changes: SimpleChanges) {
    if (this.canvasElement) {
      this.setInitialImage();
    }
  }

  ngOnDestroy() {
    this.revokeObjectUrl();
  }

  private revokeObjectUrl() {
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
  }

  private clampPan() {
    const cw = this.canvasWidth();
    const ch = this.canvasHeight();
    const drawW = this.naturalWidth * this.baseScale * this.scale;
    const drawH = this.naturalHeight * this.baseScale * this.scale;
    const maxOffsetX = Math.max(0, (drawW - cw) / 2);
    const maxOffsetY = Math.max(0, (drawH - ch) / 2);
    this.panX = Math.max(-maxOffsetX, Math.min(maxOffsetX, this.panX));
    this.panY = Math.max(-maxOffsetY, Math.min(maxOffsetY, this.panY));
  }

  setInitialImage() {
    this.canvas = this.canvasElement.nativeElement;
    const file = this.file();
    if (!file) return;

    this.revokeObjectUrl();
    this.scale = 1;
    this.panX = 0;
    this.panY = 0;
    this.objectUrl = URL.createObjectURL(file);
    this.image = new Image();
    this.image.onload = () => {
      const cw = this.canvasWidth();
      const ch = this.canvasHeight();
      this.naturalWidth = this.image.naturalWidth || this.image.width;
      this.naturalHeight = this.image.naturalHeight || this.image.height;
      if (!this.naturalWidth || !this.naturalHeight) return;
      this.baseScale = Math.max(cw / this.naturalWidth, ch / this.naturalHeight);
      this.draw();
    };
    this.image.src = this.objectUrl;
  }

  draw() {
    if (!this.canvas || !this.naturalWidth || !this.naturalHeight) return;
    const context = this.canvas.getContext('2d');
    if (!context) return;

    const cw = this.canvasWidth();
    const ch = this.canvasHeight();
    this.scale = Math.max(1, Math.min(4, this.scale));
    this.clampPan();

    const drawW = this.naturalWidth * this.baseScale * this.scale;
    const drawH = this.naturalHeight * this.baseScale * this.scale;
    const dx = (cw - drawW) / 2 + this.panX;
    const dy = (ch - drawH) / 2 + this.panY;

    context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    context.drawImage(this.image, dx, dy, drawW, drawH);
    this.outPutImage();
  }

  @HostListener('wheel', ['$event'])
  onMouseWheel(event: WheelEvent) {
    event.preventDefault();
    const delta = Math.sign(event.deltaY);
    if (delta < 0) {
      this.scale = Math.min(4, this.scale + 0.1);
    } else if (delta > 0) {
      this.scale = Math.max(1, this.scale - 0.1);
    }
    this.draw();
  }

  @HostListener('mouseout')
  onMouseOut() {
    this.isDragging = false;
  }

  onMouseDown(event: MouseEvent) {
    this.isDragging = true;
    this.dragStartX = event.clientX - this.panX;
    this.dragStartY = event.clientY - this.panY;
  }

  onMouseUp(_event?: MouseEvent) {
    this.isDragging = false;
  }

  onMouseMove(event: MouseEvent) {
    if (!this.isDragging) return;
    this.panX = event.clientX - this.dragStartX;
    this.panY = event.clientY - this.dragStartY;
    this.draw();
  }

  outPutImage() {
    if (!this.canvas) return;
    this.canvas.toBlob((blob) => {
      if (blob) {
        const file = new File([blob], 'profileimage.jpg', { type: 'image/jpeg' });
        this.item.emit(file);
      }
    }, 'image/jpeg', 0.92);
  }
}
