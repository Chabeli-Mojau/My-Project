import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { FarmerLivestockPage } from './farmer-livestock.page';

const routes: Routes = [
  {
    path: '',
    component: FarmerLivestockPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class FarmerLivestockPageRoutingModule {}
