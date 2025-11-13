import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { FarmersManagementPageRoutingModule } from './farmers-management-routing.module';

import { FarmersManagementPage } from './farmers-management.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    FarmersManagementPageRoutingModule
  ],
  declarations: [FarmersManagementPage]
})
export class FarmersManagementPageModule {}
