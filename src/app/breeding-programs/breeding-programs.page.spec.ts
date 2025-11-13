import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BreedingProgramsPage } from './breeding-programs.page';

describe('BreedingProgramsPage', () => {
  let component: BreedingProgramsPage;
  let fixture: ComponentFixture<BreedingProgramsPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(BreedingProgramsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
