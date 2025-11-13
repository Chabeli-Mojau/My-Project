import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { FarmerNotificationsPage } from './farmer-notifications.page';

const routes: Routes = [
  {
    path: '',
    component: FarmerNotificationsPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class FarmerNotificationsPageRoutingModule {}
