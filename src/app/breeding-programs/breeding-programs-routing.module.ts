import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { BreedingProgramsPage } from './breeding-programs.page';

const routes: Routes = [
  {
    path: '',
    component: BreedingProgramsPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class BreedingProgramsPageRoutingModule {}
