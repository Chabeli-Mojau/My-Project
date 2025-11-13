import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LivestockManagementPage } from './livestock-management.page';

describe('LivestockManagementPage', () => {
  let component: LivestockManagementPage;
  let fixture: ComponentFixture<LivestockManagementPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(LivestockManagementPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
