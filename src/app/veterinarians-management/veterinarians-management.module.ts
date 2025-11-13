import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { VeterinariansManagementPageRoutingModule } from './veterinarians-management-routing.module';

import { VeterinariansManagementPage } from './veterinarians-management.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    IonicModule,
    VeterinariansManagementPageRoutingModule
  ],
  declarations: [VeterinariansManagementPage]
})
export class VeterinariansManagementPageModule {}
