import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { MarketInsightsPage } from './market-insights.page';

const routes: Routes = [
  {
    path: '',
    component: MarketInsightsPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class MarketInsightsPageRoutingModule {}
