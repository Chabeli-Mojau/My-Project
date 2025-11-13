import { ComponentFixture, TestBed } from '@angular/core/testing';
import { VeterinarianProfilePage } from './veterinarian-profile.page';

describe('VeterinarianProfilePage', () => {
  let component: VeterinarianProfilePage;
  let fixture: ComponentFixture<VeterinarianProfilePage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(VeterinarianProfilePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
