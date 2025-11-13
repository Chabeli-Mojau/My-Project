import { TestBed } from '@angular/core/testing';

import { FarmerData } from './farmer-data';

describe('FarmerData', () => {
  let service: FarmerData;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(FarmerData);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
