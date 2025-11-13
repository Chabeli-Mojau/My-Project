import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule,ReactiveFormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { AddAnimalsPageRoutingModule } from './add-animals-routing.module';

import { AddAnimalsPage } from './add-animals.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    IonicModule,
    AddAnimalsPageRoutingModule
  ],
  declarations: [AddAnimalsPage]
})
export class AddAnimalsPageModule {}
