import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { FeedingSchedulePage } from './feeding-schedule.page';

const routes: Routes = [
  {
    path: '',
    component: FeedingSchedulePage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class FeedingSchedulePageRoutingModule {}
