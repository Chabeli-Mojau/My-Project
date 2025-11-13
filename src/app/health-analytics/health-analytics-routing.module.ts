import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { HealthAnalyticsPage } from './health-analytics.page';

const routes: Routes = [
  {
    path: '',
    component: HealthAnalyticsPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class HealthAnalyticsPageRoutingModule {}
