import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { FarmerLivestockPageRoutingModule } from './farmer-livestock-routing.module';

import { FarmerLivestockPage } from './farmer-livestock.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    FarmerLivestockPageRoutingModule
  ],
  declarations: [FarmerLivestockPage]
})
export class FarmerLivestockPageModule {}
