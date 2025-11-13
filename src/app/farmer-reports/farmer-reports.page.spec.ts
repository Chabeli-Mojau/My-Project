import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FarmerReportsPage } from './farmer-reports.page';

describe('FarmerReportsPage', () => {
  let component: FarmerReportsPage;
  let fixture: ComponentFixture<FarmerReportsPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(FarmerReportsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
