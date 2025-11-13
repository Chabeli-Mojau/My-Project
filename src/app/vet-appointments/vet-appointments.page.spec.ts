import { ComponentFixture, TestBed } from '@angular/core/testing';
import { VetAppointmentsPage } from './vet-appointments.page';

describe('VetAppointmentsPage', () => {
  let component: VetAppointmentsPage;
  let fixture: ComponentFixture<VetAppointmentsPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(VetAppointmentsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
