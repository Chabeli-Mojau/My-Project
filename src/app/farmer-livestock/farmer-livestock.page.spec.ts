import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FarmerLivestockPage } from './farmer-livestock.page';

describe('FarmerLivestockPage', () => {
  let component: FarmerLivestockPage;
  let fixture: ComponentFixture<FarmerLivestockPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(FarmerLivestockPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
