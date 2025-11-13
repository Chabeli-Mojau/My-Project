import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { NotificationsManagementPage } from './notifications-management.page';

const routes: Routes = [
  {
    path: '',
    component: NotificationsManagementPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class NotificationsManagementPageRoutingModule {}
