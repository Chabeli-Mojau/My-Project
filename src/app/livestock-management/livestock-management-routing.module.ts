import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { LivestockManagementPage } from './livestock-management.page';

const routes: Routes = [
  {
    path: '',
    component: LivestockManagementPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class LivestockManagementPageRoutingModule {}
