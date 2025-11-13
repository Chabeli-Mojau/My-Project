import { ComponentFixture, TestBed } from '@angular/core/testing';
import { VeterinariansManagementPage } from './veterinarians-management.page';

describe('VeterinariansManagementPage', () => {
  let component: VeterinariansManagementPage;
  let fixture: ComponentFixture<VeterinariansManagementPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(VeterinariansManagementPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
