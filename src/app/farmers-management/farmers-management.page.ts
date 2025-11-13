import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController, LoadingController, ToastController } from '@ionic/angular';
import { Firestore, collection, collectionData, doc, updateDoc, deleteDoc, query, where, orderBy } from '@angular/fire/firestore';
import { Auth } from '@angular/fire/auth';
import { Observable, Subscription } from 'rxjs';

interface Farmer {
  id?: string;
  uid: string;
  name: string;
  surname: string;
  email: string;
  contact: string;
  address: string;
  nationalId: string;
  role: string;
  farmName: string;
  farmLocation: string;
  farmSize: number;
  farmType: string;
  yearsFarming: number;
  livestockTypes: string[];
  totalAnimals: number;
  status: string;
  createdAt: string;
  lastLogin: string;
  profileImage?: string;
}

interface FarmerFilter {
  status: string;
  location: string;
  farmType: string;
}

@Component({
  selector: 'app-farmers-management',
  templateUrl: './farmers-management.page.html',
  styleUrls: ['./farmers-management.page.scss'],
  standalone: false
})
export class FarmersManagementPage implements OnInit, OnDestroy {
  farmers: Farmer[] = [];
  filteredFarmers: Farmer[] = [];
  isLoading = false;
  searchQuery = '';
  
  // Filters
  filter: FarmerFilter = {
    status: 'all',
    location: 'all',
    farmType: 'all'
  };

  // Options for filters
  statuses = [
    { value: 'all', label: 'All Status' },
    { value: 'active', label: 'Active' },
    { value: 'inactive', label: 'Inactive' },
    { value: 'suspended', label: 'Suspended' },
    { value: 'pending', label: 'Pending' }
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

  farmTypes = [
    { value: 'all', label: 'All Farm Types' },
    { value: 'Dairy Farm', label: 'Dairy Farm' },
    { value: 'Beef Farm', label: 'Beef Farm' },
    { value: 'Poultry Farm', label: 'Poultry Farm' },
    { value: 'Sheep Farm', label: 'Sheep Farm' },
    { value: 'Goat Farm', label: 'Goat Farm' },
    { value: 'Mixed Livestock', label: 'Mixed Livestock' },
    { value: 'Organic Farm', label: 'Organic Farm' },
    { value: 'Commercial Farm', label: 'Commercial Farm' },
    { value: 'Subsistence Farm', label: 'Subsistence Farm' }
  ];

  // Statistics
  stats = {
    total: 0,
    active: 0,
    inactive: 0,
    suspended: 0,
    pending: 0
  };

  private firestore = inject(Firestore);
  private auth = inject(Auth);
  private router = inject(Router);
  private subscriptions: Subscription = new Subscription();

  constructor(
    private alertController: AlertController,
    private loadingController: LoadingController,
    private toastController: ToastController
  ) {}

  ngOnInit() {
    this.loadFarmers();
  }

  async loadFarmers() {
    this.isLoading = true;
    const loading = await this.loadingController.create({
      message: 'Loading farmers data...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const farmersCollection = collection(this.firestore, 'users');
      const farmersQuery = query(
        farmersCollection, 
        where('role', '==', 'farmer'),
        orderBy('createdAt', 'desc')
      );
      
      const farmers$ = collectionData(farmersQuery, { idField: 'id' }) as Observable<Farmer[]>;
      
      const farmersSub = farmers$.subscribe({
        next: (farmers) => {
          this.farmers = farmers;
          this.applyFilters();
          this.calculateStats();
          this.isLoading = false;
        },
        error: (error) => {
          console.error('Error loading farmers:', error);
          this.showToast('Failed to load farmers data', 'danger');
          this.isLoading = false;
        }
      });

      this.subscriptions.add(farmersSub);
    } catch (error) {
      console.error('Error loading farmers:', error);
      this.showToast('Failed to load farmers data', 'danger');
      this.isLoading = false;
    } finally {
      loading.dismiss();
    }
  }

  applyFilters() {
    this.filteredFarmers = this.farmers.filter(farmer => {
      // Search filter
      const matchesSearch = !this.searchQuery || 
        farmer.name.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        farmer.surname.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        farmer.email.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        farmer.farmName.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        farmer.nationalId.includes(this.searchQuery);

      // Status filter
      const matchesStatus = this.filter.status === 'all' || farmer.status === this.filter.status;

      // Location filter
      const matchesLocation = this.filter.location === 'all' || farmer.farmLocation === this.filter.location;

      // Farm type filter
      const matchesFarmType = this.filter.farmType === 'all' || farmer.farmType === this.filter.farmType;

      return matchesSearch && matchesStatus && matchesLocation && matchesFarmType;
    });
  }

  calculateStats() {
    this.stats = {
      total: this.farmers.length,
      active: this.farmers.filter(farmer => farmer.status === 'active').length,
      inactive: this.farmers.filter(farmer => farmer.status === 'inactive').length,
      suspended: this.farmers.filter(farmer => farmer.status === 'suspended').length,
      pending: this.farmers.filter(farmer => farmer.status === 'pending').length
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
      status: 'all',
      location: 'all',
      farmType: 'all'
    };
    this.searchQuery = '';
    this.applyFilters();
  }

  getStatusColor(status: string): string {
    switch (status) {
      case 'active': return 'success';
      case 'inactive': return 'medium';
      case 'suspended': return 'danger';
      case 'pending': return 'warning';
      default: return 'medium';
    }
  }

  getInitials(name: string, surname: string): string {
    return `${name?.charAt(0) || ''}${surname?.charAt(0) || ''}`.toUpperCase();
  }

  async viewFarmerDetails(farmer: Farmer) {
    const alert = await this.alertController.create({
      header: `${farmer.name} ${farmer.surname}`,
      message: `
        <div class="farmer-details">
          <p><strong>Email:</strong> ${farmer.email}</p>
          <p><strong>Contact:</strong> ${farmer.contact}</p>
          <p><strong>National ID:</strong> ${farmer.nationalId}</p>
          <p><strong>Address:</strong> ${farmer.address}</p>
          <p><strong>Farm Name:</strong> ${farmer.farmName}</p>
          <p><strong>Farm Location:</strong> ${farmer.farmLocation}</p>
          <p><strong>Farm Type:</strong> ${farmer.farmType}</p>
          <p><strong>Farm Size:</strong> ${farmer.farmSize} hectares</p>
          <p><strong>Years Farming:</strong> ${farmer.yearsFarming} years</p>
          <p><strong>Livestock Types:</strong> ${farmer.livestockTypes?.join(', ') || 'None'}</p>
          <p><strong>Total Animals:</strong> ${farmer.totalAnimals || 0}</p>
          <p><strong>Status:</strong> <ion-badge color="${this.getStatusColor(farmer.status)}">${farmer.status}</ion-badge></p>
          <p><strong>Member Since:</strong> ${farmer.createdAt ? new Date(farmer.createdAt).toLocaleDateString() : 'Unknown'}</p>
          <p><strong>Last Login:</strong> ${farmer.lastLogin ? new Date(farmer.lastLogin).toLocaleDateString() : 'Never'}</p>
        </div>
      `,
      buttons: [
        {
          text: 'Edit',
          handler: () => {
            this.editFarmer(farmer);
          }
        },
        {
          text: 'View Livestock',
          handler: () => {
            this.viewFarmerLivestock(farmer);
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

  async editFarmer(farmer: Farmer) {
    // For now, show an alert. In a real app, you'd navigate to an edit page
    const alert = await this.alertController.create({
      header: 'Edit Farmer',
      message: `Edit functionality for ${farmer.name} ${farmer.surname} would open here.`,
      buttons: ['OK']
    });

    await alert.present();
  }

  async viewFarmerLivestock(farmer: Farmer) {
    // Navigate to livestock management with farmer filter
    this.router.navigate(['/livestock-management'], {
      queryParams: { farmerId: farmer.uid }
    });
  }

  async updateFarmerStatus(farmer: Farmer, newStatus: string) {
    const alert = await this.alertController.create({
      header: 'Update Status',
      message: `Are you sure you want to change ${farmer.name}'s status to ${newStatus}?`,
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Update',
          handler: async () => {
            await this.performStatusUpdate(farmer, newStatus);
          }
        }
      ]
    });

    await alert.present();
  }

  private async performStatusUpdate(farmer: Farmer, newStatus: string) {
    const loading = await this.loadingController.create({
      message: 'Updating status...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      if (!farmer.id) {
        throw new Error('Farmer ID is missing');
      }

      const farmerDocRef = doc(this.firestore, 'users', farmer.id);
      await updateDoc(farmerDocRef, {
        status: newStatus,
        updatedAt: new Date().toISOString()
      });

      this.showToast(`Status updated to ${newStatus}`, 'success');
      // Reload data to reflect changes
      this.loadFarmers();
    } catch (error) {
      console.error('Error updating status:', error);
      this.showToast('Failed to update status', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  async deleteFarmer(farmer: Farmer) {
    const alert = await this.alertController.create({
      header: 'Delete Farmer',
      message: `Are you sure you want to delete ${farmer.name} ${farmer.surname}? This will remove all their data and cannot be undone.`,
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Delete',
          role: 'destructive',
          handler: () => {
            this.performDelete(farmer);
          }
        }
      ]
    });

    await alert.present();
  }

  private async performDelete(farmer: Farmer) {
    const loading = await this.loadingController.create({
      message: 'Deleting farmer...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      if (!farmer.id) {
        throw new Error('Farmer ID is missing');
      }

      const farmerDocRef = doc(this.firestore, 'users', farmer.id);
      await deleteDoc(farmerDocRef);

      this.showToast('Farmer deleted successfully', 'success');
      // Reload data to reflect changes
      this.loadFarmers();
    } catch (error) {
      console.error('Error deleting farmer:', error);
      this.showToast('Failed to delete farmer', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  async sendMessageToFarmer(farmer: Farmer) {
    const alert = await this.alertController.create({
      header: 'Send Message',
      subHeader: `To: ${farmer.name} ${farmer.surname}`,
      inputs: [
        {
          name: 'message',
          type: 'textarea',
          placeholder: 'Enter your message here...',
          attributes: {
            rows: 5
          }
        }
      ],
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Send',
          handler: (data) => {
            this.performSendMessage(farmer, data.message);
          }
        }
      ]
    });

    await alert.present();
  }

  private async performSendMessage(farmer: Farmer, message: string) {
    const loading = await this.loadingController.create({
      message: 'Sending message...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      // Simulate sending message
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // In a real app, you would:
      // 1. Save the message to Firestore
      // 2. Send email/SMS notification
      // 3. Trigger push notification
      
      this.showToast(`Message sent to ${farmer.name}`, 'success');
    } catch (error) {
      console.error('Error sending message:', error);
      this.showToast('Failed to send message', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  exportToCSV() {
    const headers = ['Name', 'Email', 'Contact', 'Farm Name', 'Farm Location', 'Farm Type', 'Status', 'Total Animals', 'Join Date'];
    const csvData = this.filteredFarmers.map(farmer => [
      `${farmer.name} ${farmer.surname}`,
      farmer.email,
      farmer.contact,
      farmer.farmName,
      farmer.farmLocation,
      farmer.farmType,
      farmer.status,
      farmer.totalAnimals?.toString() || '0',
      farmer.createdAt ? new Date(farmer.createdAt).toLocaleDateString() : 'Unknown'
    ]);

    const csvContent = [headers, ...csvData]
      .map(row => row.map(field => `"${field}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `farmers-data-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    window.URL.revokeObjectURL(url);

    this.showToast('Farmers data exported to CSV', 'success');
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

  addNewFarmer() {
    this.router.navigate(['/add-farmer']);
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe();
  }
}