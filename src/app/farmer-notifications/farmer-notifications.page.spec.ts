import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FarmerNotificationsPage } from './farmer-notifications.page';

describe('FarmerNotificationsPage', () => {
  let component: FarmerNotificationsPage;
  let fixture: ComponentFixture<FarmerNotificationsPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(FarmerNotificationsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
