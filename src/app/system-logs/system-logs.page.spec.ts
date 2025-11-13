import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SystemLogsPage } from './system-logs.page';

describe('SystemLogsPage', () => {
  let component: SystemLogsPage;
  let fixture: ComponentFixture<SystemLogsPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(SystemLogsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
