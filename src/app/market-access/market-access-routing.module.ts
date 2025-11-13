import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { MarketAccessPage } from './market-access.page';

const routes: Routes = [
  {
    path: '',
    component: MarketAccessPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class MarketAccessPageRoutingModule {}
