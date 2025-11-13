import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { BreedingProgramsPageRoutingModule } from './breeding-programs-routing.module';

import { BreedingProgramsPage } from './breeding-programs.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    BreedingProgramsPageRoutingModule
  ],
  declarations: [BreedingProgramsPage]
})
export class BreedingProgramsPageModule {}
