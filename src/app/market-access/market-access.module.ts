import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { MarketAccessPageRoutingModule } from './market-access-routing.module';

import { MarketAccessPage } from './market-access.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    IonicModule,
    MarketAccessPageRoutingModule
  ],
  declarations: [MarketAccessPage]
})
export class MarketAccessPageModule {}
