import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { LivestockManagementPageRoutingModule } from './livestock-management-routing.module';

import { LivestockManagementPage } from './livestock-management.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    LivestockManagementPageRoutingModule
  ],
  declarations: [LivestockManagementPage]
})
export class LivestockManagementPageModule {}
