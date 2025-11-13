import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { FarmersManagementPage } from './farmers-management.page';

const routes: Routes = [
  {
    path: '',
    component: FarmersManagementPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class FarmersManagementPageRoutingModule {}
