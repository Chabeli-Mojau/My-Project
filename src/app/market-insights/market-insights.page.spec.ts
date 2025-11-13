import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MarketInsightsPage } from './market-insights.page';

describe('MarketInsightsPage', () => {
  let component: MarketInsightsPage;
  let fixture: ComponentFixture<MarketInsightsPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(MarketInsightsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
