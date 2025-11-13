import { Component, ViewChild, ElementRef, AfterViewInit, OnInit, OnDestroy, inject } from '@angular/core';
import { AlertController, MenuController, LoadingController, ModalController, ToastController } from '@ionic/angular';
import { Router } from '@angular/router';
import { Chart, registerables } from 'chart.js';
import { Firestore, collection, collectionData, query, where, addDoc, doc, updateDoc, deleteDoc, orderBy } from '@angular/fire/firestore';
import { Auth, authState } from '@angular/fire/auth';
import { Observable, Subscription, combineLatest, map, firstValueFrom } from 'rxjs';

// Register Chart.js components
Chart.register(...registerables);

interface Livestock {
  id?: string;
  type: string;
  healthStatus: string;
  breed: string;
  age: number;
  weight: number;
  lastVaccination: Date;
  nextVaccination: Date;
  isPregnant: boolean;
  expectedBirthDate?: Date;
  ownerId: string;
}

interface BreedingRecord {
  id?: string;
  animalId: string;
  expectedBirthDate: Date;
  status: string;
  ownerId: string;
}

interface SaleRecord {
  id?: string;
  animalId: string;
  saleDate: Date;
  price: number;
  buyer: string;
  ownerId: string;
}

interface AdminReport {
  id?: string;
  title: string;
  content: string;
  category: string;
  date: any;
  author: string;
  priority: 'low' | 'medium' | 'high';
  isRead: boolean;
}

interface VeterinarianAppointment {
  id?: string;
  farmerName: string;
  farmerId: string;
  animalIds: string[];
  animalNames: string[];
  appointmentDate: any;
  reason: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  notes?: string;
  createdAt: any;
}

@Component({
  selector: 'app-farmer-dashboard',
  templateUrl: './farmer-dashboard.page.html',
  styleUrls: ['./farmer-dashboard.page.scss'],
  standalone: false
})
export class FarmerDashboardPage implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('livestockChart') livestockChartRef!: ElementRef;
  @ViewChild('healthChart') healthChartRef!: ElementRef;

  selectedMenu = 'dashboard';
  livestockChart: any;
  healthChart: any;
  currentUserId: string = '';
  currentUser: any = null;
  private subscriptions: Subscription = new Subscription();

  // Menu items that match your HTML structure
  menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: 'stats-chart', active: true },
    { id: 'livestock', label: 'My Livestock', icon: 'paw', active: false },
    { id: 'health', label: 'Health Records', icon: 'fitness', active: false },
    { id: 'breeding', label: 'Breeding Cycle', icon: 'heart', active: false },
    { id: 'feeding', label: 'Feeding Schedule', icon: 'restaurant', active: false },
    { id: 'market', label: 'Market Access', icon: 'cart', active: false },
    { id: 'reports', label: 'Admin Reports', icon: 'document', active: false },
    { id: 'veterinarian', label: 'Book Vet', icon: 'medkit', active: false },
    { id: 'notifications', label: 'Notifications', icon: 'notifications', active: false }
  ];

  // Initialize with default values that will be updated from Firebase
  stats = [
    { type: 'cattle', icon: 'paw', value: '0', label: 'Total Livestock' },
    { type: 'health', icon: 'fitness', value: '0%', label: 'Healthy Animals' },
    { type: 'breeding', icon: 'heart', value: '0', label: 'Expected Births' },
    { type: 'finance', icon: 'cash', value: 'M 0', label: 'Projected Income' }
  ];

  recentActivities = [
    { 
      type: 'vaccination', 
      icon: 'fitness', 
      title: 'Loading...', 
      description: 'Fetching your recent activities',
      time: 'Just now'
    }
  ];

  // Add quick actions for the dashboard
  quickActions = [
    { label: 'My Livestock', icon: 'paw', color: 'primary', action: 'viewLivestock' },
    { label: 'Health Records', icon: 'fitness', color: 'success', action: 'healthRecords' },
    { label: 'Book Vet', icon: 'medkit', color: 'tertiary', action: 'bookVet' },
    { label: 'View Reports', icon: 'document', color: 'warning', action: 'viewReports' }
  ];

  // Admin Reports
  adminReports: AdminReport[] = [];
  unreadReportsCount: number = 0;

  // Veterinarian Appointments
  vetAppointments: VeterinarianAppointment[] = [];
  upcomingAppointments: VeterinarianAppointment[] = [];

  private firestore = inject(Firestore);
  private auth = inject(Auth);

  constructor(
    private alertController: AlertController,
    private menuController: MenuController,
    private loadingController: LoadingController,
    private router: Router,
    private modalController: ModalController,
    private toastController: ToastController
  ) {}

  async ngOnInit() {
    await this.initializeUser();
    this.loadDashboardData();
    this.loadAdminReports();
    this.loadVetAppointments();
  }

  async initializeUser() {
    const loading = await this.loadingController.create({
      message: 'Loading your dashboard...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const user = await firstValueFrom(authState(this.auth));
      
      if (user) {
        this.currentUserId = user.uid;
        this.currentUser = user;
        console.log('User ID:', this.currentUserId);
        return true;
      } else {
        console.log('No user logged in');
        this.router.navigate(['/login']);
        return false;
      }
    } catch (error) {
      console.error('Error initializing user:', error);
      return false;
    } finally {
      loading.dismiss();
    }
  }

  // ========== SIDEBAR NAVIGATION METHODS ==========

  selectMenu(menuId: string) {
    console.log('Selected menu:', menuId);
    
    this.menuItems.forEach(item => {
      item.active = item.id === menuId;
    });

    this.selectedMenu = menuId;

    switch (menuId) {
      case 'dashboard':
        this.loadDashboardData();
        break;
      case 'livestock':
        this.navigateToLivestock();
        break;
      case 'health':
        this.navigateToHealthRecords();
        break;
      case 'breeding':
        this.navigateToBreeding();
        break;
      case 'feeding':
        this.navigateToFeedingSchedule();
        break;
      case 'market':
        this.navigateToMarketAccess();
        break;
      case 'reports':
        this.navigateToReports(); // This will now go to farmer-reports
        break;
      case 'veterinarian':
        this.navigateToVeterinarian();
        break;
      case 'notifications':
        this.navigateToNotifications();
        break;
      default:
        console.log('Unknown menu item:', menuId);
    }

    this.menuController.close();
  }

  navigateToLivestock() {
    this.router.navigate(['/farmer-livestock']);
  }

  navigateToHealthRecords() {
    this.router.navigate(['/health-records']);
  }

  navigateToBreeding() {
    this.router.navigate(['/breeding-cycle']);
  }

  navigateToFeedingSchedule() {
    this.router.navigate(['/feeding-schedule']);
  }

  navigateToMarketAccess() {
    this.router.navigate(['/market-access']);
  }

  // UPDATED: Link to existing farmer-reports page
  navigateToReports() {
    this.router.navigate(['/farmer-reports']);
  }

  navigateToVeterinarian() {
    this.router.navigate(['/farmer-appointments']);
  }

  navigateToNotifications() {
    this.router.navigate(['/farmer-notifications']);
  }

  isMenuItemActive(menuId: string): boolean {
    return this.selectedMenu === menuId;
  }

  // Quick action handler
  async performAction(action: string) {
    switch (action) {
      case 'viewLivestock':
        this.selectMenu('livestock');
        break;
      case 'healthRecords':
        this.selectMenu('health');
        break;
      case 'bookVet':
        this.selectMenu('veterinarian');
        break;
      case 'viewReports':
        this.selectMenu('reports'); // This will trigger navigateToReports()
        break;
    }
  }

  // ========== DASHBOARD DATA METHODS ==========

  loadDashboardData() {
    if (!this.currentUserId) {
      console.error('No user ID available');
      return;
    }

    const livestockCollection = collection(this.firestore, 'livestock');
    const livestockQuery = query(livestockCollection, where('ownerId', '==', this.currentUserId));
    const livestock$ = collectionData(livestockQuery, { idField: 'id' }) as Observable<Livestock[]>;

    const breedingCollection = collection(this.firestore, 'breedingRecords');
    const breedingQuery = query(breedingCollection, where('ownerId', '==', this.currentUserId));
    const breeding$ = collectionData(breedingQuery, { idField: 'id' }) as Observable<BreedingRecord[]>;

    const salesCollection = collection(this.firestore, 'sales');
    const salesQuery = query(salesCollection, where('ownerId', '==', this.currentUserId));
    const sales$ = collectionData(salesQuery, { idField: 'id' }) as Observable<SaleRecord[]>;

    const combined$ = combineLatest([livestock$, breeding$, sales$]).pipe(
      map(([livestock, breedingRecords, sales]) => {
        return {
          livestock,
          breedingRecords,
          sales
        };
      })
    );

    const dataSub = combined$.subscribe({
      next: (data) => {
        this.processDashboardData(data);
        this.updateCharts(data.livestock);
        this.updateRecentActivities(data.livestock, data.breedingRecords, data.sales);
      },
      error: (error) => {
        console.error('Error fetching dashboard data:', error);
        this.presentErrorAlert('Failed to load dashboard data. Please try again.');
      }
    });

    this.subscriptions.add(dataSub);
  }

  // Load Admin Reports
  loadAdminReports() {
    if (!this.currentUserId) return;

    const reportsCollection = collection(this.firestore, 'adminReports');
    const reportsQuery = query(
      reportsCollection, 
      orderBy('date', 'desc')
    );
    
    const reports$ = collectionData(reportsQuery, { idField: 'id' }) as Observable<AdminReport[]>;
    
    const reportsSub = reports$.subscribe({
      next: (reports) => {
        this.adminReports = reports;
        this.unreadReportsCount = reports.filter(report => !report.isRead).length;
      },
      error: (error) => {
        console.error('Error loading admin reports:', error);
      }
    });

    this.subscriptions.add(reportsSub);
  }

  // Load Veterinarian Appointments
  loadVetAppointments() {
    if (!this.currentUserId) return;

    const appointmentsCollection = collection(this.firestore, 'veterinarianAppointments');
    const appointmentsQuery = query(
      appointmentsCollection, 
      where('farmerId', '==', this.currentUserId),
      orderBy('appointmentDate', 'asc')
    );
    
    const appointments$ = collectionData(appointmentsQuery, { idField: 'id' }) as Observable<VeterinarianAppointment[]>;
    
    const appointmentsSub = appointments$.subscribe({
      next: (appointments) => {
        this.vetAppointments = appointments;
        this.upcomingAppointments = appointments
          .filter(apt => apt.status === 'pending' || apt.status === 'confirmed')
          .slice(0, 3); // Show only next 3 appointments
      },
      error: (error) => {
        console.error('Error loading vet appointments:', error);
      }
    });

    this.subscriptions.add(appointmentsSub);
  }

  // Quick Book Vet Appointment
  async quickBookVetAppointment() {
    const alert = await this.alertController.create({
      header: 'Book Veterinarian Appointment',
      inputs: [
        {
          name: 'reason',
          type: 'text',
          placeholder: 'Reason for appointment',
          value: ''
        },
        {
          name: 'preferredDate',
          type: 'date',
          placeholder: 'Preferred date',
          value: new Date().toISOString().split('T')[0]
        },
        {
          name: 'notes',
          type: 'textarea',
          placeholder: 'Additional notes (optional)',
          value: ''
        }
      ],
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Book Appointment',
          handler: async (data) => {
            await this.submitVetAppointment(data);
          }
        }
      ]
    });

    await alert.present();
  }

  async submitVetAppointment(data: any) {
    try {
      if (!this.currentUserId || !this.currentUser) {
        this.presentToast('Please log in to book appointment', 'warning');
        return;
      }

      const appointmentData: VeterinarianAppointment = {
        farmerName: this.currentUser.displayName || 'Farmer',
        farmerId: this.currentUserId,
        animalIds: [], // Could be enhanced to select specific animals
        animalNames: [], // Could be enhanced to select specific animals
        appointmentDate: new Date(data.preferredDate),
        reason: data.reason,
        status: 'pending',
        notes: data.notes || '',
        createdAt: new Date()
      };

      const appointmentsCollection = collection(this.firestore, 'veterinarianAppointments');
      await addDoc(appointmentsCollection, appointmentData);
      
      this.presentToast('Appointment booked successfully! We will contact you to confirm.', 'success');
      this.loadVetAppointments(); // Refresh the list
    } catch (error) {
      console.error('Error booking appointment:', error);
      this.presentToast('Error booking appointment', 'danger');
    }
  }

  // View Admin Report
  async viewReport(report: AdminReport) {
    const alert = await this.alertController.create({
      header: report.title,
      message: `
        <div class="report-content">
          <p><strong>Category:</strong> ${report.category}</p>
          <p><strong>Date:</strong> ${this.formatDate(report.date)}</p>
          <p><strong>Priority:</strong> <span class="priority-${report.priority}">${report.priority}</span></p>
          <div class="report-body">
            ${report.content}
          </div>
        </div>
      `,
      buttons: [
        {
          text: 'Close',
          role: 'cancel'
        }
      ]
    });

    await alert.present();
  }

  // ========== EXISTING DASHBOARD METHODS ==========

  processDashboardData(data: { livestock: Livestock[], breedingRecords: BreedingRecord[], sales: SaleRecord[] }) {
    const { livestock, breedingRecords, sales } = data;

    const totalLivestock = livestock.length;
    this.stats[0].value = totalLivestock.toString();

    const healthyAnimals = livestock.filter(animal => 
      animal.healthStatus === 'healthy' || animal.healthStatus === 'Good'
    ).length;
    const healthPercentage = totalLivestock > 0 ? Math.round((healthyAnimals / totalLivestock) * 100) : 0;
    this.stats[1].value = `${healthPercentage}%`;

    const activePregnancies = breedingRecords.filter(record => 
      record.status === 'pregnant' || record.status === 'active'
    ).length;
    
    const pregnantAnimals = livestock.filter(animal => animal.isPregnant).length;
    const totalExpectedBirths = activePregnancies + pregnantAnimals;
    this.stats[2].value = totalExpectedBirths.toString();

    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    
    const currentMonthSales = sales.filter(sale => {
      const saleDate = sale.saleDate instanceof Date ? sale.saleDate : new Date(sale.saleDate);
      return saleDate.getMonth() === currentMonth && saleDate.getFullYear() === currentYear;
    });

    const monthlyIncome = currentMonthSales.reduce((total, sale) => total + sale.price, 0);
    
    const projectedIncome = monthlyIncome * 1.1;
    this.stats[3].value = `M ${projectedIncome.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
  }

  updateCharts(livestock: Livestock[]) {
    if (!this.livestockChart || !this.healthChart) {
      return;
    }

    const typeCounts = this.countLivestockByType(livestock);
    this.livestockChart.data.datasets[0].data = Object.values(typeCounts);
    this.livestockChart.update();

    const healthCounts = this.countLivestockByHealthStatus(livestock);
    this.healthChart.data.datasets[0].data = Object.values(healthCounts);
    this.healthChart.update();
  }

  countLivestockByType(livestock: Livestock[]): { [key: string]: number } {
    const counts: { [key: string]: number } = {
      'Cattle': 0,
      'Sheep': 0,
      'Goats': 0,
      'Poultry': 0,
      'Pigs': 0
    };

    livestock.forEach(animal => {
      const type = animal.type.charAt(0).toUpperCase() + animal.type.slice(1).toLowerCase();
      if (counts.hasOwnProperty(type)) {
        counts[type]++;
      } else {
        if (!counts['Other']) counts['Other'] = 0;
        counts['Other']++;
      }
    });

    return counts;
  }

  countLivestockByHealthStatus(livestock: Livestock[]): { [key: string]: number } {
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

  updateRecentActivities(livestock: Livestock[], breedingRecords: BreedingRecord[], sales: SaleRecord[]) {
    const activities: any[] = [];

    // Add recent vaccination activities
    const recentVaccinations = livestock.filter(animal => {
      const lastVaccination = animal.lastVaccination instanceof Date ? 
        animal.lastVaccination : new Date(animal.lastVaccination);
      const daysAgo = (new Date().getTime() - lastVaccination.getTime()) / (1000 * 3600 * 24);
      return daysAgo <= 7;
    });

    if (recentVaccinations.length > 0) {
      activities.push({
        type: 'vaccination',
        icon: 'fitness',
        title: 'Vaccination Completed',
        description: `${recentVaccinations.length} animals vaccinated recently`,
        time: this.getRelativeTime(recentVaccinations[0].lastVaccination)
      });
    }

    // Add upcoming births
    const upcomingBirths = breedingRecords.filter(record => {
      const expectedDate = record.expectedBirthDate instanceof Date ? 
        record.expectedBirthDate : new Date(record.expectedBirthDate);
      const daysUntil = (expectedDate.getTime() - new Date().getTime()) / (1000 * 3600 * 24);
      return daysUntil <= 30 && daysUntil >= 0;
    });

    if (upcomingBirths.length > 0) {
      activities.push({
        type: 'breeding',
        icon: 'heart',
        title: 'Upcoming Births',
        description: `${upcomingBirths.length} births expected soon`,
        time: 'Soon'
      });
    }

    // Add recent sales
    const recentSales = sales.filter(sale => {
      const saleDate = sale.saleDate instanceof Date ? sale.saleDate : new Date(sale.saleDate);
      const daysAgo = (new Date().getTime() - saleDate.getTime()) / (1000 * 3600 * 24);
      return daysAgo <= 7;
    });

    if (recentSales.length > 0) {
      const totalSales = recentSales.reduce((sum, sale) => sum + sale.price, 0);
      activities.push({
        type: 'market',
        icon: 'cart',
        title: 'Recent Sales',
        description: `Sold ${recentSales.length} animals for M ${totalSales}`,
        time: this.getRelativeTime(recentSales[0].saleDate)
      });
    }

    // Add health alerts
    const sickAnimals = livestock.filter(animal => 
      animal.healthStatus === 'sick' || animal.healthStatus === 'Sick'
    );

    if (sickAnimals.length > 0) {
      activities.push({
        type: 'schedule',
        icon: 'medical',
        title: 'Health Alert',
        description: `${sickAnimals.length} animals need attention`,
        time: 'Attention needed'
      });
    }

    // If no activities, show a default message
    if (activities.length === 0) {
      activities.push({
        type: 'schedule',
        icon: 'calendar',
        title: 'No Recent Activities',
        description: 'Your recent activities will appear here',
        time: 'Today'
      });
    }

    this.recentActivities = activities.slice(0, 4);
  }

  getRelativeTime(date: Date): string {
    const now = new Date();
    const inputDate = date instanceof Date ? date : new Date(date);
    const diffInMs = now.getTime() - inputDate.getTime();
    const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
    const diffInDays = Math.floor(diffInHours / 24);

    if (diffInHours < 1) {
      return 'Just now';
    } else if (diffInHours < 24) {
      return `${diffInHours} hours ago`;
    } else if (diffInDays === 1) {
      return '1 day ago';
    } else if (diffInDays < 7) {
      return `${diffInDays} days ago`;
    } else if (diffInDays < 30) {
      const weeks = Math.floor(diffInDays / 7);
      return `${weeks} week${weeks > 1 ? 's' : ''} ago`;
    } else {
      return inputDate.toLocaleDateString();
    }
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

  getAppointmentStatusColor(status: string): string {
    const colorMap: { [key: string]: string } = {
      'pending': 'warning',
      'confirmed': 'success',
      'completed': 'primary',
      'cancelled': 'danger'
    };
    return colorMap[status] || 'medium';
  }

  ngAfterViewInit() {
    setTimeout(() => {
      this.createLivestockChart();
      this.createHealthChart();
    }, 500);
  }

  createLivestockChart() {
    if (!this.livestockChartRef?.nativeElement) return;

    const ctx = this.livestockChartRef.nativeElement.getContext('2d');
    
    this.livestockChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: ['Cattle', 'Sheep', 'Goats', 'Poultry', 'Pigs'],
        datasets: [{
          label: 'Number of Animals',
          data: [0, 0, 0, 0, 0],
          backgroundColor: [
            'rgba(46, 125, 50, 0.7)',
            'rgba(76, 175, 80, 0.7)',
            'rgba(139, 195, 74, 0.7)',
            'rgba(205, 220, 57, 0.7)',
            'rgba(255, 193, 7, 0.7)'
          ],
          borderColor: [
            'rgba(46, 125, 50, 1)',
            'rgba(76, 175, 80, 1)',
            'rgba(139, 195, 74, 1)',
            'rgba(205, 220, 57, 1)',
            'rgba(255, 193, 7, 1)'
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
          },
          x: {
            title: {
              display: true,
              text: 'Livestock Type'
            }
          }
        },
        plugins: {
          legend: {
            display: false
          },
          title: {
            display: true,
            text: 'Livestock Distribution by Type',
            font: {
              size: 16
            }
          }
        }
      }
    });
  }

  createHealthChart() {
    if (!this.healthChartRef?.nativeElement) return;

    const ctx = this.healthChartRef.nativeElement.getContext('2d');
    
    this.healthChart = new Chart(ctx, {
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
          },
          title: {
            display: true,
            text: 'Livestock Health Status',
            font: {
              size: 16
            }
          }
        }
      }
    });
  }

  async presentAlert(header: string, message: string) {
    const alert = await this.alertController.create({
      header,
      message,
      buttons: ['OK']
    });
    await alert.present();
  }

  async presentErrorAlert(message: string) {
    const alert = await this.alertController.create({
      header: 'Error',
      message: message,
      buttons: ['OK']
    });
    await alert.present();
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

  // ADDED: Missing presentToast method
  async presentToast(message: string, color: string = 'success') {
    const toast = await this.toastController.create({
      message,
      duration: 3000,
      color: color as any,
      position: 'bottom'
    });
    await toast.present();
  }

  getUserInitials(): string {
    if (this.currentUser && this.currentUser.displayName) {
      const names = this.currentUser.displayName.split(' ');
      return names.map((name: string) => name[0]).join('').toUpperCase();
    }
    return 'FM';
  }

  async presentUserMenu(event: any) {
    const alert = await this.alertController.create({
      header: 'User Options',
      buttons: [
        {
          text: 'Profile',
          handler: () => {
            this.router.navigate(['/profile']);
          }
        },
        {
          text: 'Settings',
          handler: () => {
            this.router.navigate(['/settings']);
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

  async logout() {
    const loading = await this.loadingController.create({
      message: 'Logging out...'
    });
    await loading.present();

    try {
      localStorage.removeItem('user');
      await this.auth.signOut();
      this.router.navigate(['/login']);
    } catch (error) {
      console.error('Logout error:', error);
      this.presentErrorAlert('Failed to logout. Please try again.');
    } finally {
      loading.dismiss();
    }
  }

  refreshData() {
    this.loadDashboardData();
    this.loadAdminReports();
    this.loadVetAppointments();
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe();
    
    if (this.livestockChart) {
      this.livestockChart.destroy();
    }
    if (this.healthChart) {
      this.healthChart.destroy();
    }
  }
}