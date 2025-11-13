import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { AlertController, LoadingController, ToastController } from '@ionic/angular';
import { Firestore, collection, query, where, onSnapshot } from '@angular/fire/firestore';
import { Auth } from '@angular/fire/auth';
import { Subscription } from 'rxjs';

interface CalendarAppointment {
  id?: string;
  farmerName: string;
  appointmentDate: string;
  appointmentTime: string;
  type: string;
  status: string;
  urgency: string;
  symptoms: string;
}

interface CalendarDay {
  date: Date;
  isCurrentMonth: boolean;
  isToday: boolean;
  appointments: CalendarAppointment[];
}

@Component({
  selector: 'app-vet-calender', // Changed to 'vet-calender'
  templateUrl: './vet-calender.page.html', // Changed to match file name
  styleUrls: ['./vet-calender.page.scss'], // Changed to match file name
  standalone: false
})
export class VetCalenderPage implements OnInit, OnDestroy { // Changed to 'VetCalenderPage'
  private firestore = inject(Firestore);
  private auth = inject(Auth);
  private subscriptions: Subscription = new Subscription();

  currentDate: Date = new Date();
  calendarDays: CalendarDay[] = [];
  selectedDate: Date | null = null;
  selectedDateAppointments: CalendarAppointment[] = [];
  
  appointments: CalendarAppointment[] = [];
  currentVetId: string | null = null;

  constructor(
    private alertController: AlertController,
    private loadingController: LoadingController,
    private toastController: ToastController
  ) {}

  async ngOnInit() {
    await this.initializeVet();
    this.setupCalendar();
    this.setupAppointmentsListener();
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe();
  }

  async initializeVet() {
    const currentUser = this.auth.currentUser;
    if (currentUser) {
      this.currentVetId = currentUser.uid;
    }
  }

  setupCalendar() {
    this.generateCalendar();
  }

  generateCalendar() {
    const year = this.currentDate.getFullYear();
    const month = this.currentDate.getMonth();
    
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startingDayOfWeek = firstDay.getDay();
    
    this.calendarDays = [];

    // Previous month days
    for (let i = startingDayOfWeek - 1; i >= 0; i--) {
      const date = new Date(year, month, -i);
      this.calendarDays.push({
        date,
        isCurrentMonth: false,
        isToday: this.isToday(date),
        appointments: this.getAppointmentsForDate(date)
      });
    }

    // Current month days
    for (let day = 1; day <= lastDay.getDate(); day++) {
      const date = new Date(year, month, day);
      this.calendarDays.push({
        date,
        isCurrentMonth: true,
        isToday: this.isToday(date),
        appointments: this.getAppointmentsForDate(date)
      });
    }

    // Next month days
    const totalCells = 42; // 6 weeks
    const remainingCells = totalCells - this.calendarDays.length;
    for (let day = 1; day <= remainingCells; day++) {
      const date = new Date(year, month + 1, day);
      this.calendarDays.push({
        date,
        isCurrentMonth: false,
        isToday: this.isToday(date),
        appointments: this.getAppointmentsForDate(date)
      });
    }
  }

  setupAppointmentsListener() {
    if (!this.currentVetId) return;

    const appointmentsCollection = collection(this.firestore, 'appointments');
    const appointmentsQuery = query(
      appointmentsCollection,
      where('vetId', '==', this.currentVetId),
      where('status', 'in', ['pending', 'confirmed'])
    );

    const appointmentsSub = onSnapshot(appointmentsQuery, 
      (snapshot) => {
        this.appointments = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        } as CalendarAppointment));
        
        this.generateCalendar();
        if (this.selectedDate) {
          this.selectDate(this.selectedDate);
        }
      },
      (error) => {
        console.error('Error listening to appointments:', error);
      }
    );

    this.subscriptions.add({ unsubscribe: () => appointmentsSub() });
  }

  getAppointmentsForDate(date: Date): CalendarAppointment[] {
    const dateString = date.toISOString().split('T')[0];
    return this.appointments.filter(apt => 
      apt.appointmentDate.split('T')[0] === dateString
    );
  }

  isToday(date: Date): boolean {
    const today = new Date();
    return date.toDateString() === today.toDateString();
  }

  previousMonth() {
    this.currentDate = new Date(this.currentDate.getFullYear(), this.currentDate.getMonth() - 1, 1);
    this.generateCalendar();
  }

  nextMonth() {
    this.currentDate = new Date(this.currentDate.getFullYear(), this.currentDate.getMonth() + 1, 1);
    this.generateCalendar();
  }

  selectDate(date: Date) {
    this.selectedDate = date;
    this.selectedDateAppointments = this.getAppointmentsForDate(date);
  }

  getMonthName(): string {
    return this.currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }

  getAppointmentColor(status: string, urgency: string): string {
    if (status === 'pending') return 'warning';
    if (urgency === 'emergency') return 'danger';
    if (urgency === 'high') return 'warning';
    return 'primary';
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