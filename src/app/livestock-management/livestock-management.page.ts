import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController, LoadingController, ToastController, ModalController } from '@ionic/angular';
import { Firestore, collection, collectionData, doc, updateDoc, deleteDoc, query, where, orderBy } from '@angular/fire/firestore';
import { Auth } from '@angular/fire/auth';
import { Observable, Subscription, map } from 'rxjs';

interface Livestock {
  id?: string;
  tagNumber: string;
  type: string;
  breed: string;
  age: number;
  weight: number;
  healthStatus: string;
  ownerId: string;
  ownerName: string;
  location: string;
  lastVaccination: string;
  nextVaccination: string;
  createdAt: string;
  updatedAt: string;
  status: string;
}

interface LivestockFilter {
  type: string;
  healthStatus: string;
  location: string;
  status: string;
}

@Component({
  selector: 'app-livestock-management',
  templateUrl: './livestock-management.page.html',
  styleUrls: ['./livestock-management.page.scss'],
  standalone: false
})
export class LivestockManagementPage implements OnInit, OnDestroy {
  livestock: Livestock[] = [];
  filteredLivestock: Livestock[] = [];
  isLoading = false;
  searchQuery = '';
  
  // Filters
  filter: LivestockFilter = {
    type: 'all',
    healthStatus: 'all',
    location: 'all',
    status: 'all'
  };

  // Options for filters
  livestockTypes = [
    { value: 'all', label: 'All Types' },
    { value: 'cattle', label: 'Cattle' },
    { value: 'sheep', label: 'Sheep' },
    { value: 'goats', label: 'Goats' },
    { value: 'poultry', label: 'Poultry' },
    { value: 'pigs', label: 'Pigs' },
    { value: 'horses', label: 'Horses' },
    { value: 'donkeys', label: 'Donkeys' }
  ];

  healthStatuses = [
    { value: 'all', label: 'All Health Status' },
    { value: 'healthy', label: 'Healthy' },
    { value: 'sick', label: 'Sick' },
    { value: 'under-treatment', label: 'Under Treatment' },
    { value: 'quarantined', label: 'Quarantined' }
  ];

  locations = [
    { value: 'all', label: 'All Locations' },
    { value: 'Maseru', label: 'Maseru' },
    { value: 'Leribe', label: 'Leribe' },
    { value: 'Berea', label: 'Berea' },
    { value: 'Mafeteng', label: 'Mafeteng' },
    { value: 'Mohale\'s Hoek', label: 'Mohale\'s Hoek' },
    { value: 'Quthing', label: 'Quthing' },
    { value: 'Qacha\'s Nek', label: 'Qacha\'s Nek' },
    { value: 'Mokhotlong', label: 'Mokhotlong' },
    { value: 'Thaba-Tseka', label: 'Thaba-Tseka' },
    { value: 'Butha-Buthe', label: 'Butha-Buthe' }
  ];

  statuses = [
    { value: 'all', label: 'All Status' },
    { value: 'active', label: 'Active' },
    { value: 'sold', label: 'Sold' },
    { value: 'deceased', label: 'Deceased' },
    { value: 'transferred', label: 'Transferred' }
  ];

  // Statistics
  stats = {
    total: 0,
    healthy: 0,
    sick: 0,
    underTreatment: 0,
    quarantined: 0
  };

  private firestore = inject(Firestore);
  private auth = inject(Auth);
  private router = inject(Router);
  private subscriptions: Subscription = new Subscription();

  constructor(
    private alertController: AlertController,
    private loadingController: LoadingController,
    private toastController: ToastController,
    private modalController: ModalController
  ) {}

  ngOnInit() {
    this.loadLivestock();
  }

  async loadLivestock() {
    this.isLoading = true;
    const loading = await this.loadingController.create({
      message: 'Loading livestock data...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const livestockCollection = collection(this.firestore, 'livestock');
      const livestockQuery = query(livestockCollection, orderBy('createdAt', 'desc'));
      
      const livestock$ = collectionData(livestockQuery, { idField: 'id' }) as Observable<Livestock[]>;
      
      const livestockSub = livestock$.subscribe({
        next: (livestock) => {
          this.livestock = livestock;
          this.applyFilters();
          this.calculateStats();
          this.isLoading = false;
        },
        error: (error) => {
          console.error('Error loading livestock:', error);
          this.showToast('Failed to load livestock data', 'danger');
          this.isLoading = false;
        }
      });

      this.subscriptions.add(livestockSub);
    } catch (error) {
      console.error('Error loading livestock:', error);
      this.showToast('Failed to load livestock data', 'danger');
      this.isLoading = false;
    } finally {
      loading.dismiss();
    }
  }

  applyFilters() {
    this.filteredLivestock = this.livestock.filter(animal => {
      // Search filter
      const matchesSearch = !this.searchQuery || 
        animal.tagNumber.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        animal.ownerName.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        animal.breed.toLowerCase().includes(this.searchQuery.toLowerCase());

      // Type filter
      const matchesType = this.filter.type === 'all' || animal.type === this.filter.type;

      // Health status filter
      const matchesHealth = this.filter.healthStatus === 'all' || animal.healthStatus === this.filter.healthStatus;

      // Location filter
      const matchesLocation = this.filter.location === 'all' || animal.location === this.filter.location;

      // Status filter
      const matchesStatus = this.filter.status === 'all' || animal.status === this.filter.status;

      return matchesSearch && matchesType && matchesHealth && matchesLocation && matchesStatus;
    });
  }

  calculateStats() {
    this.stats = {
      total: this.livestock.length,
      healthy: this.livestock.filter(animal => animal.healthStatus === 'healthy').length,
      sick: this.livestock.filter(animal => animal.healthStatus === 'sick').length,
      underTreatment: this.livestock.filter(animal => animal.healthStatus === 'under-treatment').length,
      quarantined: this.livestock.filter(animal => animal.healthStatus === 'quarantined').length
    };
  }

  onSearchChange(event: any) {
    this.searchQuery = event.detail.value || '';
    this.applyFilters();
  }

  onFilterChange() {
    this.applyFilters();
  }

  clearFilters() {
    this.filter = {
      type: 'all',
      healthStatus: 'all',
      location: 'all',
      status: 'all'
    };
    this.searchQuery = '';
    this.applyFilters();
  }

  getHealthStatusColor(status: string): string {
    switch (status) {
      case 'healthy': return 'success';
      case 'sick': return 'danger';
      case 'under-treatment': return 'warning';
      case 'quarantined': return 'tertiary';
      default: return 'medium';
    }
  }

  getStatusColor(status: string): string {
    switch (status) {
      case 'active': return 'success';
      case 'sold': return 'warning';
      case 'deceased': return 'danger';
      case 'transferred': return 'tertiary';
      default: return 'medium';
    }
  }

  getAnimalEmoji(type: string): string {
    const emojiMap: { [key: string]: string } = {
      'cattle': '🐄',
      'sheep': '🐑',
      'goats': '🐐',
      'poultry': '🐔',
      'pigs': '🐖',
      'horses': '🐎',
      'donkeys': '🐴'
    };
    return emojiMap[type.toLowerCase()] || '🐾';
  }

  async viewAnimalDetails(animal: Livestock) {
    const alert = await this.alertController.create({
      header: `${this.getAnimalEmoji(animal.type)} ${animal.tagNumber}`,
      message: `
        <div class="animal-details">
          <p><strong>Type:</strong> ${animal.type}</p>
          <p><strong>Breed:</strong> ${animal.breed}</p>
          <p><strong>Age:</strong> ${animal.age} months</p>
          <p><strong>Weight:</strong> ${animal.weight} kg</p>
          <p><strong>Health Status:</strong> <ion-badge color="${this.getHealthStatusColor(animal.healthStatus)}">${animal.healthStatus}</ion-badge></p>
          <p><strong>Owner:</strong> ${animal.ownerName}</p>
          <p><strong>Location:</strong> ${animal.location}</p>
          <p><strong>Last Vaccination:</strong> ${animal.lastVaccination ? new Date(animal.lastVaccination).toLocaleDateString() : 'Not recorded'}</p>
          <p><strong>Next Vaccination:</strong> ${animal.nextVaccination ? new Date(animal.nextVaccination).toLocaleDateString() : 'Not scheduled'}</p>
          <p><strong>Status:</strong> <ion-badge color="${this.getStatusColor(animal.status)}">${animal.status}</ion-badge></p>
        </div>
      `,
      buttons: [
        {
          text: 'Edit',
          handler: () => {
            this.editAnimal(animal);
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

  async editAnimal(animal: Livestock) {
    // For now, show an alert. In a real app, you'd navigate to an edit page or open a modal
    const alert = await this.alertController.create({
      header: 'Edit Animal',
      message: `Edit functionality for ${animal.tagNumber} would open here.`,
      buttons: ['OK']
    });

    await alert.present();
  }

  async updateAnimalStatus(animal: Livestock, newStatus: string) {
    const alert = await this.alertController.create({
      header: 'Update Status',
      message: `Are you sure you want to mark ${animal.tagNumber} as ${newStatus}?`,
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Update',
          handler: async () => {
            await this.performStatusUpdate(animal, newStatus);
          }
        }
      ]
    });

    await alert.present();
  }

  private async performStatusUpdate(animal: Livestock, newStatus: string) {
    const loading = await this.loadingController.create({
      message: 'Updating status...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      if (!animal.id) {
        throw new Error('Animal ID is missing');
      }

      const animalDocRef = doc(this.firestore, 'livestock', animal.id);
      await updateDoc(animalDocRef, {
        status: newStatus,
        updatedAt: new Date().toISOString()
      });

      this.showToast(`Status updated to ${newStatus}`, 'success');
      // Reload data to reflect changes
      this.loadLivestock();
    } catch (error) {
      console.error('Error updating status:', error);
      this.showToast('Failed to update status', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  async deleteAnimal(animal: Livestock) {
    const alert = await this.alertController.create({
      header: 'Delete Animal',
      message: `Are you sure you want to delete ${animal.tagNumber}? This action cannot be undone.`,
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Delete',
          role: 'destructive',
          handler: () => {
            this.performDelete(animal);
          }
        }
      ]
    });

    await alert.present();
  }

  private async performDelete(animal: Livestock) {
    const loading = await this.loadingController.create({
      message: 'Deleting animal...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      if (!animal.id) {
        throw new Error('Animal ID is missing');
      }

      const animalDocRef = doc(this.firestore, 'livestock', animal.id);
      await deleteDoc(animalDocRef);

      this.showToast('Animal deleted successfully', 'success');
      // Reload data to reflect changes
      this.loadLivestock();
    } catch (error) {
      console.error('Error deleting animal:', error);
      this.showToast('Failed to delete animal', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  exportToCSV() {
    const headers = ['Tag Number', 'Type', 'Breed', 'Age', 'Weight', 'Health Status', 'Owner', 'Location', 'Status'];
    const csvData = this.filteredLivestock.map(animal => [
      animal.tagNumber,
      animal.type,
      animal.breed,
      animal.age.toString(),
      animal.weight.toString(),
      animal.healthStatus,
      animal.ownerName,
      animal.location,
      animal.status
    ]);

    const csvContent = [headers, ...csvData]
      .map(row => row.map(field => `"${field}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `livestock-data-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    window.URL.revokeObjectURL(url);

    this.showToast('Data exported to CSV', 'success');
  }

  async showToast(message: string, color: 'success' | 'danger' | 'warning' = 'danger') {
    const toast = await this.toastController.create({
      message,
      duration: 3000,
      color,
      position: 'bottom'
    });
    await toast.present();
  }

  goBack() {
    this.router.navigate(['/admin-dashboard']);
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe();
  }
}