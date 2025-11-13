import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule,ReactiveFormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { FeedingSchedulePageRoutingModule } from './feeding-schedule-routing.module';

import { FeedingSchedulePage } from './feeding-schedule.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    IonicModule,
    FeedingSchedulePageRoutingModule
  ],
  declarations: [FeedingSchedulePage]
})
export class FeedingSchedulePageModule {}
