import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { MarketInsightsPageRoutingModule } from './market-insights-routing.module';

import { MarketInsightsPage } from './market-insights.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    MarketInsightsPageRoutingModule
  ],
  declarations: [MarketInsightsPage]
})
export class MarketInsightsPageModule {}
