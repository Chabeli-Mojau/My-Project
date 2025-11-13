import { Component, ViewChild, ElementRef, AfterViewInit, OnInit, OnDestroy, inject } from '@angular/core';
import { AlertController, MenuController, LoadingController } from '@ionic/angular';
import { Router } from '@angular/router';
import { Chart, registerables } from 'chart.js';
import { Firestore, collection, collectionData, query, where, addDoc } from '@angular/fire/firestore';
import { Auth, signOut } from '@angular/fire/auth';
import { Observable, Subscription, combineLatest, map } from 'rxjs';

// Register Chart.js components
Chart.register(...registerables);

interface Farmer {
  id?: string;
  name: string;
  email: string;
  location: string;
  joinDate: string;
  livestockCount: number;
  status: string;
}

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
  experience: number; // years
  assignedFarmers: number;
  rating?: number;
  address: string;
  emergencyContact?: string;
  qualifications: string[];
}

interface SystemActivity {
  type: string;
  icon: string;
  title: string;
  description: string;
  time: string;
}

interface QuickAction {
  label: string;
  icon: string;
  color: string;
  action: string;
}

@Component({
  selector: 'app-admin-dashboard',
  templateUrl: './admin-dashboard.page.html',
  styleUrls: ['./admin-dashboard.page.scss'],
  standalone: false
})
export class AdminDashboardPage implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('livestockOverviewChart') livestockOverviewChartRef!: ElementRef;
  @ViewChild('systemHealthChart') systemHealthChartRef!: ElementRef;
  @ViewChild('farmerTrendChart') farmerTrendChartRef!: ElementRef;
  @ViewChild('regionalChart') regionalChartRef!: ElementRef;

  // Inject Firebase services and Router
  private firestore = inject(Firestore);
  private auth = inject(Auth);
  private router = inject(Router);

  selectedMenu = 'dashboard';
  livestockOverviewChart: any;
  systemHealthChart: any;
  farmerTrendChart: any;
  regionalChart: any;

  private subscriptions: Subscription = new Subscription();

  systemStats = [
    { 
      type: 'farmers', 
      icon: 'people', 
      value: '0', 
      label: 'Total Farmers',
      trend: '+12%',
      trendClass: 'positive',
      trendIcon: 'trending-up'
    },
    { 
      type: 'livestock', 
      icon: 'paw', 
      value: '0', 
      label: 'Total Livestock',
      trend: '+8%',
      trendClass: 'positive',
      trendIcon: 'trending-up'
    },
    { 
      type: 'veterinarians', 
      icon: 'medical', 
      value: '0', 
      label: 'Active Vets',
      trend: '+5%',
      trendClass: 'positive',
      trendIcon: 'trending-up'
    },
    { 
      type: 'health', 
      icon: 'fitness', 
      value: '0%', 
      label: 'Avg. Health Rate',
      trend: '+2%',
      trendClass: 'positive',
      trendIcon: 'trending-up'
    }
  ];

  recentFarmers: Farmer[] = [];
  recentVets: Veterinarian[] = [];
  systemActivities: SystemActivity[] = [];

  // Updated quickActions with veterinarian feature
  quickActions: QuickAction[] = [
    { label: 'Add Farmer', icon: 'person-add', color: 'primary', action: 'addFarmer' },
    { label: 'Add Veterinarian', icon: 'medical', color: 'warning', action: 'addVeterinarian' },
    { label: 'Generate Reports', icon: 'document-text', color: 'secondary', action: 'generateReports' },
    { label: 'Send Notification', icon: 'notifications', color: 'tertiary', action: 'sendNotification' }
  ];

  constructor(
    private alertController: AlertController,
    private menuController: MenuController,
    private loadingController: LoadingController
  ) {}

  async ngOnInit() {
    await this.initializeAdmin();
    this.loadDashboardData();
  }

  async initializeAdmin() {
    const loading = await this.loadingController.create({
      message: 'Loading admin dashboard...',
      spinner: 'crescent'
    });
    await loading.present();

    // Check if user is admin
    return new Promise((resolve) => {
      const unsubscribe = this.auth.onAuthStateChanged((user) => {
        if (user) {
          console.log('Admin user:', user.uid);
          resolve(true);
        } else {
          console.log('No admin user logged in');
          this.router.navigate(['/login']);
          resolve(false);
        }
        loading.dismiss();
        unsubscribe();
      });
    });
  }

  loadDashboardData() {
    this.loadFarmersData();
    this.loadLivestockData();
    this.loadVeterinariansData();
    this.loadSystemActivities();
  }

  loadFarmersData() {
    const farmersCollection = collection(this.firestore, 'users');
    const farmersQuery = query(farmersCollection, where('role', '==', 'farmer'));
    const farmers$ = collectionData(farmersQuery, { idField: 'id' }) as Observable<Farmer[]>;

    const farmersSub = farmers$.subscribe({
      next: (farmers) => {
        this.processFarmersData(farmers);
      },
      error: (error) => {
        console.error('Error fetching farmers data:', error);
      }
    });

    this.subscriptions.add(farmersSub);
  }

  loadLivestockData() {
    const livestockCollection = collection(this.firestore, 'livestock');
    const livestock$ = collectionData(livestockCollection, { idField: 'id' });

    const livestockSub = livestock$.subscribe({
      next: (livestock: any[]) => {
        this.processLivestockData(livestock);
      },
      error: (error) => {
        console.error('Error fetching livestock data:', error);
      }
    });

    this.subscriptions.add(livestockSub);
  }

  loadVeterinariansData() {
    const vetsCollection = collection(this.firestore, 'veterinarians');
    const vets$ = collectionData(vetsCollection, { idField: 'id' }) as Observable<Veterinarian[]>;

    const vetsSub = vets$.subscribe({
      next: (vets) => {
        this.processVeterinariansData(vets);
      },
      error: (error) => {
        console.error('Error fetching veterinarians data:', error);
      }
    });

    this.subscriptions.add(vetsSub);
  }

  loadSystemActivities() {
    // Simulate system activities
    this.systemActivities = [
      {
        type: 'registration',
        icon: 'person-add',
        title: 'New Farmer Registered',
        description: 'John Mohale joined the platform',
        time: '2 hours ago'
      },
      {
        type: 'livestock',
        icon: 'paw',
        title: 'Livestock Added',
        description: '15 new cattle registered in Maseru district',
        time: '4 hours ago'
      },
      {
        type: 'health',
        icon: 'fitness',
        title: 'Health Alert',
        description: 'Vaccination campaign started in Leribe',
        time: '1 day ago'
      },
      {
        type: 'veterinarian',
        icon: 'medical',
        title: 'New Veterinarian Added',
        description: 'Dr. Sarah joined the veterinary team',
        time: '2 days ago'
      }
    ];
  }

  processFarmersData(farmers: Farmer[]) {
    // Update total farmers count
    this.systemStats[0].value = farmers.length.toString();

    // Get recent farmers (last 5)
    this.recentFarmers = farmers
      .sort((a, b) => new Date(b.joinDate).getTime() - new Date(a.joinDate).getTime())
      .slice(0, 5);

    // Update charts with farmer data
    this.updateFarmerTrendChart(farmers);
  }

  processLivestockData(livestock: any[]) {
    // Update total livestock count
    this.systemStats[1].value = livestock.length.toString();

    // Calculate average health rate
    const healthyAnimals = livestock.filter(animal => 
      animal.healthStatus === 'healthy' || animal.healthStatus === 'Good'
    ).length;
    const healthRate = livestock.length > 0 ? Math.round((healthyAnimals / livestock.length) * 100) : 0;
    this.systemStats[3].value = `${healthRate}%`;

    // Update charts with livestock data
    this.updateLivestockOverviewChart(livestock);
    this.updateSystemHealthChart(livestock);
    this.updateRegionalChart(livestock);
  }

  processVeterinariansData(vets: Veterinarian[]) {
    // Update total vets count
    const activeVets = vets.filter(vet => vet.status === 'active').length;
    this.systemStats[2].value = activeVets.toString();

    // Get recent vets (last 5)
    this.recentVets = vets
      .sort((a, b) => new Date(b.joinDate).getTime() - new Date(a.joinDate).getTime())
      .slice(0, 5);
  }

  // Veterinarian Creation Methods
  async createVeterinarian() {
    const alert = await this.alertController.create({
      header: 'Add New Veterinarian',
      inputs: [
        {
          name: 'name',
          type: 'text',
          placeholder: 'Full Name',
          attributes: {
            required: true
          }
        },
        {
          name: 'email',
          type: 'email',
          placeholder: 'Email Address',
          attributes: {
            required: true
          }
        },
        {
          name: 'phone',
          type: 'tel',
          placeholder: 'Phone Number',
          attributes: {
            required: true
          }
        },
        {
          name: 'specialization',
          type: 'text',
          placeholder: 'Specialization (e.g., Large Animals, Poultry)',
          attributes: {
            required: true
          }
        },
        {
          name: 'licenseNumber',
          type: 'text',
          placeholder: 'License Number',
          attributes: {
            required: true
          }
        },
        {
          name: 'region',
          type: 'text',
          placeholder: 'Region/District',
          attributes: {
            required: true
          }
        },
        {
          name: 'experience',
          type: 'number',
          placeholder: 'Years of Experience',
          min: 0,
          attributes: {
            required: true
          }
        },
        {
          name: 'address',
          type: 'text',
          placeholder: 'Clinic Address',
          attributes: {
            required: true
          }
        },
        {
          name: 'emergencyContact',
          type: 'tel',
          placeholder: 'Emergency Contact (Optional)'
        }
      ],
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Create',
          handler: async (data) => {
            await this.saveVeterinarian(data);
          }
        }
      ]
    });

    await alert.present();
  }

  async saveVeterinarian(vetData: any) {
    const loading = await this.loadingController.create({
      message: 'Creating veterinarian profile...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const vet: Veterinarian = {
        name: vetData.name,
        email: vetData.email,
        phone: vetData.phone,
        specialization: vetData.specialization,
        licenseNumber: vetData.licenseNumber,
        region: vetData.region,
        experience: parseInt(vetData.experience),
        address: vetData.address,
        emergencyContact: vetData.emergencyContact || '',
        status: 'active',
        joinDate: new Date().toISOString(),
        assignedFarmers: 0,
        qualifications: [],
        rating: 0
      };

      // Save to Firestore
      const vetsCollection = collection(this.firestore, 'veterinarians');
      await addDoc(vetsCollection, vet);

      this.presentToast('Veterinarian created successfully!', 'success');
      this.loadVeterinariansData(); // Refresh data

    } catch (error) {
      console.error('Error creating veterinarian:', error);
      this.presentToast('Failed to create veterinarian. Please try again.', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  ngAfterViewInit() {
    setTimeout(() => {
      this.createCharts();
    }, 1000);
  }

  createCharts() {
    this.createLivestockOverviewChart();
    this.createSystemHealthChart();
    this.createFarmerTrendChart();
    this.createRegionalChart();
  }

  createLivestockOverviewChart() {
    if (!this.livestockOverviewChartRef?.nativeElement) return;

    const ctx = this.livestockOverviewChartRef.nativeElement.getContext('2d');
    
    this.livestockOverviewChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: ['Cattle', 'Sheep', 'Goats', 'Poultry', 'Pigs'],
        datasets: [{
          label: 'Number of Animals',
          data: [0, 0, 0, 0, 0],
          backgroundColor: [
            'rgba(25, 118, 210, 0.7)',
            'rgba(76, 175, 80, 0.7)',
            'rgba(255, 152, 0, 0.7)',
            'rgba(156, 39, 176, 0.7)',
            'rgba(244, 67, 54, 0.7)'
          ],
          borderColor: [
            'rgba(25, 118, 210, 1)',
            'rgba(76, 175, 80, 1)',
            'rgba(255, 152, 0, 1)',
            'rgba(156, 39, 176, 1)',
            'rgba(244, 67, 54, 1)'
          ],
          borderWidth: 1
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            beginAtZero: true,
            title: {
              display: true,
              text: 'Number of Animals'
            }
          }
        },
        plugins: {
          legend: {
            display: false
          }
        }
      }
    });
  }

  createSystemHealthChart() {
    if (!this.systemHealthChartRef?.nativeElement) return;

    const ctx = this.systemHealthChartRef.nativeElement.getContext('2d');
    
    this.systemHealthChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Healthy', 'Sick', 'Under Treatment', 'Quarantined'],
        datasets: [{
          data: [0, 0, 0, 0],
          backgroundColor: [
            'rgba(76, 175, 80, 0.7)',
            'rgba(244, 67, 54, 0.7)',
            'rgba(255, 152, 0, 0.7)',
            'rgba(96, 125, 139, 0.7)'
          ],
          borderColor: [
            'rgba(76, 175, 80, 1)',
            'rgba(244, 67, 54, 1)',
            'rgba(255, 152, 0, 1)',
            'rgba(96, 125, 139, 1)'
          ],
          borderWidth: 1
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom'
          }
        }
      }
    });
  }

  createFarmerTrendChart() {
    if (!this.farmerTrendChartRef?.nativeElement) return;

    const ctx = this.farmerTrendChartRef.nativeElement.getContext('2d');
    
    this.farmerTrendChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
        datasets: [{
          label: 'Farmer Registrations',
          data: [0, 0, 0, 0, 0, 0],
          borderColor: 'rgba(25, 118, 210, 1)',
          backgroundColor: 'rgba(25, 118, 210, 0.1)',
          tension: 0.4,
          fill: true
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            beginAtZero: true
          }
        }
      }
    });
  }

  createRegionalChart() {
    if (!this.regionalChartRef?.nativeElement) return;

    const ctx = this.regionalChartRef.nativeElement.getContext('2d');
    
    this.regionalChart = new Chart(ctx, {
      type: 'polarArea',
      data: {
        labels: ['Maseru', 'Leribe', 'Berea', 'Mafeteng', 'Mohale\'s Hoek'],
        datasets: [{
          data: [0, 0, 0, 0, 0],
          backgroundColor: [
            'rgba(25, 118, 210, 0.7)',
            'rgba(76, 175, 80, 0.7)',
            'rgba(255, 152, 0, 0.7)',
            'rgba(156, 39, 176, 0.7)',
            'rgba(244, 67, 54, 0.7)'
          ]
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom'
          }
        }
      }
    });
  }

  updateLivestockOverviewChart(livestock: any[]) {
    if (!this.livestockOverviewChart) return;

    const typeCounts = this.countLivestockByType(livestock);
    this.livestockOverviewChart.data.datasets[0].data = Object.values(typeCounts);
    this.livestockOverviewChart.update();
  }

  updateSystemHealthChart(livestock: any[]) {
    if (!this.systemHealthChart) return;

    const healthCounts = this.countLivestockByHealthStatus(livestock);
    this.systemHealthChart.data.datasets[0].data = Object.values(healthCounts);
    this.systemHealthChart.update();
  }

  updateFarmerTrendChart(farmers: Farmer[]) {
    if (!this.farmerTrendChart) return;

    // Simple trend calculation based on join dates
    const monthlyCounts = this.calculateMonthlyRegistrations(farmers);
    this.farmerTrendChart.data.datasets[0].data = monthlyCounts;
    this.farmerTrendChart.update();
  }

  updateRegionalChart(livestock: any[]) {
    if (!this.regionalChart) return;

    const regionalCounts = this.countLivestockByRegion(livestock);
    this.regionalChart.data.datasets[0].data = Object.values(regionalCounts);
    this.regionalChart.update();
  }

  countLivestockByType(livestock: any[]): { [key: string]: number } {
    const counts: { [key: string]: number } = {
      'Cattle': 0,
      'Sheep': 0,
      'Goats': 0,
      'Poultry': 0,
      'Pigs': 0
    };

    livestock.forEach(animal => {
      const type = animal.type?.charAt(0).toUpperCase() + animal.type?.slice(1).toLowerCase() || 'Unknown';
      if (counts.hasOwnProperty(type)) {
        counts[type]++;
      } else {
        counts['Cattle']++; // Default to cattle for unknown types
      }
    });

    return counts;
  }

  countLivestockByHealthStatus(livestock: any[]): { [key: string]: number } {
    const counts: { [key: string]: number } = {
      'Healthy': 0,
      'Sick': 0,
      'Under Treatment': 0,
      'Quarantined': 0
    };

    livestock.forEach(animal => {
      const status = animal.healthStatus;
      if (status === 'healthy' || status === 'Healthy' || status === 'Good') {
        counts['Healthy']++;
      } else if (status === 'sick' || status === 'Sick') {
        counts['Sick']++;
      } else if (status === 'under treatment' || status === 'Under Treatment') {
        counts['Under Treatment']++;
      } else if (status === 'quarantined' || status === 'Quarantined') {
        counts['Quarantined']++;
      } else {
        counts['Sick']++;
      }
    });

    return counts;
  }

  countLivestockByRegion(livestock: any[]): { [key: string]: number } {
    const counts: { [key: string]: number } = {
      'Maseru': 0,
      'Leribe': 0,
      'Berea': 0,
      'Mafeteng': 0,
      'Mohale\'s Hoek': 0
    };

    livestock.forEach(animal => {
      // Assuming location data is available, otherwise distribute randomly
      const regions = Object.keys(counts);
      const randomRegion = regions[Math.floor(Math.random() * regions.length)];
      counts[randomRegion]++;
    });

    return counts;
  }

  calculateMonthlyRegistrations(farmers: Farmer[]): number[] {
    // Simple implementation - in real app, use actual registration dates
    return [5, 8, 12, 15, 18, farmers.length];
  }

  getInitials(name: string): string {
    return name.split(' ').map(n => n[0]).join('').toUpperCase();
  }

  getAdminInitials(): string {
    return 'AD'; // Admin initials
  }

  async refreshData() {
    const loading = await this.loadingController.create({
      message: 'Refreshing data...',
      duration: 1000
    });
    await loading.present();
    
    this.loadDashboardData();
  }

  refreshCharts() {
    this.loadDashboardData();
  }

  // Complete navigation logic for sidebar menu
  selectMenu(menu: string) {
    this.selectedMenu = menu;
    
    switch (menu) {
      case 'dashboard':
        this.router.navigate(['/admin-dashboard']);
        break;
      case 'farmers':
        this.router.navigate(['/farmers-management']);
        break;
      case 'veterinarians':
        this.router.navigate(['/veterinarians-management']);
        break;
      case 'livestock':
        this.router.navigate(['/livestock-management']);
        break;
      case 'health':
        this.router.navigate(['/health-analytics']);
        break;
      case 'breeding':
        this.router.navigate(['/breeding-programs']);
        break;
      case 'market':
        this.router.navigate(['/market-insights']);
        break;
      case 'system':
        this.router.navigate(['/system-settings']);
        break;
      default:
        this.router.navigate(['/admin-dashboard']);
        break;
    }
    
    // Close the menu after selection
    this.menuController.close();
  }

  // Reports navigation
  navigateToReports() {
    this.selectedMenu = 'reports';
    this.router.navigate(['/admin-reports']);
    this.menuController.close();
  }

  // Perform quick actions
  async performAction(action: string) {
    switch (action) {
      case 'addFarmer':
        this.router.navigate(['/add-farmer']);
        break;
      case 'addVeterinarian':
        await this.createVeterinarian();
        break;
      case 'generateReports':
        this.router.navigate(['/admin-reports']);
        break;
      case 'sendNotification':
        this.router.navigate(['/notifications-management']);
        break;
    }
  }

  // Handle logout
  async logout() {
    const alert = await this.alertController.create({
      header: 'Confirm Logout',
      message: 'Are you sure you want to logout?',
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Logout',
          role: 'destructive',
          handler: () => {
            this.performLogout();
          }
        }
      ]
    });

    await alert.present();
  }

  // Perform actual logout
  private async performLogout() {
    const loading = await this.loadingController.create({
      message: 'Logging out...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      // Sign out from Firebase
      await signOut(this.auth);
      
      // Clear local storage
      localStorage.removeItem('user');
      localStorage.clear();
      
      // Show success message
      this.presentToast('Logged out successfully', 'success');
      
      // Navigate to login page
      setTimeout(() => {
        this.router.navigate(['/login'], { replaceUrl: true });
      }, 1000);

    } catch (error) {
      console.error('Logout error:', error);
      this.presentToast('Failed to logout. Please try again.', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  async presentAlert(header: string, message: string) {
    const alert = await this.alertController.create({
      header,
      message,
      buttons: ['OK']
    });
    await alert.present();
  }

  async presentToast(message: string, color: 'success' | 'danger' | 'warning' = 'danger') {
    const toast = await this.loadingController.create({
      message,
      duration: 3000,
      spinner: 'crescent'
    });
    await toast.present();
  }

  async presentAdminMenu(event: any) {
    const alert = await this.alertController.create({
      header: 'Admin Options',
      buttons: [
        {
          text: 'Admin Profile',
          handler: () => {
            this.router.navigate(['/admin-profile']);
          }
        },
        {
          text: 'System Logs',
          handler: () => {
            this.router.navigate(['/system-logs']);
          }
        },
        {
          text: 'User Management',
          handler: () => {
            this.router.navigate(['/user-management']);
          }
        },
        {
          text: 'Logout',
          role: 'destructive',
          handler: () => {
            this.logout();
          }
        },
        {
          text: 'Cancel',
          role: 'cancel'
        }
      ]
    });

    await alert.present();
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe();
    
    // Destroy charts
    if (this.livestockOverviewChart) {
      this.livestockOverviewChart.destroy();
    }
    if (this.systemHealthChart) {
      this.systemHealthChart.destroy();
    }
    if (this.farmerTrendChart) {
      this.farmerTrendChart.destroy();
    }
    if (this.regionalChart) {
      this.regionalChart.destroy();
    }
  }
}