import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { VetAppointmentsPage } from './vet-appointments.page';

const routes: Routes = [
  {
    path: '',
    component: VetAppointmentsPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class VetAppointmentsPageRoutingModule {}
