import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { NotificationsManagementPageRoutingModule } from './notifications-management-routing.module';

import { NotificationsManagementPage } from './notifications-management.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    IonicModule,
    NotificationsManagementPageRoutingModule
  ],
  declarations: [NotificationsManagementPage]
})
export class NotificationsManagementPageModule {}
