import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { VetAppointmentsPageRoutingModule } from './vet-appointments-routing.module';

import { VetAppointmentsPage } from './vet-appointments.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    VetAppointmentsPageRoutingModule
  ],
  declarations: [VetAppointmentsPage]
})
export class VetAppointmentsPageModule {}
