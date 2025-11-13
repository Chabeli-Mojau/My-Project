import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BreedingCyclePage } from './breeding-cycle.page';

describe('BreedingCyclePage', () => {
  let component: BreedingCyclePage;
  let fixture: ComponentFixture<BreedingCyclePage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(BreedingCyclePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
