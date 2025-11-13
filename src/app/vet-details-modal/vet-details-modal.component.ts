import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, ModalController } from '@ionic/angular';

interface Veterinarian {
  id: string;
  name: string;
  email: string;
  phone: string;
  specialization: string;
  experience: number;
  rating: number;
  status: string;
  region: string;
  address: string;
  licenseNumber: string;
  emergencyContact?: string;
  qualifications: string[];
  assignedFarmers: number;
  joinDate: string;
}

@Component({
  selector: 'app-vet-details-modal',
  templateUrl: './vet-details-modal.component.html',
  styleUrls: ['./vet-details-modal.component.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule]
})
export class VetDetailsModalComponent implements OnInit {
  @Input() vet?: Veterinarian;

  constructor(private modalController: ModalController) {}

  ngOnInit() {}

  dismiss() {
    this.modalController.dismiss();
  }

  // Helper method to format qualifications
  getQualifications(): string {
    if (!this.vet?.qualifications || this.vet.qualifications.length === 0) {
      return 'No qualifications listed';
    }
    return this.vet.qualifications.join(', ');
  }

  // Helper method to get experience display
  getExperience(): string {
    return `${this.vet?.experience || 0} years experience`;
  }
}