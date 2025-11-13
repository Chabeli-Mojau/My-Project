import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { AlertController, LoadingController, ToastController, ModalController } from '@ionic/angular';
import { Firestore, collection, collectionData, query, where, orderBy, doc, updateDoc, onSnapshot, getDocs } from '@angular/fire/firestore';
import { Auth } from '@angular/fire/auth';
import { Observable, Subscription } from 'rxjs';

interface Appointment {
  id?: string;
  farmerId: string;
  farmerName: string;
  farmerEmail: string;
  farmerPhone: string;
  vetId: string;
  vetName: string;
  vetSpecialization: string;
  appointmentDate: string;
  appointmentTime: string;
  type: string;
  livestockType: string;
  animalCount: number;
  symptoms: string;
  urgency: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'rejected';
  createdAt: string;
  notes?: string;
  vetNotes?: string;
  estimatedDuration?: number;
}

interface AppointmentStats {
  total: number;
  pending: number;
  confirmed: number;
  completed: number;
  cancelled: number;
  today: number;
}

@Component({
  selector: 'app-vet-appointments',
  templateUrl: './vet-appointments.page.html',
  styleUrls: ['./vet-appointments.page.scss'],
  standalone: false
})
export class VetAppointmentsPage implements OnInit, OnDestroy {
  private firestore = inject(Firestore);
  private auth = inject(Auth);
  private subscriptions: Subscription = new Subscription();

  appointments: Appointment[] = [];
  filteredAppointments: Appointment[] = [];
  stats: AppointmentStats = {
    total: 0,
    pending: 0,
    confirmed: 0,
    completed: 0,
    cancelled: 0,
    today: 0
  };

  // Filters
  statusFilter: string = 'all';
  dateFilter: string = '';
  urgencyFilter: string = 'all';

  // UI states
  isLoading: boolean = false;
  currentVetId: string | null = null;

  // Status options for filter
  statusOptions = [
    { value: 'all', label: 'All Appointments' },
    { value: 'pending', label: 'Pending' },
    { value: 'confirmed', label: 'Confirmed' },
    { value: 'completed', label: 'Completed' },
    { value: 'cancelled', label: 'Cancelled' }
  ];

  urgencyOptions = [
    { value: 'all', label: 'All Urgency' },
    { value: 'emergency', label: 'Emergency' },
    { value: 'high', label: 'High' },
    { value: 'normal', label: 'Normal' },
    { value: 'low', label: 'Low' }
  ];

  constructor(
    private alertController: AlertController,
    private loadingController: LoadingController,
    private toastController: ToastController,
    private modalController: ModalController
  ) {}

  async ngOnInit() {
    await this.initializeVet();
    this.setupRealTimeListener();
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe();
  }

  async initializeVet() {
    const currentUser = this.auth.currentUser;
    if (currentUser) {
      this.currentVetId = currentUser.uid;
      // Also try to find vet document ID as fallback
      await this.findVetDocumentId();
    } else {
      this.presentToast('Please log in as a veterinarian', 'warning');
    }
  }

  vetDocumentId: string | null = null;

  async findVetDocumentId() {
    try {
      // Try to find vet document by userId
      const vetsCollection = collection(this.firestore, 'veterinarians');
      const vetQuery = query(vetsCollection, where('userId', '==', this.currentVetId));
      const vetSnapshot = await getDocs(vetQuery);
      
      if (!vetSnapshot.empty) {
        this.vetDocumentId = vetSnapshot.docs[0].id;
      } else {
        // Fallback: try to find by email
        const currentUser = this.auth.currentUser;
        if (currentUser?.email) {
          const vetQueryByEmail = query(vetsCollection, where('email', '==', currentUser.email));
          const vetSnapshotByEmail = await getDocs(vetQueryByEmail);
          if (!vetSnapshotByEmail.empty) {
            this.vetDocumentId = vetSnapshotByEmail.docs[0].id;
          }
        }
      }
    } catch (error) {
      console.error('Error finding vet document ID:', error);
    }
  }

  setupRealTimeListener() {
    if (!this.currentVetId) return;

    this.isLoading = true;
    
    const appointmentsCollection = collection(this.firestore, 'appointments');
    
    // Query by userId (primary method)
    const appointmentsQuery = query(
      appointmentsCollection,
      where('vetId', '==', this.currentVetId),
      orderBy('appointmentDate', 'asc')
    );

    const appointmentsSub = onSnapshot(appointmentsQuery, 
      async (snapshot) => {
        let appointments = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        } as Appointment));

        // If no appointments found and we have a document ID, also check by document ID (for legacy appointments)
        if (appointments.length === 0 && this.vetDocumentId) {
          try {
            const legacyQuery = query(
              appointmentsCollection,
              where('vetDocumentId', '==', this.vetDocumentId),
              orderBy('appointmentDate', 'asc')
            );
            const legacySnapshot = await getDocs(legacyQuery);
            appointments = legacySnapshot.docs.map(doc => ({
              id: doc.id,
              ...doc.data()
            } as Appointment));
          } catch (error) {
            console.error('Error loading legacy appointments:', error);
          }
        }
        
        this.appointments = appointments;
        this.calculateStats();
        this.applyFilters();
        this.isLoading = false;
      },
      (error) => {
        console.error('Error listening to appointments:', error);
        this.presentToast('Error loading appointments', 'danger');
        this.isLoading = false;
      }
    );

    this.subscriptions.add({ unsubscribe: () => appointmentsSub() });
  }

  calculateStats() {
    const today = new Date().toISOString().split('T')[0];
    
    this.stats = {
      total: this.appointments.length,
      pending: this.appointments.filter(apt => apt.status === 'pending').length,
      confirmed: this.appointments.filter(apt => apt.status === 'confirmed').length,
      completed: this.appointments.filter(apt => apt.status === 'completed').length,
      cancelled: this.appointments.filter(apt => apt.status === 'cancelled' || apt.status === 'rejected').length,
      today: this.appointments.filter(apt => 
        apt.appointmentDate.split('T')[0] === today && 
        (apt.status === 'pending' || apt.status === 'confirmed')
      ).length
    };
  }

  applyFilters() {
    this.filteredAppointments = this.appointments.filter(apt => {
      const statusMatch = this.statusFilter === 'all' || apt.status === this.statusFilter;
      const urgencyMatch = this.urgencyFilter === 'all' || apt.urgency === this.urgencyFilter;
      const dateMatch = !this.dateFilter || apt.appointmentDate.split('T')[0] === this.dateFilter;
      
      return statusMatch && urgencyMatch && dateMatch;
    });
  }

  onFilterChange() {
    this.applyFilters();
  }

  clearFilters() {
    this.statusFilter = 'all';
    this.dateFilter = '';
    this.urgencyFilter = 'all';
    this.applyFilters();
  }

  async updateAppointmentStatus(appointment: Appointment, newStatus: string) {
    const loading = await this.loadingController.create({
      message: 'Updating appointment...',
    });
    await loading.present();

    try {
      const appointmentDoc = doc(this.firestore, 'appointments', appointment.id!);
      
      const updateData: any = {
        status: newStatus
      };

      // Add vet notes if rejecting or completing
      if (newStatus === 'rejected' || newStatus === 'completed') {
        const alert = await this.alertController.create({
          header: 'Add Notes',
          message: `Please add notes for ${newStatus === 'rejected' ? 'rejection' : 'completion'}:`,
          inputs: [
            {
              name: 'notes',
              type: 'textarea',
              placeholder: 'Enter notes here...'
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
                if (data.notes) {
                  updateData.vetNotes = data.notes;
                  await updateDoc(appointmentDoc, updateData);
                  this.presentToast(`Appointment ${newStatus}`, 'success');
                }
              }
            }
          ]
        });

        await alert.present();
        await loading.dismiss();
        return;
      }

      await updateDoc(appointmentDoc, updateData);
      this.presentToast(`Appointment ${newStatus}`, 'success');

    } catch (error) {
      console.error('Error updating appointment:', error);
      this.presentToast('Error updating appointment', 'danger');
    } finally {
      await loading.dismiss();
    }
  }

  async confirmAppointment(appointment: Appointment) {
    const alert = await this.alertController.create({
      header: 'Confirm Appointment',
      message: `Confirm appointment with ${appointment.farmerName} on ${this.formatAppointmentDate(appointment.appointmentDate)}?`,
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Confirm',
          handler: () => {
            this.updateAppointmentStatus(appointment, 'confirmed');
          }
        }
      ]
    });

    await alert.present();
  }

  async rejectAppointment(appointment: Appointment) {
    const alert = await this.alertController.create({
      header: 'Reject Appointment',
      message: `Reject appointment with ${appointment.farmerName}?`,
      buttons: [
        {
          text: 'Keep',
          role: 'cancel'
        },
        {
          text: 'Reject',
          role: 'destructive',
          handler: () => {
            this.updateAppointmentStatus(appointment, 'rejected');
          }
        }
      ]
    });

    await alert.present();
  }

  async completeAppointment(appointment: Appointment) {
    this.updateAppointmentStatus(appointment, 'completed');
  }

  async cancelAppointment(appointment: Appointment) {
    const alert = await this.alertController.create({
      header: 'Cancel Appointment',
      message: `Cancel appointment with ${appointment.farmerName}?`,
      buttons: [
        {
          text: 'Keep',
          role: 'cancel'
        },
        {
          text: 'Cancel',
          role: 'destructive',
          handler: () => {
            this.updateAppointmentStatus(appointment, 'cancelled');
          }
        }
      ]
    });

    await alert.present();
  }

  getAppointmentUrgencyColor(urgency: string): string {
    const colors: { [key: string]: string } = {
      'emergency': 'danger',
      'high': 'warning',
      'normal': 'primary',
      'low': 'success'
    };
    return colors[urgency] || 'medium';
  }

  getAppointmentStatusColor(status: string): string {
    const colors: { [key: string]: string } = {
      'pending': 'warning',
      'confirmed': 'success',
      'completed': 'primary',
      'cancelled': 'danger',
      'rejected': 'danger'
    };
    return colors[status] || 'medium';
  }

  formatAppointmentDate(dateString: string): string {
    if (!dateString) return 'Unknown';
    
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  isAppointmentToday(dateString: string): boolean {
    const today = new Date().toISOString().split('T')[0];
    return dateString.split('T')[0] === today;
  }

  isAppointmentUpcoming(dateString: string): boolean {
    const appointmentDate = new Date(dateString);
    const now = new Date();
    return appointmentDate > now;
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

  // Add the missing methods for the stats cards:
  getStatsArray(): { key: string; label: string; value: number }[] {
    return [
      { key: 'total', label: 'Total', value: this.stats.total },
      { key: 'pending', label: 'Pending', value: this.stats.pending },
      { key: 'confirmed', label: 'Confirmed', value: this.stats.confirmed },
      { key: 'completed', label: 'Completed', value: this.stats.completed },
      { key: 'cancelled', label: 'Cancelled', value: this.stats.cancelled },
      { key: 'today', label: "Today's", value: this.stats.today }
    ];
  }

  getStatIcon(statKey: string): string {
    const icons: { [key: string]: string } = {
      'total': 'calendar',
      'pending': 'time',
      'confirmed': 'checkmark-circle',
      'completed': 'checkmark-done',
      'cancelled': 'close-circle',
      'today': 'today'
    };
    return icons[statKey] || 'calendar';
  }

  onStatCardClick(statKey: string) {
    // Set filter based on clicked stat card
    if (statKey === 'today') {
      const today = new Date().toISOString().split('T')[0];
      this.dateFilter = today;
      this.statusFilter = 'all';
    } else if (statKey !== 'total') {
      this.statusFilter = statKey;
      this.dateFilter = '';
    }
    this.applyFilters();
  }
}