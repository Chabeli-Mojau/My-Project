import { ComponentFixture, TestBed } from '@angular/core/testing';
import { VetCalenderPage } from './vet-calender.page';

describe('VetCalenderPage', () => {
  let component: VetCalenderPage;
  let fixture: ComponentFixture<VetCalenderPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(VetCalenderPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
