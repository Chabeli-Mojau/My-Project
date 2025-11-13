import { ComponentFixture, TestBed } from '@angular/core/testing';
import { VeterinarianDashboardPage } from './veterinarian-dashboard.page';

describe('VeterinarianDashboardPage', () => {
  let component: VeterinarianDashboardPage;
  let fixture: ComponentFixture<VeterinarianDashboardPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(VeterinarianDashboardPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
