import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { VeterinariansManagementPage } from './veterinarians-management.page';

const routes: Routes = [
  {
    path: '',
    component: VeterinariansManagementPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class VeterinariansManagementPageRoutingModule {}
