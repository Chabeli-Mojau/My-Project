import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { FarmerAppointmentsPage } from './farmer-appointments.page';

const routes: Routes = [
  {
    path: '',
    component: FarmerAppointmentsPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class FarmerAppointmentsPageRoutingModule {}
