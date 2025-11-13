import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { FarmerReportsPageRoutingModule } from './farmer-reports-routing.module';

import { FarmerReportsPage } from './farmer-reports.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    FarmerReportsPageRoutingModule
  ],
  declarations: [FarmerReportsPage]
})
export class FarmerReportsPageModule {}
