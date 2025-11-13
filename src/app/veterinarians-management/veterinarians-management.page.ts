import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { 
  AlertController, 
  LoadingController, 
  ModalController, 
  ActionSheetController 
} from '@ionic/angular';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Firestore, collection, collectionData, addDoc, updateDoc, deleteDoc, doc } from '@angular/fire/firestore';
import { Observable, Subscription } from 'rxjs';

interface Veterinarian {
  id?: string;
  name: string;
  email: string;
  phone: string;
  specialization: string;
  licenseNumber: string;
  region: string;
  status: 'active' | 'inactive';
  joinDate: string;
  experience: number;
  assignedFarmers: number;
  rating?: number;
  address: string;
  emergencyContact?: string;
  qualifications: string[];
}

@Component({
  selector: 'app-veterinarians-management',
  templateUrl: './veterinarians-management.page.html',
  styleUrls: ['./veterinarians-management.page.scss'],
  standalone: false
})
export class VeterinariansManagementPage implements OnInit, OnDestroy {
  private firestore = inject(Firestore);
  private router = inject(Router);
  private formBuilder = inject(FormBuilder);
  
  veterinarians: Veterinarian[] = [];
  filteredVeterinarians: Veterinarian[] = [];
  isLoading = true;
  searchTerm = '';
  isModalOpen = false;
  editingVet: Veterinarian | null = null;

  private subscriptions: Subscription = new Subscription();

  vetStats = [
    { 
      type: 'total', 
      icon: 'medical', 
      value: '0', 
      label: 'Total Veterinarians'
    },
    { 
      type: 'active', 
      icon: 'checkmark-circle', 
      value: '0', 
      label: 'Active'
    },
    { 
      type: 'regions', 
      icon: 'location', 
      value: '0', 
      label: 'Regions Covered'
    },
    { 
      type: 'experience', 
      icon: 'school', 
      value: '0', 
      label: 'Avg. Experience'
    }
  ];

  vetForm: FormGroup = this.formBuilder.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required, Validators.pattern(/^[+]?[\d\s\-()]+$/)]],
    specialization: ['', Validators.required],
    licenseNumber: ['', Validators.required],
    region: ['', Validators.required],
    experience: [0, [Validators.required, Validators.min(0)]],
    address: ['', Validators.required],
    emergencyContact: [''],
    qualifications: [''],
    status: ['active', Validators.required]
  });

  constructor(
    private alertController: AlertController,
    private loadingController: LoadingController,
    private modalController: ModalController,
    private actionSheetController: ActionSheetController
  ) {}

  async ngOnInit() {
    await this.loadVeterinarians();
  }

  async loadVeterinarians() {
    this.isLoading = true;
    
    const vetsCollection = collection(this.firestore, 'veterinarians');
    const vets$ = collectionData(vetsCollection, { idField: 'id' }) as Observable<Veterinarian[]>;

    const vetsSub = vets$.subscribe({
      next: (vets) => {
        this.veterinarians = vets;
        this.filteredVeterinarians = vets;
        this.updateStats(vets);
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error loading veterinarians:', error);
        this.isLoading = false;
        this.presentToast('Failed to load veterinarians', 'danger');
      }
    });

    this.subscriptions.add(vetsSub);
  }

  updateStats(vets: Veterinarian[]) {
    // Total veterinarians
    this.vetStats[0].value = vets.length.toString();

    // Active veterinarians
    const activeVets = vets.filter(vet => vet.status === 'active').length;
    this.vetStats[1].value = activeVets.toString();

    // Regions covered
    const uniqueRegions = new Set(vets.map(vet => vet.region)).size;
    this.vetStats[2].value = uniqueRegions.toString();

    // Average experience
    const avgExperience = vets.length > 0 
      ? (vets.reduce((sum, vet) => sum + (vet.experience || 0), 0) / vets.length).toFixed(1)
      : '0';
    this.vetStats[3].value = `${avgExperience} yrs`;
  }

  filterVeterinarians() {
    if (!this.searchTerm.trim()) {
      this.filteredVeterinarians = this.veterinarians;
      return;
    }

    const term = this.searchTerm.toLowerCase().trim();
    this.filteredVeterinarians = this.veterinarians.filter(vet =>
      vet.name.toLowerCase().includes(term) ||
      vet.specialization.toLowerCase().includes(term) ||
      vet.region.toLowerCase().includes(term) ||
      vet.email.toLowerCase().includes(term) ||
      vet.licenseNumber.toLowerCase().includes(term)
    );
  }

  async openAddVeterinarianModal() {
    this.editingVet = null;
    this.vetForm.reset({
      name: '',
      email: '',
      phone: '',
      specialization: '',
      licenseNumber: '',
      region: '',
      experience: 0,
      address: '',
      emergencyContact: '',
      qualifications: '',
      status: 'active'
    });
    this.isModalOpen = true;
  }

  async editVeterinarian(vet: Veterinarian) {
    this.editingVet = vet;
    this.vetForm.patchValue({
      name: vet.name,
      email: vet.email,
      phone: vet.phone,
      specialization: vet.specialization,
      licenseNumber: vet.licenseNumber,
      region: vet.region,
      experience: vet.experience,
      address: vet.address,
      emergencyContact: vet.emergencyContact || '',
      qualifications: Array.isArray(vet.qualifications) 
        ? vet.qualifications.join(', ') 
        : vet.qualifications || '',
      status: vet.status
    });
    this.isModalOpen = true;
  }

  async saveVeterinarian() {
    if (this.vetForm.invalid) {
      this.markFormGroupTouched();
      return;
    }

    const loading = await this.loadingController.create({
      message: this.editingVet ? 'Updating veterinarian...' : 'Creating veterinarian...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const formValue = this.vetForm.value;
      const vetData: Veterinarian = {
        name: formValue.name,
        email: formValue.email,
        phone: formValue.phone,
        specialization: formValue.specialization,
        licenseNumber: formValue.licenseNumber,
        region: formValue.region,
        experience: parseInt(formValue.experience),
        address: formValue.address,
        emergencyContact: formValue.emergencyContact,
        qualifications: formValue.qualifications 
          ? formValue.qualifications.split(',').map((q: string) => q.trim()).filter(Boolean)
          : [],
        status: formValue.status,
        assignedFarmers: this.editingVet?.assignedFarmers || 0,
        joinDate: this.editingVet?.joinDate || new Date().toISOString(),
        rating: this.editingVet?.rating || 0
      };

      if (this.editingVet && this.editingVet.id) {
        // Update existing veterinarian
        const vetDocRef = doc(this.firestore, 'veterinarians', this.editingVet.id);
        await updateDoc(vetDocRef, vetData as any);
        this.presentToast('Veterinarian updated successfully!', 'success');
      } else {
        // Create new veterinarian
        const vetsCollection = collection(this.firestore, 'veterinarians');
        await addDoc(vetsCollection, vetData as any);
        this.presentToast('Veterinarian created successfully!', 'success');
      }

      this.closeModal();
      this.loadVeterinarians(); // Refresh the list

    } catch (error) {
      console.error('Error saving veterinarian:', error);
      this.presentToast('Failed to save veterinarian. Please try again.', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  async deleteVeterinarian(vet: Veterinarian) {
    const alert = await this.alertController.create({
      header: 'Confirm Deletion',
      message: `Are you sure you want to delete ${vet.name}? This action cannot be undone.`,
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Delete',
          role: 'destructive',
          handler: async () => {
            await this.performDeleteVeterinarian(vet);
          }
        }
      ]
    });

    await alert.present();
  }

  private async performDeleteVeterinarian(vet: Veterinarian) {
    if (!vet.id) return;

    const loading = await this.loadingController.create({
      message: 'Deleting veterinarian...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const vetDocRef = doc(this.firestore, 'veterinarians', vet.id);
      await deleteDoc(vetDocRef);
      this.presentToast('Veterinarian deleted successfully', 'success');
      this.loadVeterinarians(); // Refresh the list
    } catch (error) {
      console.error('Error deleting veterinarian:', error);
      this.presentToast('Failed to delete veterinarian', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  async toggleVeterinarianStatus(vet: Veterinarian) {
    if (!vet.id) return;

    const newStatus = vet.status === 'active' ? 'inactive' : 'active';
    const action = newStatus === 'active' ? 'activate' : 'deactivate';

    const alert = await this.alertController.create({
      header: 'Confirm Status Change',
      message: `Are you sure you want to ${action} ${vet.name}?`,
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Confirm',
          handler: async () => {
            await this.performStatusChange(vet.id!, newStatus);
          }
        }
      ]
    });

    await alert.present();
  }

  private async performStatusChange(vetId: string, newStatus: 'active' | 'inactive') {
    const loading = await this.loadingController.create({
      message: 'Updating status...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const vetDocRef = doc(this.firestore, 'veterinarians', vetId);
      await updateDoc(vetDocRef, { status: newStatus });
      this.presentToast(`Veterinarian ${newStatus === 'active' ? 'activated' : 'deactivated'}`, 'success');
      this.loadVeterinarians(); // Refresh the list
    } catch (error) {
      console.error('Error updating veterinarian status:', error);
      this.presentToast('Failed to update status', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  viewVeterinarianDetails(vet: Veterinarian) {
    // Navigate to veterinarian details page or show details in modal
    this.presentVetDetails(vet);
  }

  async presentVetDetails(vet: Veterinarian) {
    const alert = await this.alertController.create({
      header: vet.name,
      subHeader: vet.specialization,
      message: `
        <p><strong>Email:</strong> ${vet.email}</p>
        <p><strong>Phone:</strong> ${vet.phone}</p>
        <p><strong>License:</strong> ${vet.licenseNumber}</p>
        <p><strong>Region:</strong> ${vet.region}</p>
        <p><strong>Experience:</strong> ${vet.experience} years</p>
        <p><strong>Status:</strong> ${vet.status}</p>
        <p><strong>Assigned Farmers:</strong> ${vet.assignedFarmers}</p>
        ${vet.emergencyContact ? `<p><strong>Emergency Contact:</strong> ${vet.emergencyContact}</p>` : ''}
        ${vet.qualifications.length > 0 ? `<p><strong>Qualifications:</strong> ${vet.qualifications.join(', ')}</p>` : ''}
        <p><strong>Address:</strong> ${vet.address}</p>
      `,
      buttons: [
        {
          text: 'Edit',
          handler: () => {
            this.editVeterinarian(vet);
          }
        },
        {
          text: 'Close',
          role: 'cancel'
        }
      ]
    });

    await alert.present();
  }

  async presentFilterMenu(event: any) {
    const actionSheet = await this.actionSheetController.create({
      header: 'Filter Veterinarians',
      buttons: [
        {
          text: 'All Veterinarians',
          handler: () => {
            this.filteredVeterinarians = this.veterinarians;
          }
        },
        {
          text: 'Active Only',
          handler: () => {
            this.filteredVeterinarians = this.veterinarians.filter(vet => vet.status === 'active');
          }
        },
        {
          text: 'Inactive Only',
          handler: () => {
            this.filteredVeterinarians = this.veterinarians.filter(vet => vet.status === 'inactive');
          }
        },
        {
          text: 'By Specialization',
          handler: () => {
            this.presentSpecializationFilter();
          }
        },
        {
          text: 'Clear Filters',
          role: 'cancel',
          handler: () => {
            this.filteredVeterinarians = this.veterinarians;
          }
        }
      ]
    });

    await actionSheet.present();
  }

  async presentSpecializationFilter() {
    const specializations = [...new Set(this.veterinarians.map(vet => vet.specialization))];
    
    const alert = await this.alertController.create({
      header: 'Filter by Specialization',
      inputs: specializations.map(spec => ({
        name: spec,
        type: 'radio',
        label: spec,
        value: spec
      })),
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Filter',
          handler: (selectedSpec) => {
            if (selectedSpec) {
              this.filteredVeterinarians = this.veterinarians.filter(vet => vet.specialization === selectedSpec);
            }
          }
        }
      ]
    });

    await alert.present();
  }

  async refreshVeterinarians() {
    const loading = await this.loadingController.create({
      message: 'Refreshing...',
      duration: 1000,
      spinner: 'crescent'
    });
    await loading.present();
    this.loadVeterinarians();
  }

  closeModal() {
    this.isModalOpen = false;
    this.editingVet = null;
    this.vetForm.reset();
  }

  getInitials(name: string): string {
    return name.split(' ').map(n => n[0]).join('').toUpperCase();
  }

  private markFormGroupTouched() {
    Object.keys(this.vetForm.controls).forEach(key => {
      const control = this.vetForm.get(key);
      control?.markAsTouched();
    });
  }

  async presentToast(message: string, color: 'success' | 'danger' | 'warning' = 'success') {
    const toast = await this.loadingController.create({
      message,
      duration: 3000,
      spinner: 'crescent'
    });
    await toast.present();
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe();
  }
}