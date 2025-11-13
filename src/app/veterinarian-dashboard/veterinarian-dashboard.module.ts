import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { VeterinarianDashboardPageRoutingModule } from './veterinarian-dashboard-routing.module';
import { VeterinarianDashboardPage } from './veterinarian-dashboard.page';

// Import AngularFire modules
import { AngularFirestoreModule } from '@angular/fire/compat/firestore';
import { AngularFireAuthModule } from '@angular/fire/compat/auth';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    VeterinarianDashboardPageRoutingModule,
    AngularFirestoreModule,
    AngularFireAuthModule
  ],
  declarations: [VeterinarianDashboardPage]
})
export class VeterinarianDashboardPageModule {}