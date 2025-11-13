import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { BreedingCyclePage } from './breeding-cycle.page';

const routes: Routes = [
  {
    path: '',
    component: BreedingCyclePage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class BreedingCyclePageRoutingModule {}
