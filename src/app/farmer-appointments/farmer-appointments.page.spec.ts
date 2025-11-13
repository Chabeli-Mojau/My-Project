import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FarmerAppointmentsPage } from './farmer-appointments.page';

describe('FarmerAppointmentsPage', () => {
  let component: FarmerAppointmentsPage;
  let fixture: ComponentFixture<FarmerAppointmentsPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(FarmerAppointmentsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
