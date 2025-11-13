import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { BreedingCyclePageRoutingModule } from './breeding-cycle-routing.module';

import { BreedingCyclePage } from './breeding-cycle.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    IonicModule,
    BreedingCyclePageRoutingModule
  ],
  declarations: [BreedingCyclePage]
})
export class BreedingCyclePageModule {}
