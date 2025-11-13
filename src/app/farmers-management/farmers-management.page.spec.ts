import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FarmersManagementPage } from './farmers-management.page';

describe('FarmersManagementPage', () => {
  let component: FarmersManagementPage;
  let fixture: ComponentFixture<FarmersManagementPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(FarmersManagementPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
