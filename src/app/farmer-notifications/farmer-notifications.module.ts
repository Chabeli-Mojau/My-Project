import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { FarmerNotificationsPageRoutingModule } from './farmer-notifications-routing.module';

import { FarmerNotificationsPage } from './farmer-notifications.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    FarmerNotificationsPageRoutingModule
  ],
  declarations: [FarmerNotificationsPage]
})
export class FarmerNotificationsPageModule {}
