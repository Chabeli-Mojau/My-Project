import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FeedingSchedulePage } from './feeding-schedule.page';

describe('FeedingSchedulePage', () => {
  let component: FeedingSchedulePage;
  let fixture: ComponentFixture<FeedingSchedulePage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(FeedingSchedulePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
