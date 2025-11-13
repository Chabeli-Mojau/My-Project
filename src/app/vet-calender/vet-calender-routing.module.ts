import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { VetCalenderPage } from './vet-calender.page';

const routes: Routes = [
  {
    path: '',
    component: VetCalenderPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class VetCalenderPageRoutingModule {}
