import { Component, ViewChild, ElementRef, AfterViewInit, OnInit, OnDestroy, inject } from '@angular/core';
import { AlertController, MenuController, LoadingController, ModalController, ToastController } from '@ionic/angular';
import { Router } from '@angular/router';
import { Chart, registerables } from 'chart.js';
import { Firestore, collection, collectionData, query, where, addDoc, doc, updateDoc, deleteDoc, orderBy, Timestamp, getDoc, getDocs } from '@angular/fire/firestore';
import { Auth, authState } from '@angular/fire/auth';
import { Observable, Subscription, combineLatest, map, firstValueFrom } from 'rxjs';

// Register Chart.js components
Chart.register(...registerables);

interface Appointment {
  id?: string;
  farmerId: string;
  vetId: string;
  farmerName: string;
  vetName: string;
  animalId: string;
  animalType: string;
  animalBreed: string;
  symptoms: string;
  urgency: 'low' | 'medium' | 'high' | 'emergency';
  status: 'pending' | 'confirmed' | 'in-progress' | 'completed' | 'cancelled';
  appointmentDate: Date;
  createdAt: Date;
  notes?: string;
  diagnosis?: string;
  treatment?: string;
  prescription?: string;
  followUpDate?: Date;
}

interface HealthRecord {
  id?: string;
  animalId: string;
  animalType?: string;
  vetId: string;
  appointmentId: string;
  diagnosis?: string;
  treatment?: string;
  prescription?: string;
  notes?: string;
  date: Date;
  followUpRequired: boolean;
  followUpDate?: Date;
}

interface Vet {
  id?: string;
  userId: string;
  name: string;
  email: string;
  specialization: string;
  licenseNumber: string;
  experience: number;
  phone: string;
  location: string;
  availability: boolean;
  rating: number;
  totalAppointments: number;
}

@Component({
  selector: 'app-veterinarian-dashboard',
  templateUrl: './veterinarian-dashboard.page.html',
  styleUrls: ['./veterinarian-dashboard.page.scss'],
  standalone: false
})
export class VeterinarianDashboardPage implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('appointmentsChart') appointmentsChartRef!: ElementRef;
  @ViewChild('animalTypesChart') animalTypesChartRef!: ElementRef;

  selectedMenu = 'dashboard';
  appointmentsChart: any;
  animalTypesChart: any;
  currentUserId: string = '';
  currentVet: Vet | null = null;
  private subscriptions: Subscription = new Subscription();

  // Appointment properties
  appointments: Appointment[] = [];
  filteredAppointments: Appointment[] = [];
  selectedAppointment: Appointment | null = null;
  appointmentStatusFilter: string = 'all';
  appointmentTab: string = 'upcoming';

  // Health Records properties
  healthRecords: HealthRecord[] = [];
  filteredHealthRecords: HealthRecord[] = [];
  healthRecordsSearchTerm: string = '';
  healthRecordsTypeFilter: string = 'all';

  // Farmers properties
  farmers: any[] = [];
  filteredFarmers: any[] = [];
  farmersSearchTerm: string = '';

  // Stats
  stats = [
    { type: 'appointments', icon: 'calendar', value: '0', label: 'Today\'s Appointments', trend: '+0%' },
    { type: 'pending', icon: 'time', value: '0', label: 'Pending Reviews', trend: '+0%' },
    { type: 'emergency', icon: 'warning', value: '0', label: 'Emergency Cases', trend: '+0%' },
    { type: 'completed', icon: 'checkmark', value: '0', label: 'Completed This Week', trend: '+0%' }
  ];

  recentActivities = [
    { 
      type: 'appointment', 
      icon: 'calendar', 
      title: 'Loading appointments...', 
      description: 'Fetching your recent activities',
      time: 'Just now'
    }
  ];

  quickActions = [
    { label: 'My Schedule', icon: 'calendar', color: 'primary', action: 'viewSchedule' },
    { label: 'Health Records', icon: 'document', color: 'success', action: 'healthRecords' },
    { label: 'Farmers', icon: 'people', color: 'tertiary', action: 'viewFarmers' },
    { label: 'Emergency', icon: 'warning', color: 'danger', action: 'emergencyCases' }
  ];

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
    await this.initializeVet();
    this.loadDashboardData();
  }

  async initializeVet() {
    const loading = await this.loadingController.create({
      message: 'Loading your dashboard...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const user = await firstValueFrom(authState(this.auth));
      
      if (user) {
        this.currentUserId = user.uid;
        await this.loadVetProfile();
        return true;
      } else {
        console.log('No user logged in');
        this.router.navigate(['/login']);
        return false;
      }
    } catch (error) {
      console.error('Error initializing vet:', error);
      return false;
    } finally {
      loading.dismiss();
    }
  }

  async loadVetProfile() {
    try {
      const vetsCollection = collection(this.firestore, 'veterinarians');
      const vetQuery = query(vetsCollection, where('userId', '==', this.currentUserId));
      const vet$ = collectionData(vetQuery, { idField: 'id' }) as Observable<Vet[]>;
      
      const vetSub = vet$.subscribe({
        next: (vets) => {
          if (vets.length > 0) {
            this.currentVet = vets[0];
          } else {
            // Create a default vet profile if doesn't exist
            this.createDefaultVetProfile();
          }
        },
        error: (error) => {
          console.error('Error loading vet profile:', error);
        }
      });

      this.subscriptions.add(vetSub);
    } catch (error) {
      console.error('Error loading vet profile:', error);
    }
  }

  async createDefaultVetProfile() {
    try {
      const user = await firstValueFrom(authState(this.auth));
      if (!user) return;

      const defaultVet: Vet = {
        userId: user.uid,
        name: user.displayName || 'Veterinarian',
        email: user.email || '',
        specialization: 'General Practice',
        licenseNumber: 'Pending',
        experience: 0,
        phone: '',
        location: '',
        availability: true,
        rating: 5,
        totalAppointments: 0
      };

      const vetsCollection = collection(this.firestore, 'veterinarians');
      await addDoc(vetsCollection, defaultVet);
      
      this.currentVet = defaultVet;
    } catch (error) {
      console.error('Error creating vet profile:', error);
    }
  }

  loadDashboardData() {
    if (!this.currentUserId) return;

    this.loadAppointments();
    this.loadHealthRecords();
    this.loadFarmers();
    this.updateStats();
  }

  loadAppointments() {
    const appointmentsCollection = collection(this.firestore, 'appointments');
    const appointmentsQuery = query(
      appointmentsCollection, 
      where('vetId', '==', this.currentUserId),
      orderBy('appointmentDate', 'asc')
    );
    
    const appointments$ = collectionData(appointmentsQuery, { idField: 'id' }) as Observable<Appointment[]>;
    
    const appointmentsSub = appointments$.subscribe({
      next: (appointments) => {
        this.appointments = appointments;
        this.filterAppointments();
        this.updateCharts(appointments);
        this.updateRecentActivities(appointments);
      },
      error: (error) => {
        console.error('Error loading appointments:', error);
      }
    });

    this.subscriptions.add(appointmentsSub);
  }

  loadHealthRecords() {
    // Load health records for charts and stats
    const healthRecordsCollection = collection(this.firestore, 'healthRecords');
    const healthRecordsQuery = query(
      healthRecordsCollection, 
      where('vetId', '==', this.currentUserId),
      orderBy('date', 'desc')
    );
    
    const healthRecords$ = collectionData(healthRecordsQuery, { idField: 'id' }) as Observable<HealthRecord[]>;
    
    const healthRecordsSub = healthRecords$.subscribe({
      next: (records) => {
        this.healthRecords = records;
        this.filteredHealthRecords = records;
        this.updateStatsWithHealthRecords(records);
      },
      error: (error) => {
        console.error('Error loading health records:', error);
      }
    });

    this.subscriptions.add(healthRecordsSub);
  }

  loadFarmers() {
    // Load farmers who have appointments with this vet
    const appointmentsCollection = collection(this.firestore, 'appointments');
    const appointmentsQuery = query(
      appointmentsCollection,
      where('vetId', '==', this.currentUserId)
    );
    
    const appointments$ = collectionData(appointmentsQuery, { idField: 'id' }) as Observable<Appointment[]>;
    
    const appointmentsSub = appointments$.subscribe({
      next: async (appointments) => {
        // Get unique farmer IDs
        const uniqueFarmerIds = [...new Set(appointments.map(apt => apt.farmerId))];
        
        // Load farmer details from users collection
        const farmersData: any[] = [];
        for (const farmerId of uniqueFarmerIds) {
          try {
            const userDoc = doc(this.firestore, 'users', farmerId);
            const userSnapshot = await getDoc(userDoc);
            if (userSnapshot.exists()) {
              const userData = userSnapshot.data();
              // Count livestock for this farmer
              const livestockQuery = query(
                collection(this.firestore, 'livestock'),
                where('ownerId', '==', farmerId)
              );
              const livestockSnapshot = await getDocs(livestockQuery);
              
              farmersData.push({
                id: farmerId,
                ...userData,
                livestockCount: livestockSnapshot.size,
                appointmentCount: appointments.filter(apt => apt.farmerId === farmerId).length
              });
            }
          } catch (error) {
            console.error(`Error loading farmer ${farmerId}:`, error);
          }
        }
        
        this.farmers = farmersData;
        this.filteredFarmers = farmersData;
      },
      error: (error) => {
        console.error('Error loading farmers:', error);
      }
    });

    this.subscriptions.add(appointmentsSub);
  }

  filterAppointments() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    switch (this.appointmentTab) {
      case 'upcoming':
        this.filteredAppointments = this.appointments.filter(apt => 
          new Date(apt.appointmentDate) >= today && 
          apt.status !== 'completed' && 
          apt.status !== 'cancelled'
        );
        break;
      case 'today':
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);
        
        this.filteredAppointments = this.appointments.filter(apt => {
          const aptDate = new Date(apt.appointmentDate);
          return aptDate >= today && aptDate < tomorrow && apt.status !== 'completed' && apt.status !== 'cancelled';
        });
        break;
      case 'completed':
        this.filteredAppointments = this.appointments.filter(apt => 
          apt.status === 'completed'
        );
        break;
      case 'all':
        this.filteredAppointments = this.appointments;
        break;
    }

    // Apply status filter if not 'all'
    if (this.appointmentStatusFilter !== 'all') {
      this.filteredAppointments = this.filteredAppointments.filter(
        apt => apt.status === this.appointmentStatusFilter
      );
    }
  }

  onAppointmentTabChange(event: any) {
    this.appointmentTab = event.detail.value;
    this.filterAppointments();
  }

  onStatusFilterChange(event: any) {
    this.appointmentStatusFilter = event.detail.value;
    this.filterAppointments();
  }

  // ========== HELPER METHODS FOR TEMPLATE ==========

  getActivityColor(activityType: string): string {
    switch (activityType) {
      case 'warning':
        return 'danger';
      case 'appointment':
        return 'primary';
      case 'schedule':
        return 'medium';
      default:
        return 'primary';
    }
  }

  getAppointmentIcon(urgency: string): string {
    switch (urgency) {
      case 'emergency':
        return 'warning';
      case 'high':
        return 'arrow-up';
      case 'medium':
        return 'remove';
      case 'low':
        return 'arrow-down';
      default:
        return 'help';
    }
  }

  getUrgencyColor(urgency: string): string {
    switch (urgency) {
      case 'emergency':
        return 'danger';
      case 'high':
        return 'warning';
      case 'medium':
        return 'tertiary';
      case 'low':
        return 'success';
      default:
        return 'medium';
    }
  }

  getStatusColor(status: string): string {
    switch (status) {
      case 'pending':
        return 'warning';
      case 'confirmed':
        return 'primary';
      case 'in-progress':
        return 'tertiary';
      case 'completed':
        return 'success';
      case 'cancelled':
        return 'danger';
      default:
        return 'medium';
    }
  }

  // ========== APPOINTMENT MANAGEMENT ==========

  async viewAppointmentDetails(appointment: Appointment) {
    this.selectedAppointment = appointment;
    
    const alert = await this.alertController.create({
      header: 'Appointment Details',
      subHeader: `With ${appointment.farmerName}`,
      message: `
        <strong>Animal:</strong> ${appointment.animalType} - ${appointment.animalBreed}<br>
        <strong>Symptoms:</strong> ${appointment.symptoms}<br>
        <strong>Urgency:</strong> ${appointment.urgency}<br>
        <strong>Date:</strong> ${new Date(appointment.appointmentDate).toLocaleString()}<br>
        <strong>Status:</strong> ${appointment.status}
      `,
      buttons: [
        {
          text: 'Close',
          role: 'cancel'
        },
        {
          text: 'Update Status',
          handler: () => {
            this.updateAppointmentStatus(appointment);
          }
        },
        {
          text: 'Start Consultation',
          handler: () => {
            this.startConsultation(appointment);
          }
        }
      ]
    });

    await alert.present();
  }

  async updateAppointmentStatus(appointment: Appointment) {
    const alert = await this.alertController.create({
      header: 'Update Status',
      inputs: [
        {
          name: 'status',
          type: 'radio',
          label: 'Confirmed',
          value: 'confirmed',
          checked: appointment.status === 'confirmed'
        },
        {
          name: 'status',
          type: 'radio',
          label: 'In Progress',
          value: 'in-progress',
          checked: appointment.status === 'in-progress'
        },
        {
          name: 'status',
          type: 'radio',
          label: 'Completed',
          value: 'completed',
          checked: appointment.status === 'completed'
        },
        {
          name: 'status',
          type: 'radio',
          label: 'Cancelled',
          value: 'cancelled',
          checked: appointment.status === 'cancelled'
        }
      ],
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Update',
          handler: async (result) => {
            if (result) {
              await this.updateAppointment(appointment.id!, { status: result });
            }
          }
        }
      ]
    });

    await alert.present();
  }

  async startConsultation(appointment: Appointment) {
    // Update status to in-progress
    await this.updateAppointment(appointment.id!, { status: 'in-progress' });

    const alert = await this.alertController.create({
      header: 'Consultation Notes',
      subHeader: `Consulting for ${appointment.animalType}`,
      inputs: [
        {
          name: 'diagnosis',
          type: 'textarea',
          placeholder: 'Enter diagnosis...',
          value: appointment.diagnosis || ''
        },
        {
          name: 'treatment',
          type: 'textarea',
          placeholder: 'Enter treatment plan...',
          value: appointment.treatment || ''
        },
        {
          name: 'prescription',
          type: 'textarea',
          placeholder: 'Enter prescription...',
          value: appointment.prescription || ''
        },
        {
          name: 'notes',
          type: 'textarea',
          placeholder: 'Additional notes...',
          value: appointment.notes || ''
        }
      ],
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Complete Consultation',
          handler: async (result) => {
            if (result) {
              await this.completeConsultation(appointment, result);
            }
          }
        }
      ]
    });

    await alert.present();
  }

  async completeConsultation(appointment: Appointment, consultationData: any) {
    const loading = await this.loadingController.create({
      message: 'Completing consultation...'
    });
    await loading.present();

    try {
      // Update appointment
      await this.updateAppointment(appointment.id!, {
        status: 'completed',
        diagnosis: consultationData.diagnosis,
        treatment: consultationData.treatment,
        prescription: consultationData.prescription,
        notes: consultationData.notes
      });

      // Create health record
      await this.createHealthRecord(appointment, consultationData);

      this.showToast('Consultation completed successfully!', 'success');
    } catch (error) {
      console.error('Error completing consultation:', error);
      this.showToast('Failed to complete consultation.', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  async createHealthRecord(appointment: Appointment, consultationData: any) {
    const healthRecord: HealthRecord = {
      animalId: appointment.animalId,
      vetId: appointment.vetId,
      appointmentId: appointment.id!,
      diagnosis: consultationData.diagnosis,
      treatment: consultationData.treatment,
      prescription: consultationData.prescription,
      notes: consultationData.notes,
      date: new Date(),
      followUpRequired: false
    };

    const healthRecordsCollection = collection(this.firestore, 'healthRecords');
    await addDoc(healthRecordsCollection, healthRecord);
  }

  async updateAppointment(appointmentId: string, updates: any) {
    try {
      const appointmentDoc = doc(this.firestore, 'appointments', appointmentId);
      await updateDoc(appointmentDoc, updates);
      this.showToast('Appointment updated successfully!', 'success');
    } catch (error) {
      console.error('Error updating appointment:', error);
      this.showToast('Failed to update appointment.', 'danger');
    }
  }

  // ========== STATS AND CHARTS ==========

  updateStats() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Today's appointments
    const todaysAppointments = this.appointments.filter(apt => {
      const aptDate = new Date(apt.appointmentDate);
      return aptDate >= today && aptDate < tomorrow;
    });
    this.stats[0].value = todaysAppointments.length.toString();

    // Pending reviews
    const pendingAppointments = this.appointments.filter(apt => 
      apt.status === 'pending'
    );
    this.stats[1].value = pendingAppointments.length.toString();

    // Emergency cases
    const emergencyCases = this.appointments.filter(apt => 
      apt.urgency === 'emergency' && 
      (apt.status === 'pending' || apt.status === 'confirmed')
    );
    this.stats[2].value = emergencyCases.length.toString();

    // Completed this week
    const weekStart = new Date(today);
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());
    const completedThisWeek = this.appointments.filter(apt => 
      apt.status === 'completed' && 
      new Date(apt.appointmentDate) >= weekStart
    );
    this.stats[3].value = completedThisWeek.length.toString();
  }

  updateStatsWithHealthRecords(records: HealthRecord[]) {
    // Update trends based on health records
    const lastWeek = new Date();
    lastWeek.setDate(lastWeek.getDate() - 7);
    
    const recentRecords = records.filter(record => 
      new Date(record.date) >= lastWeek
    );
    
    if (recentRecords.length > 5) {
      this.stats[3].trend = '+12%';
    }
  }

  updateCharts(appointments: Appointment[]) {
    if (!this.appointmentsChart || !this.animalTypesChart) {
      return;
    }

    // Update appointments chart
    const statusCounts = this.countAppointmentsByStatus(appointments);
    this.appointmentsChart.data.datasets[0].data = Object.values(statusCounts);
    this.appointmentsChart.update();

    // Update animal types chart
    const animalCounts = this.countAppointmentsByAnimalType(appointments);
    this.animalTypesChart.data.datasets[0].data = Object.values(animalCounts);
    this.animalTypesChart.update();
  }

  countAppointmentsByStatus(appointments: Appointment[]): { [key: string]: number } {
    const counts: { [key: string]: number } = {
      'Pending': 0,
      'Confirmed': 0,
      'In Progress': 0,
      'Completed': 0,
      'Cancelled': 0
    };

    appointments.forEach(apt => {
      const status = apt.status.charAt(0).toUpperCase() + apt.status.slice(1).replace('-', ' ');
      if (counts.hasOwnProperty(status)) {
        counts[status]++;
      }
    });

    return counts;
  }

  countAppointmentsByAnimalType(appointments: Appointment[]): { [key: string]: number } {
    const counts: { [key: string]: number } = {
      'Cattle': 0,
      'Sheep': 0,
      'Goats': 0,
      'Poultry': 0,
      'Pigs': 0,
      'Other': 0
    };

    appointments.forEach(apt => {
      const type = apt.animalType.charAt(0).toUpperCase() + apt.animalType.slice(1).toLowerCase();
      if (counts.hasOwnProperty(type)) {
        counts[type]++;
      } else {
        counts['Other']++;
      }
    });

    return counts;
  }

  updateRecentActivities(appointments: Appointment[]) {
    const activities: any[] = [];

    // Add recent appointments
    const recentAppointments = appointments
      .filter(apt => new Date(apt.appointmentDate) <= new Date())
      .sort((a, b) => new Date(b.appointmentDate).getTime() - new Date(a.appointmentDate).getTime())
      .slice(0, 3);

    recentAppointments.forEach(apt => {
      activities.push({
        type: 'appointment',
        icon: 'calendar',
        title: `Appointment with ${apt.farmerName}`,
        description: `${apt.animalType} - ${apt.status}`,
        time: this.getRelativeTime(apt.appointmentDate)
      });
    });

    // Add emergency cases
    const emergencyCases = appointments.filter(apt => 
      apt.urgency === 'emergency' && apt.status === 'pending'
    );

    if (emergencyCases.length > 0) {
      activities.unshift({
        type: 'warning',
        icon: 'warning',
        title: 'Emergency Case',
        description: `${emergencyCases.length} emergency case(s) need attention`,
        time: 'Urgent'
      });
    }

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
    } else {
      return `${diffInDays} days ago`;
    }
  }

  // ========== QUICK ACTIONS ==========

  async performAction(action: string) {
    switch (action) {
      case 'viewSchedule':
        this.selectedMenu = 'appointments';
        break;
      case 'healthRecords':
        this.selectedMenu = 'health-records';
        break;
      case 'viewFarmers':
        this.selectedMenu = 'farmers';
        break;
      case 'emergencyCases':
        this.showEmergencyCases();
        break;
    }
  }

  async showEmergencyCases() {
    const emergencyCases = this.appointments.filter(apt => 
      apt.urgency === 'emergency' && 
      (apt.status === 'pending' || apt.status === 'confirmed')
    );

    if (emergencyCases.length === 0) {
      await this.presentAlert('Emergency Cases', 'No emergency cases at the moment.');
      return;
    }

    let message = 'Emergency cases needing attention:\n\n';
    emergencyCases.forEach(apt => {
      message += `• ${apt.farmerName} - ${apt.animalType} (${apt.symptoms})\n`;
    });

    const alert = await this.alertController.create({
      header: 'Emergency Cases',
      message: message,
      buttons: [
        {
          text: 'View All',
          handler: () => {
            this.selectedMenu = 'appointments';
            this.appointmentTab = 'today';
            this.appointmentStatusFilter = 'all';
            this.filterAppointments();
          }
        },
        {
          text: 'OK',
          role: 'cancel'
        }
      ]
    });

    await alert.present();
  }

  // ========== CHARTS ==========

  ngAfterViewInit() {
    setTimeout(() => {
      this.createAppointmentsChart();
      this.createAnimalTypesChart();
    }, 500);
  }

  createAppointmentsChart() {
    if (!this.appointmentsChartRef?.nativeElement) return;

    const ctx = this.appointmentsChartRef.nativeElement.getContext('2d');
    
    this.appointmentsChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Pending', 'Confirmed', 'In Progress', 'Completed', 'Cancelled'],
        datasets: [{
          data: [0, 0, 0, 0, 0],
          backgroundColor: [
            'rgba(255, 193, 7, 0.7)',
            'rgba(33, 150, 243, 0.7)',
            'rgba(156, 39, 176, 0.7)',
            'rgba(76, 175, 80, 0.7)',
            'rgba(244, 67, 54, 0.7)'
          ],
          borderColor: [
            'rgba(255, 193, 7, 1)',
            'rgba(33, 150, 243, 1)',
            'rgba(156, 39, 176, 1)',
            'rgba(76, 175, 80, 1)',
            'rgba(244, 67, 54, 1)'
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
            text: 'Appointments by Status',
            font: {
              size: 16
            }
          }
        }
      }
    });
  }

  createAnimalTypesChart() {
    if (!this.animalTypesChartRef?.nativeElement) return;

    const ctx = this.animalTypesChartRef.nativeElement.getContext('2d');
    
    this.animalTypesChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: ['Cattle', 'Sheep', 'Goats', 'Poultry', 'Pigs', 'Other'],
        datasets: [{
          label: 'Number of Cases',
          data: [0, 0, 0, 0, 0, 0],
          backgroundColor: 'rgba(33, 150, 243, 0.7)',
          borderColor: 'rgba(33, 150, 243, 1)',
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
              text: 'Number of Cases'
            }
          }
        },
        plugins: {
          legend: {
            display: false
          },
          title: {
            display: true,
            text: 'Cases by Animal Type',
            font: {
              size: 16
            }
          }
        }
      }
    });
  }

  // ========== NAVIGATION AND UTILITIES ==========

  selectMenu(menu: string) {
    this.selectedMenu = menu;
  }

  async presentAlert(header: string, message: string) {
    const alert = await this.alertController.create({
      header,
      message,
      buttons: ['OK']
    });
    await alert.present();
  }

  async showToast(message: string, color: 'success' | 'danger' | 'warning' = 'success') {
    const toast = await this.toastController.create({
      message,
      duration: 3000,
      color,
      position: 'bottom'
    });
    await toast.present();
  }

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
          handler: async () => {
            const loading = await this.loadingController.create({
              message: 'Logging out...'
            });
            await loading.present();

            try {
              await this.auth.signOut();
              this.router.navigate(['/login']);
            } catch (error) {
              console.error('Logout error:', error);
            } finally {
              loading.dismiss();
            }
          }
        }
      ]
    });

    await alert.present();
  }

  refreshData() {
    this.loadDashboardData();
  }

  // ========== HEALTH RECORDS METHODS ==========

  filterHealthRecords() {
    this.filteredHealthRecords = this.healthRecords.filter(record => {
      const searchMatch = !this.healthRecordsSearchTerm || 
        (record.diagnosis && record.diagnosis.toLowerCase().includes(this.healthRecordsSearchTerm.toLowerCase())) ||
        (record.treatment && record.treatment.toLowerCase().includes(this.healthRecordsSearchTerm.toLowerCase())) ||
        (record.animalType && record.animalType.toLowerCase().includes(this.healthRecordsSearchTerm.toLowerCase()));
      
      const typeMatch = this.healthRecordsTypeFilter === 'all' || 
        (record.diagnosis && record.diagnosis.toLowerCase().includes(this.healthRecordsTypeFilter.toLowerCase()));
      
      return searchMatch && typeMatch;
    });
  }

  getHealthRecordIcon(record: HealthRecord): string {
    if (record.diagnosis) {
      const diagnosis = record.diagnosis.toLowerCase();
      if (diagnosis.includes('vaccin')) return 'fitness';
      if (diagnosis.includes('surg')) return 'medkit';
      if (diagnosis.includes('check')) return 'heart';
    }
    return 'document';
  }

  getHealthRecordColor(record: HealthRecord): string {
    if (record.followUpRequired) return 'warning';
    return 'success';
  }

  async viewHealthRecordDetails(record: HealthRecord) {
    const alert = await this.alertController.create({
      header: 'Health Record Details',
      message: `
        <strong>Animal ID:</strong> ${record.animalId}<br>
        <strong>Diagnosis:</strong> ${record.diagnosis || 'N/A'}<br>
        <strong>Treatment:</strong> ${record.treatment || 'N/A'}<br>
        <strong>Prescription:</strong> ${record.prescription || 'N/A'}<br>
        <strong>Notes:</strong> ${record.notes || 'N/A'}<br>
        <strong>Date:</strong> ${this.formatDate(record.date)}<br>
        <strong>Follow-up Required:</strong> ${record.followUpRequired ? 'Yes' : 'No'}<br>
        ${record.followUpDate ? `<strong>Follow-up Date:</strong> ${this.formatDate(record.followUpDate)}<br>` : ''}
      `,
      buttons: ['OK']
    });

    await alert.present();
  }

  // ========== FARMERS METHODS ==========

  filterFarmers() {
    this.filteredFarmers = this.farmers.filter(farmer => {
      const searchTerm = this.farmersSearchTerm.toLowerCase();
      return (
        (farmer.name && farmer.name.toLowerCase().includes(searchTerm)) ||
        (farmer.displayName && farmer.displayName.toLowerCase().includes(searchTerm)) ||
        (farmer.email && farmer.email.toLowerCase().includes(searchTerm)) ||
        (farmer.location && farmer.location.toLowerCase().includes(searchTerm))
      );
    });
  }

  async viewFarmerDetails(farmer: any) {
    // Get farmer's livestock
    const livestockQuery = query(
      collection(this.firestore, 'livestock'),
      where('ownerId', '==', farmer.id)
    );
    const livestockSnapshot = await getDocs(livestockQuery);
    const livestockCount = livestockSnapshot.size;

    // Get farmer's appointments
    const appointmentsQuery = query(
      collection(this.firestore, 'appointments'),
      where('farmerId', '==', farmer.id),
      where('vetId', '==', this.currentUserId)
    );
    const appointmentsSnapshot = await getDocs(appointmentsQuery);
    const appointmentsCount = appointmentsSnapshot.size;

    const alert = await this.alertController.create({
      header: farmer.name || farmer.displayName || 'Farmer Details',
      message: `
        <strong>Email:</strong> ${farmer.email || 'N/A'}<br>
        <strong>Contact:</strong> ${farmer.contact || farmer.phone || 'N/A'}<br>
        <strong>Location:</strong> ${farmer.location || farmer.address || 'N/A'}<br>
        <strong>Livestock Count:</strong> ${livestockCount} animals<br>
        <strong>Appointments with You:</strong> ${appointmentsCount}<br>
        <strong>Status:</strong> ${farmer.status || 'active'}<br>
      `,
      buttons: [
        {
          text: 'View Livestock',
          handler: () => {
            // Could navigate to livestock view in future
            this.showToast('Livestock view coming soon', 'warning');
          }
        },
        {
          text: 'OK',
          role: 'cancel'
        }
      ]
    });

    await alert.present();
  }

  formatDate(date: any): string {
    if (!date) return 'Not set';
    
    try {
      const dateObj = date instanceof Date ? date : date.toDate ? date.toDate() : new Date(date);
      return dateObj.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch (error) {
      return 'Invalid date';
    }
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe();
    
    if (this.appointmentsChart) {
      this.appointmentsChart.destroy();
    }
    if (this.animalTypesChart) {
      this.animalTypesChart.destroy();
    }
  }
}