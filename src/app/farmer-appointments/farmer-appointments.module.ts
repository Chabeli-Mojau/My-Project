import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { FarmerAppointmentsPageRoutingModule } from './farmer-appointments-routing.module';

import { FarmerAppointmentsPage } from './farmer-appointments.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    IonicModule,
    FarmerAppointmentsPageRoutingModule
  ],
  declarations: [FarmerAppointmentsPage]
})
export class FarmerAppointmentsPageModule {}
