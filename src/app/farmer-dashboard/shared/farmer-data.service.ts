import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class FarmerDataService {
  async getVaccinations() {
    // Mock data or fetch from backend
    return [
      { animal: 'Cow', dueDate: '2025-10-20' },
      { animal: 'Goat', dueDate: '2025-10-25' },
    ];
  }

  async getMarketPrices() {
    // Mock data or fetch from backend
    return [
      { animal: 'Cow', price: 500 },
      { animal: 'Goat', price: 150 },
    ];
  }
}