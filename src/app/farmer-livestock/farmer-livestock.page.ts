import { Component, OnInit, inject } from '@angular/core';
import { AlertController, LoadingController, ModalController, ToastController } from '@ionic/angular';
import { Firestore, collection, collectionData, addDoc, updateDoc, deleteDoc, doc, query, where, orderBy } from '@angular/fire/firestore';
import { Auth } from '@angular/fire/auth';
import { Observable, Subscription, map } from 'rxjs';

interface Livestock {
  id?: string;
  name: string;
  type: string;
  breed: string;
  age: number;
  weight: number;
  tagNumber: string;
  gender: 'male' | 'female';
  healthStatus: string;
  lastVaccination: any;
  nextVaccination: any;
  isPregnant: boolean;
  expectedBirthDate?: any;
  notes: string;
  ownerId: string;
  createdAt: any;
  updatedAt: any;
}

interface QuickAction {
  label: string;
  icon: string;
  color: string;
  action: string;
}

@Component({
  selector: 'app-farmer-livestock',
  templateUrl: './farmer-livestock.page.html',
  styleUrls: ['./farmer-livestock.page.scss'],
  standalone: false
})
export class FarmerLivestockPage implements OnInit {
  private firestore = inject(Firestore);
  private auth = inject(Auth);

  // Data
  livestock: Livestock[] = [];
  filteredLivestock: Livestock[] = [];
  private subscriptions: Subscription = new Subscription();

  // Search and filter
  searchTerm: string = '';
  selectedType: string = '';

  // Stats
  livestockStats = [
    { type: 'total', icon: 'paw', value: '0', label: 'Total Animals' },
    { type: 'healthy', icon: 'fitness', value: '0', label: 'Healthy' },
    { type: 'sick', icon: 'medical', value: '0', label: 'Needs Care' },
    { type: 'breeding', icon: 'heart', value: '0', label: 'Pregnant' }
  ];

  quickActions: QuickAction[] = [
    { label: 'Add Animal', icon: 'add-circle', color: 'primary', action: 'addAnimal' },
    { label: 'Health Check', icon: 'fitness', color: 'success', action: 'healthCheck' },
    { label: 'Vaccination', icon: 'medical', color: 'tertiary', action: 'vaccination' },
    { label: 'Export Data', icon: 'download', color: 'warning', action: 'exportData' }
  ];

  // Health status options
  healthStatusOptions = [
    { value: 'healthy', label: 'Healthy' },
    { value: 'sick', label: 'Sick' },
    { value: 'under-treatment', label: 'Under Treatment' },
    { value: 'quarantined', label: 'Quarantined' },
    { value: 'recovering', label: 'Recovering' }
  ];

  constructor(
    private alertController: AlertController,
    private loadingController: LoadingController,
    private modalController: ModalController,
    private toastController: ToastController
  ) {}

  async ngOnInit() {
    await this.loadLivestockData();
  }

  async loadLivestockData() {
    const loading = await this.loadingController.create({
      message: 'Loading your livestock...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const currentUserId = this.auth.currentUser?.uid;
      if (!currentUserId) {
        this.presentToast('Please log in to view livestock', 'warning');
        return;
      }

      const livestockCollection = collection(this.firestore, 'livestock');
      const livestockQuery = query(
        livestockCollection, 
        where('ownerId', '==', currentUserId),
        orderBy('createdAt', 'desc')
      );
      
      const livestock$ = collectionData(livestockQuery, { idField: 'id' }) as Observable<Livestock[]>;
      
      const livestockSub = livestock$.subscribe({
        next: (livestock) => {
          this.livestock = livestock;
          this.filteredLivestock = livestock;
          this.updateStats();
          loading.dismiss();
        },
        error: (error) => {
          console.error('Error loading livestock:', error);
          this.presentToast('Error loading livestock data', 'danger');
          loading.dismiss();
        }
      });

      this.subscriptions.add(livestockSub);

    } catch (error) {
      console.error('Error setting up livestock subscription:', error);
      loading.dismiss();
    }
  }

  updateStats() {
    const total = this.livestock.length;
    const healthy = this.livestock.filter(animal => 
      animal.healthStatus === 'healthy' || animal.healthStatus === 'Good'
    ).length;
    const sick = this.livestock.filter(animal => 
      animal.healthStatus === 'sick' || animal.healthStatus === 'Under Treatment' || animal.healthStatus === 'under-treatment'
    ).length;
    const breeding = this.livestock.filter(animal => animal.isPregnant).length;

    this.livestockStats[0].value = total.toString();
    this.livestockStats[1].value = healthy.toString();
    this.livestockStats[2].value = sick.toString();
    this.livestockStats[3].value = breeding.toString();
  }

  filterLivestock() {
    this.filteredLivestock = this.livestock.filter(animal => {
      const matchesSearch = !this.searchTerm || 
        animal.name?.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        animal.breed?.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        animal.tagNumber?.toLowerCase().includes(this.searchTerm.toLowerCase());

      const matchesType = !this.selectedType || animal.type === this.selectedType;

      return matchesSearch && matchesType;
    });
  }

  // CRUD Operations - SIMPLIFIED APPROACH
  async presentAddModal(animal?: Livestock) {
    // Use a single alert for all inputs including health status
    const alert = await this.alertController.create({
      header: animal ? 'Edit Animal' : 'Add New Animal',
      inputs: [
        {
          name: 'name',
          type: 'text',
          placeholder: 'Animal Name',
          value: animal?.name || ''
        },
        {
          name: 'type',
          type: 'text',
          placeholder: 'Type (cattle, sheep, goats, etc.)',
          value: animal?.type || ''
        },
        {
          name: 'breed',
          type: 'text',
          placeholder: 'Breed',
          value: animal?.breed || ''
        },
        {
          name: 'age',
          type: 'number',
          placeholder: 'Age in years',
          value: animal?.age || ''
        },
        {
          name: 'weight',
          type: 'number',
          placeholder: 'Weight in kg',
          value: animal?.weight || ''
        },
        {
          name: 'tagNumber',
          type: 'text',
          placeholder: 'Tag Number',
          value: animal?.tagNumber || ''
        },
        {
          name: 'gender',
          type: 'text',
          placeholder: 'Gender (male/female)',
          value: animal?.gender || ''
        },
        {
          name: 'healthStatus',
          type: 'text',
          placeholder: 'Health Status (healthy, sick, under-treatment, etc.)',
          value: animal?.healthStatus || 'healthy'
        }
      ],
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Save',
          handler: async (data) => {
            await this.saveAnimal(data, animal);
          }
        }
      ]
    });

    await alert.present();
  }

  async saveAnimal(data: any, existingAnimal?: Livestock) {
    try {
      const currentUser = this.auth.currentUser;
      if (!currentUser) {
        this.presentToast('Please log in to save animal', 'warning');
        return;
      }

      // Validate gender
      const gender = data.gender?.toLowerCase();
      if (gender !== 'male' && gender !== 'female') {
        this.presentToast('Please enter valid gender (male/female)', 'warning');
        return;
      }

      // Validate health status
      const validHealthStatuses = ['healthy', 'sick', 'under-treatment', 'quarantined', 'recovering'];
      const healthStatus = data.healthStatus?.toLowerCase() || 'healthy';
      
      if (!validHealthStatuses.includes(healthStatus)) {
        this.presentToast('Please enter a valid health status', 'warning');
        return;
      }

      console.log('Saving animal with health status:', healthStatus);

      const animalData: Livestock = {
        name: data.name,
        type: data.type,
        breed: data.breed,
        age: parseInt(data.age) || 0,
        weight: parseInt(data.weight) || 0,
        tagNumber: data.tagNumber || '',
        gender: gender as 'male' | 'female',
        healthStatus: healthStatus,
        lastVaccination: null,
        nextVaccination: null,
        isPregnant: false,
        notes: '',
        ownerId: currentUser.uid,
        updatedAt: new Date(),
        createdAt: undefined
      };

      if (existingAnimal && existingAnimal.id) {
        // Update existing animal
        const docRef = doc(this.firestore, 'livestock', existingAnimal.id);
        await updateDoc(docRef, { ...animalData });
        this.presentToast('Animal updated successfully', 'success');
      } else {
        // Add new animal
        animalData.createdAt = new Date();
        const livestockCollection = collection(this.firestore, 'livestock');
        await addDoc(livestockCollection, animalData);
        this.presentToast('Animal added successfully', 'success');
      }

      await this.loadLivestockData(); // Refresh the list
    } catch (error) {
      console.error('Error saving animal:', error);
      this.presentToast('Error saving animal', 'danger');
    }
  }

  async editAnimal(animal: Livestock) {
    await this.presentAddModal(animal);
  }

  async deleteAnimal(animal: Livestock) {
    const alert = await this.alertController.create({
      header: 'Confirm Delete',
      message: `Are you sure you want to delete ${animal.name || 'this animal'}? This action cannot be undone.`,
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Delete',
          role: 'destructive',
          handler: async () => {
            try {
              if (animal.id) {
                const docRef = doc(this.firestore, 'livestock', animal.id);
                await deleteDoc(docRef);
                this.presentToast('Animal deleted successfully', 'success');
                await this.loadLivestockData(); // Refresh the list
              }
            } catch (error) {
              console.error('Error deleting animal:', error);
              this.presentToast('Error deleting animal', 'danger');
            }
          }
        }
      ]
    });

    await alert.present();
  }

  viewAnimalDetails(animal: Livestock) {
    this.presentAnimalDetails(animal);
  }

  async presentAnimalDetails(animal: Livestock) {
    const alert = await this.alertController.create({
      header: animal.name || 'Animal Details',
      message: `
        <p><strong>Type:</strong> ${animal.type}</p>
        <p><strong>Breed:</strong> ${animal.breed}</p>
        <p><strong>Age:</strong> ${animal.age} years</p>
        <p><strong>Weight:</strong> ${animal.weight} kg</p>
        <p><strong>Gender:</strong> ${animal.gender || 'Not set'}</p>
        <p><strong>Tag Number:</strong> ${animal.tagNumber || 'Not set'}</p>
        <p><strong>Health Status:</strong> ${this.formatHealthStatus(animal.healthStatus)}</p>
        <p><strong>Last Vaccination:</strong> ${this.formatDate(animal.lastVaccination) || 'Not recorded'}</p>
        ${animal.isPregnant ? `<p><strong>Status:</strong> Pregnant - Due: ${this.formatDate(animal.expectedBirthDate)}</p>` : ''}
        ${animal.notes ? `<p><strong>Notes:</strong> ${animal.notes}</p>` : ''}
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

  // Helper Methods
  getAnimalEmoji(type: string): string {
    const emojiMap: { [key: string]: string } = {
      'cattle': '🐄',
      'sheep': '🐑',
      'goats': '🐐',
      'poultry': '🐔',
      'pigs': '🐖'
    };
    return emojiMap[type.toLowerCase()] || '🐾';
  }

  getGenderEmoji(gender: string): string {
    return gender === 'male' ? '♂' : gender === 'female' ? '♀' : '';
  }

  getHealthStatusClass(status: string): string {
    const statusMap: { [key: string]: string } = {
      'healthy': 'healthy',
      'Good': 'healthy',
      'sick': 'sick',
      'under-treatment': 'sick',
      'Under Treatment': 'sick',
      'quarantined': 'critical',
      'recovering': 'recovering'
    };
    return statusMap[status] || 'healthy';
  }

  getHealthBadgeColor(status: string): string {
    const colorMap: { [key: string]: string } = {
      'healthy': 'success',
      'Good': 'success',
      'sick': 'warning',
      'under-treatment': 'warning',
      'Under Treatment': 'warning',
      'quarantined': 'danger',
      'recovering': 'tertiary'
    };
    return colorMap[status] || 'medium';
  }

  formatHealthStatus(status: string): string {
    const statusMap: { [key: string]: string } = {
      'healthy': 'Healthy',
      'sick': 'Sick',
      'under-treatment': 'Under Treatment',
      'quarantined': 'Quarantined',
      'recovering': 'Recovering'
    };
    return statusMap[status] || status;
  }

  formatDate(date: any): string {
    if (!date) return 'Not set';
    
    try {
      const dateObj = date instanceof Date ? date : date.toDate();
      return dateObj.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch (error) {
      return 'Invalid date';
    }
  }

  // Quick Actions
  async performAction(action: string) {
    switch (action) {
      case 'addAnimal':
        await this.presentAddModal();
        break;
      case 'healthCheck':
        await this.presentHealthCheckAlert();
        break;
      case 'vaccination':
        await this.presentVaccinationAlert();
        break;
      case 'exportData':
        await this.exportLivestockData();
        break;
    }
  }

  async presentHealthCheckAlert() {
    const alert = await this.alertController.create({
      header: 'Health Check',
      message: 'Health check feature coming soon! You will be able to schedule health checks and track animal wellness.',
      buttons: ['OK']
    });
    await alert.present();
  }

  async presentVaccinationAlert() {
    const alert = await this.alertController.create({
      header: 'Vaccination Records',
      message: 'Vaccination tracking feature coming soon! Track vaccination schedules and history.',
      buttons: ['OK']
    });
    await alert.present();
  }

  async exportLivestockData() {
    this.presentToast('Export feature coming soon!', 'success');
  }

  async refreshData() {
    await this.loadLivestockData();
    this.presentToast('Livestock data refreshed', 'success');
  }

  async presentToast(message: string, color: string = 'success') {
    const toast = await this.toastController.create({
      message,
      duration: 3000,
      color,
      position: 'bottom'
    });
    await toast.present();
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe();
  }
}