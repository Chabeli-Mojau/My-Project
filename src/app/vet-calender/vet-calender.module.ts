import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { VetCalenderPageRoutingModule } from './vet-calender-routing.module';

import { VetCalenderPage } from './vet-calender.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    VetCalenderPageRoutingModule
  ],
  declarations: [VetCalenderPage]
})
export class VetCalenderPageModule {}
