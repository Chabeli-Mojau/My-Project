import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AddFarmerPage } from './add-farmer.page';

describe('AddFarmerPage', () => {
  let component: AddFarmerPage;
  let fixture: ComponentFixture<AddFarmerPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(AddFarmerPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
