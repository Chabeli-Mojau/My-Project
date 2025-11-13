import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { VeterinarianDashboardPage } from './veterinarian-dashboard.page';

const routes: Routes = [
  {
    path: '',
    component: VeterinarianDashboardPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class VeterinarianDashboardPageRoutingModule {}
