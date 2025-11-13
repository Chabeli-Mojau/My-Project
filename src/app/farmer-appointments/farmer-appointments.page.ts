import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { AlertController, LoadingController, ToastController, ModalController } from '@ionic/angular';
import { Firestore, collection, query, where, orderBy, doc, updateDoc, onSnapshot, addDoc, getDocs } from '@angular/fire/firestore';
import { Auth } from '@angular/fire/auth';
import { Subscription } from 'rxjs';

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

interface Veterinarian {
  id: string;
  userId?: string; // Firebase Auth UID - this is what we need to match
  name: string;
  email: string;
  phone: string;
  specialization: string;
  experience: number;
  available?: boolean;
  rating?: number;
  consultationFee?: number;
}

interface TimeSlot {
  time: string;
  display: string;
  available: boolean;
}

interface AppointmentType {
  value: string;
  label: string;
  icon: string;
}

interface UrgencyLevel {
  value: string;
  label: string;
  color: string;
}

@Component({
  selector: 'app-farmer-appointments',
  templateUrl: './farmer-appointments.page.html',
  styleUrls: ['./farmer-appointments.page.scss'],
  standalone: false
})
export class FarmerAppointmentsPage implements OnInit, OnDestroy {
  private firestore = inject(Firestore);
  private auth = inject(Auth);
  private subscriptions: Subscription = new Subscription();

  // Appointments data
  appointments: Appointment[] = [];
  veterinarians: Veterinarian[] = [];
  selectedVet: Veterinarian | null = null;
  currentFarmerId: string | null = null;
  
  // UI State
  activeSegment: string = 'book';
  isLoading: boolean = false;
  isBooking: boolean = false;

  // New appointment form data
  appointmentDate: string = '';
  appointmentTime: string = '';
  appointmentType: string = 'consultation';
  livestockType: string = 'cattle';
  animalCount: number = 1;
  farmerPhone: string = '';
  symptoms: string = '';
  urgency: string = 'normal';

  // Available options
  appointmentTypes: AppointmentType[] = [
    { value: 'consultation', label: 'Consultation', icon: 'chatbubble-ellipses' },
    { value: 'emergency', label: 'Emergency Visit', icon: 'warning' },
    { value: 'vaccination', label: 'Vaccination', icon: 'fitness' },
    { value: 'surgery', label: 'Surgery', icon: 'medkit' },
    { value: 'checkup', label: 'Routine Checkup', icon: 'checkmark-circle' }
  ];

  livestockTypes = [
    { value: 'cattle', label: 'Cattle' },
    { value: 'poultry', label: 'Poultry' },
    { value: 'swine', label: 'Swine' },
    { value: 'sheep', label: 'Sheep' },
    { value: 'goats', label: 'Goats' },
    { value: 'horses', label: 'Horses' },
    { value: 'other', label: 'Other' }
  ];

  urgencyLevels: UrgencyLevel[] = [
    { value: 'low', label: 'Low', color: 'success' },
    { value: 'normal', label: 'Normal', color: 'primary' },
    { value: 'high', label: 'High', color: 'warning' },
    { value: 'emergency', label: 'Emergency', color: 'danger' }
  ];

  availableTimeSlots: TimeSlot[] = [];

  constructor(
    private alertController: AlertController,
    private loadingController: LoadingController,
    private toastController: ToastController,
    private modalController: ModalController
  ) {}

  async ngOnInit() {
    await this.initializeFarmer();
    this.setupAppointmentsListener();
    this.loadVeterinarians();
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe();
  }

  async initializeFarmer() {
    const currentUser = this.auth.currentUser;
    if (currentUser) {
      this.currentFarmerId = currentUser.uid;
    }
  }

  setupAppointmentsListener() {
    if (!this.currentFarmerId) return;

    this.isLoading = true;
    
    const appointmentsCollection = collection(this.firestore, 'appointments');
    const appointmentsQuery = query(
      appointmentsCollection,
      where('farmerId', '==', this.currentFarmerId),
      orderBy('appointmentDate', 'asc')
    );

    const appointmentsSub = onSnapshot(appointmentsQuery, 
      (snapshot) => {
        this.appointments = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        } as Appointment));
        this.isLoading = false;
      },
      (error) => {
        console.error('Error listening to appointments:', error);
        this.isLoading = false;
      }
    );

    this.subscriptions.add({ unsubscribe: () => appointmentsSub() });
  }

  async loadVeterinarians() {
    try {
      const vetsCollection = collection(this.firestore, 'veterinarians');
      const vetsQuery = query(vetsCollection);
      
      const vetsSub = onSnapshot(vetsQuery, async (snapshot) => {
        const vets = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        } as Veterinarian));

        // For veterinarians without userId, try to find their userId from users collection
        const vetsWithUserId = await Promise.all(vets.map(async (vet) => {
          if (vet.userId) {
            return vet; // Already has userId
          }

          // Try to find userId from users collection by email
          try {
            const usersCollection = collection(this.firestore, 'users');
            const userQuery = query(
              usersCollection,
              where('email', '==', vet.email),
              where('role', '==', 'veterinarian')
            );
            const userSnapshot = await getDocs(userQuery);
            
            if (!userSnapshot.empty) {
              const userDoc = userSnapshot.docs[0];
              return {
                ...vet,
                userId: userDoc.data()['uid'] || userDoc.id
              };
            }
          } catch (error) {
            console.error(`Error finding userId for vet ${vet.email}:`, error);
          }

          return vet;
        }));

        this.veterinarians = vetsWithUserId;
      });

      this.subscriptions.add({ unsubscribe: () => vetsSub() });
    } catch (error) {
      console.error('Error loading veterinarians:', error);
    }
  }

  // All the methods your template needs
  refreshData() {
    this.setupAppointmentsListener();
    this.loadVeterinarians();
    this.presentToast('Refreshing data...', 'primary');
  }

  onVetSelect(vet: Veterinarian) {
    this.selectedVet = vet;
  }

  onDateChange() {
    if (this.appointmentDate) {
      this.generateTimeSlots();
    }
  }

  generateTimeSlots() {
    const slots: TimeSlot[] = [];
    const timeFormats = ['9:00 AM', '10:00 AM', '11:00 AM', '12:00 PM', '1:00 PM', '2:00 PM', '3:00 PM', '4:00 PM', '5:00 PM'];
    
    for (let hour = 9; hour <= 17; hour++) {
      const time = `${hour}:00`;
      const display = timeFormats[hour - 9] || `${hour}:00`;
      slots.push({ time, display, available: Math.random() > 0.3 });
    }
    this.availableTimeSlots = slots;
  }

  async bookAppointment() {
    if (!this.selectedVet || !this.appointmentDate || !this.appointmentTime) {
      this.presentToast('Please fill all required fields', 'warning');
      return;
    }

    this.isBooking = true;

    try {
      // Use userId if available, otherwise fall back to document ID
      // The vet-appointments page queries by userId (auth UID), so we need to use that
      const vetId = this.selectedVet.userId || this.selectedVet.id;
      
      if (!vetId) {
        this.presentToast('Invalid veterinarian selected', 'danger');
        return;
      }

      const appointmentData = {
        farmerId: this.currentFarmerId,
        farmerName: this.auth.currentUser?.displayName || 'Farmer',
        farmerEmail: this.auth.currentUser?.email || '',
        farmerPhone: this.farmerPhone,
        vetId: vetId, // Use userId (auth UID) instead of document ID
        vetDocumentId: this.selectedVet.id, // Store document ID separately for reference
        vetName: this.selectedVet.name,
        vetSpecialization: this.selectedVet.specialization,
        appointmentDate: this.appointmentDate,
        appointmentTime: this.appointmentTime,
        type: this.appointmentType,
        livestockType: this.livestockType,
        animalCount: this.animalCount,
        symptoms: this.symptoms,
        urgency: this.urgency,
        status: 'pending',
        createdAt: new Date().toISOString()
      };

      const appointmentsCollection = collection(this.firestore, 'appointments');
      await addDoc(appointmentsCollection, appointmentData);

      this.presentToast('Appointment booked successfully!', 'success');
      this.resetAppointmentForm();
      
    } catch (error) {
      console.error('Error booking appointment:', error);
      this.presentToast('Error booking appointment', 'danger');
    } finally {
      this.isBooking = false;
    }
  }

  resetAppointmentForm() {
    this.selectedVet = null;
    this.appointmentDate = '';
    this.appointmentTime = '';
    this.appointmentType = 'consultation';
    this.livestockType = 'cattle';
    this.animalCount = 1;
    this.farmerPhone = '';
    this.symptoms = '';
    this.urgency = 'normal';
    this.availableTimeSlots = [];
  }

  getVetSpecialization(vet: Veterinarian): string {
    return vet.specialization || 'General Veterinarian';
  }

  viewVetDetails(vet: Veterinarian) {
    this.selectedVet = vet;
  }

  isVetAvailable(vet: Veterinarian): boolean {
    return vet.available !== undefined ? vet.available : true;
  }

  getAppointmentTypeIcon(type: string): string {
    const icons: { [key: string]: string } = {
      'consultation': 'chatbubble-ellipses',
      'emergency': 'warning',
      'vaccination': 'fitness',
      'surgery': 'medkit',
      'checkup': 'checkmark-circle'
    };
    return icons[type] || 'calendar';
  }

  getDaysUntilAppointment(dateString: string): string {
    const appointmentDate = new Date(dateString);
    const today = new Date();
    const diffTime = appointmentDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Tomorrow';
    if (diffDays > 1) return `In ${diffDays} days`;
    return '';
  }

  // Add the missing methods that were causing errors
  formatAppointmentDate(dateString: string): string {
    if (!dateString) return 'Unknown date';
    
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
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

  async cancelAppointment(appointment: Appointment) {
    const alert = await this.alertController.create({
      header: 'Cancel Appointment',
      message: `Are you sure you want to cancel your appointment with ${appointment.vetName}?`,
      buttons: [
        {
          text: 'Keep',
          role: 'cancel'
        },
        {
          text: 'Cancel Appointment',
          role: 'destructive',
          handler: () => {
            this.updateAppointmentStatus(appointment, 'cancelled');
          }
        }
      ]
    });

    await alert.present();
  }

  async updateAppointmentStatus(appointment: Appointment, newStatus: string) {
    const loading = await this.loadingController.create({
      message: 'Updating appointment...',
    });
    await loading.present();

    try {
      const appointmentDoc = doc(this.firestore, 'appointments', appointment.id!);
      await updateDoc(appointmentDoc, { status: newStatus });
      this.presentToast(`Appointment ${newStatus}`, 'success');
    } catch (error) {
      console.error('Error updating appointment:', error);
      this.presentToast('Error updating appointment', 'danger');
    } finally {
      await loading.dismiss();
    }
  }

  get upcomingAppointments(): Appointment[] {
    const today = new Date();
    return this.appointments.filter(apt => 
      new Date(apt.appointmentDate) >= today && 
      apt.status !== 'completed' && 
      apt.status !== 'cancelled' && 
      apt.status !== 'rejected'
    );
  }

  get pastAppointments(): Appointment[] {
    const today = new Date();
    return this.appointments.filter(apt => 
      new Date(apt.appointmentDate) < today || 
      apt.status === 'completed' || 
      apt.status === 'cancelled' || 
      apt.status === 'rejected'
    );
  }

  get today(): string {
    return new Date().toISOString().split('T')[0];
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
}