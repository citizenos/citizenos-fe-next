import { vi, describe, it, expect, beforeEach } from 'vitest';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { ImageUploadComponent } from './image-upload.component';
import { provideTranslateService } from '@ngx-translate/core';


describe('ImageUploadComponent', () => {
  let component: ImageUploadComponent;
  let fixture: ComponentFixture<ImageUploadComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideTranslateService()],
      imports: [ImageUploadComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(ImageUploadComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show upload area when no image', () => {
    expect(component.hasImage()).toBe(false);
    const uploadArea = fixture.nativeElement.querySelector('.upload-area');
    expect(uploadArea).toBeTruthy();
  });

  it('should not show preview when no image', () => {
    const preview = fixture.nativeElement.querySelector('.image-preview');
    expect(preview).toBeNull();
  });

  it('should show preview when imageUrl is set', () => {
    fixture.componentRef.setInput('imageUrl', 'https://example.com/test.jpg');
    fixture.detectChanges();
    expect(component.hasImage()).toBe(true);
  });

  it('should emit null and imageRemoved when removeImage is called', () => {
    const fileEmitSpy = vi.spyOn(component.imageFileChange, 'emit');
    const removeEmitSpy = vi.spyOn(component.imageRemoved, 'emit');
    component.previewUrl.set('data:image/png;base64,abc');
    component.removeImage();
    expect(fileEmitSpy).toHaveBeenCalledWith(null);
    expect(removeEmitSpy).toHaveBeenCalled();
    expect(component.previewUrl()).toBeNull();
  });

  it('should prevent default on dragover', () => {
    const event = { preventDefault: vi.fn(), stopPropagation: vi.fn() } as unknown as DragEvent;
    component.onDragOver(event);
    expect(event.preventDefault).toHaveBeenCalled();
  });
});
