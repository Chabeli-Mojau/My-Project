import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HealthAnalyticsPage } from './health-analytics.page';

describe('HealthAnalyticsPage', () => {
  let component: HealthAnalyticsPage;
  let fixture: ComponentFixture<HealthAnalyticsPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(HealthAnalyticsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
