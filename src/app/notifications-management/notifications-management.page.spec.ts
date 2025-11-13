import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NotificationsManagementPage } from './notifications-management.page';

describe('NotificationsManagementPage', () => {
  let component: NotificationsManagementPage;
  let fixture: ComponentFixture<NotificationsManagementPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(NotificationsManagementPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
