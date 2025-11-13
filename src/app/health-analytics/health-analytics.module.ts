import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { HealthAnalyticsPageRoutingModule } from './health-analytics-routing.module';

import { HealthAnalyticsPage } from './health-analytics.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    HealthAnalyticsPageRoutingModule
  ],
  declarations: [HealthAnalyticsPage]
})
export class HealthAnalyticsPageModule {}
