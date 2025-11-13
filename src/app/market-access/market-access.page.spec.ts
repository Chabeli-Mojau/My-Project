import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MarketAccessPage } from './market-access.page';

describe('MarketAccessPage', () => {
  let component: MarketAccessPage;
  let fixture: ComponentFixture<MarketAccessPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(MarketAccessPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
