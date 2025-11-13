import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { FarmerReportsPage } from './farmer-reports.page';

const routes: Routes = [
  {
    path: '',
    component: FarmerReportsPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class FarmerReportsPageRoutingModule {}
