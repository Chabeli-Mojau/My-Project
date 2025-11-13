import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { AlertController, LoadingController, ToastController } from '@ionic/angular';
import { Router } from '@angular/router';
import { Firestore, collection, collectionData, addDoc, updateDoc, deleteDoc, doc, query, where, orderBy } from '@angular/fire/firestore';
import { Auth } from '@angular/fire/auth';
import { Observable, Subscription } from 'rxjs';

interface HealthRecord {
  id?: string;
  animalId: string;
  animalName: string;
  animalType: string;
  recordType: string; // vaccination, treatment, checkup, etc.
  date: any;
  description: string;
  medication?: string;
  dosage?: string;
  veterinarian?: string;
  cost?: number;
  nextDate?: any; // for vaccinations or follow-ups
  status: string; // completed, scheduled, in-progress
  notes?: string;
  ownerId: string;
  createdAt: any;
}

interface Livestock {
  id?: string;
  name: string;
  type: string;
  breed: string;
  healthStatus: string;
}

@Component({
  selector: 'app-health-records',
  templateUrl: './health-records.page.html',
  styleUrls: ['./health-records.page.scss'],
  standalone: false
})
export class HealthRecordsPage implements OnInit, OnDestroy {
  private firestore = inject(Firestore);
  private auth = inject(Auth);

  // Data
  healthRecords: HealthRecord[] = [];
  filteredRecords: HealthRecord[] = [];
  livestock: Livestock[] = [];
  private subscriptions: Subscription = new Subscription();

  // Filters
  searchTerm: string = '';
  selectedAnimal: string = 'all';
  selectedRecordType: string = 'all';
  selectedStatus: string = 'all';
  dateRange: string = 'all';

  // Stats
  healthStats = [
    { type: 'total', icon: 'document', value: '0', label: 'Total Records' },
    { type: 'upcoming', icon: 'calendar', value: '0', label: 'Upcoming' },
    { type: 'vaccination', icon: 'fitness', value: '0', label: 'Vaccinations' },
    { type: 'treatment', icon: 'medical', value: '0', label: 'Treatments' }
  ];

  // Quick actions
  quickActions = [
    { label: 'Add Record', icon: 'add-circle', color: 'primary', action: 'addRecord' },
    { label: 'Vaccination', icon: 'fitness', color: 'success', action: 'addVaccination' },
    { label: 'Treatment', icon: 'medical', color: 'warning', action: 'addTreatment' },
    { label: 'Check-up', icon: 'heart', color: 'tertiary', action: 'addCheckup' }
  ];

  // Record types
  recordTypes = [
    { value: 'vaccination', label: 'Vaccination', icon: 'fitness' },
    { value: 'treatment', label: 'Treatment', icon: 'medical' },
    { value: 'checkup', label: 'Check-up', icon: 'heart' },
    { value: 'deworming', label: 'Deworming', icon: 'bug' },
    { value: 'surgery', label: 'Surgery', icon: 'medkit' },
    { value: 'other', label: 'Other', icon: 'document' }
  ];

  // Status options
  statusOptions = [
    { value: 'completed', label: 'Completed', color: 'success' },
    { value: 'scheduled', label: 'Scheduled', color: 'warning' },
    { value: 'in-progress', label: 'In Progress', color: 'tertiary' },
    { value: 'cancelled', label: 'Cancelled', color: 'danger' }
  ];

  constructor(
    private alertController: AlertController,
    private loadingController: LoadingController,
    private toastController: ToastController,
    private router: Router
  ) {}

  async ngOnInit() {
    await this.loadData();
  }

  async loadData() {
    const loading = await this.loadingController.create({
      message: 'Loading health records...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const currentUserId = this.auth.currentUser?.uid;
      if (!currentUserId) {
        this.presentToast('Please log in to view health records', 'warning');
        return;
      }

      // Load livestock for dropdown
      await this.loadLivestock(currentUserId);
      
      // Load health records
      await this.loadHealthRecords(currentUserId);
      
      this.updateStats();
      loading.dismiss();
    } catch (error) {
      console.error('Error loading data:', error);
      this.presentToast('Error loading health records', 'danger');
      loading.dismiss();
    }
  }

  async loadLivestock(userId: string) {
    const livestockCollection = collection(this.firestore, 'livestock');
    const livestockQuery = query(
      livestockCollection, 
      where('ownerId', '==', userId),
      orderBy('name', 'asc')
    );
    
    const livestock$ = collectionData(livestockQuery, { idField: 'id' }) as Observable<Livestock[]>;
    
    const livestockSub = livestock$.subscribe({
      next: (livestock) => {
        this.livestock = livestock;
      },
      error: (error) => {
        console.error('Error loading livestock:', error);
      }
    });

    this.subscriptions.add(livestockSub);
  }

  async loadHealthRecords(userId: string) {
    const recordsCollection = collection(this.firestore, 'healthRecords');
    const recordsQuery = query(
      recordsCollection, 
      where('ownerId', '==', userId),
      orderBy('date', 'desc')
    );
    
    const records$ = collectionData(recordsQuery, { idField: 'id' }) as Observable<HealthRecord[]>;
    
    const recordsSub = records$.subscribe({
      next: (records) => {
        this.healthRecords = records;
        this.filteredRecords = records;
        this.updateStats();
      },
      error: (error) => {
        console.error('Error loading health records:', error);
      }
    });

    this.subscriptions.add(recordsSub);
  }

  updateStats() {
    const total = this.healthRecords.length;
    
    // Upcoming records (next 7 days)
    const upcoming = this.healthRecords.filter(record => {
      if (!record.nextDate) return false;
      const nextDate = record.nextDate instanceof Date ? record.nextDate : new Date(record.nextDate);
      const today = new Date();
      const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
      return nextDate >= today && nextDate <= nextWeek;
    }).length;

    const vaccinations = this.healthRecords.filter(record => record.recordType === 'vaccination').length;
    const treatments = this.healthRecords.filter(record => record.recordType === 'treatment').length;

    this.healthStats[0].value = total.toString();
    this.healthStats[1].value = upcoming.toString();
    this.healthStats[2].value = vaccinations.toString();
    this.healthStats[3].value = treatments.toString();
  }

  filterRecords() {
    this.filteredRecords = this.healthRecords.filter(record => {
      // Search filter
      const matchesSearch = !this.searchTerm || 
        record.animalName?.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        record.description?.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        record.medication?.toLowerCase().includes(this.searchTerm.toLowerCase());

      // Animal filter
      const matchesAnimal = this.selectedAnimal === 'all' || record.animalId === this.selectedAnimal;

      // Record type filter
      const matchesType = this.selectedRecordType === 'all' || record.recordType === this.selectedRecordType;

      // Status filter
      const matchesStatus = this.selectedStatus === 'all' || record.status === this.selectedStatus;

      // Date range filter
      const matchesDate = this.filterByDateRange(record);

      return matchesSearch && matchesAnimal && matchesType && matchesStatus && matchesDate;
    });
  }

  filterByDateRange(record: HealthRecord): boolean {
    if (this.dateRange === 'all') return true;

    const recordDate = record.date instanceof Date ? record.date : new Date(record.date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    switch (this.dateRange) {
      case 'today':
        const todayStart = new Date(today);
        const todayEnd = new Date(today);
        todayEnd.setHours(23, 59, 59, 999);
        return recordDate >= todayStart && recordDate <= todayEnd;

      case 'week':
        const weekStart = new Date(today);
        weekStart.setDate(today.getDate() - today.getDay());
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekStart.getDate() + 6);
        weekEnd.setHours(23, 59, 59, 999);
        return recordDate >= weekStart && recordDate <= weekEnd;

      case 'month':
        const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
        const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0);
        monthEnd.setHours(23, 59, 59, 999);
        return recordDate >= monthStart && recordDate <= monthEnd;

      case 'upcoming':
        if (!record.nextDate) return false;
        const nextDate = record.nextDate instanceof Date ? record.nextDate : new Date(record.nextDate);
        return nextDate >= today;

      default:
        return true;
    }
  }

  // CRUD Operations
  async addHealthRecord(recordType: string = 'other') {
    if (this.livestock.length === 0) {
      this.presentToast('Please add livestock first', 'warning');
      this.router.navigate(['/farmer-livestock']);
      return;
    }

    // First, let the user select an animal
    const animalAlert = await this.alertController.create({
      header: 'Select Animal',
      message: 'Choose an animal for this health record:',
      inputs: this.livestock.map(animal => ({
        name: 'animal',
        type: 'radio',
        label: `${animal.name} (${animal.type})`,
        value: animal.id,
        checked: false
      })),
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Next',
          handler: (selectedAnimal) => {
            if (!selectedAnimal) {
              this.presentToast('Please select an animal', 'warning');
              return false;
            }
            this.presentHealthRecordForm(selectedAnimal, recordType);
            return true;
          }
        }
      ]
    });

    await animalAlert.present();
  }

  async presentHealthRecordForm(animalId: string, recordType: string) {
    const selectedAnimal = this.livestock.find(animal => animal.id === animalId);
    if (!selectedAnimal) {
      this.presentToast('Selected animal not found', 'danger');
      return;
    }

    const alert = await this.alertController.create({
      header: `Add ${this.getRecordTypeLabel(recordType)} for ${selectedAnimal.name}`,
      inputs: [
        {
          name: 'date',
          type: 'date',
          placeholder: 'Date',
          value: new Date().toISOString().split('T')[0]
        },
        {
          name: 'description',
          type: 'text',
          placeholder: 'Description',
          value: recordType === 'vaccination' ? 'Vaccination administered' : 
                 recordType === 'treatment' ? 'Treatment provided' : 
                 recordType === 'checkup' ? 'Routine check-up' : ''
        },
        {
          name: 'medication',
          type: 'text',
          placeholder: 'Medication/Treatment (optional)',
          value: ''
        },
        {
          name: 'dosage',
          type: 'text',
          placeholder: 'Dosage (optional)',
          value: ''
        },
        {
          name: 'veterinarian',
          type: 'text',
          placeholder: 'Veterinarian (optional)',
          value: ''
        },
        {
          name: 'cost',
          type: 'number',
          placeholder: 'Cost (optional)',
          value: ''
        }
      ],
      buttons: [
        {
          text: 'Back',
          handler: () => {
            this.addHealthRecord(recordType);
          }
        },
        {
          text: 'Next',
          handler: (data) => {
            this.presentStatusAndNotesModal(animalId, recordType, data);
          }
        }
      ]
    });

    await alert.present();
  }

  async presentStatusAndNotesModal(animalId: string, recordType: string, formData: any) {
    const alert = await this.alertController.create({
      header: 'Status & Additional Info',
      inputs: [
        {
          name: 'status',
          type: 'radio',
          label: 'Completed',
          value: 'completed',
          checked: true
        },
        {
          name: 'status',
          type: 'radio',
          label: 'Scheduled',
          value: 'scheduled'
        },
        {
          name: 'status',
          type: 'radio',
          label: 'In Progress',
          value: 'in-progress'
        },
        {
          name: 'nextDate',
          type: 'date',
          placeholder: 'Next Due Date (optional)',
          value: ''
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
          text: 'Back',
          handler: () => {
            this.presentHealthRecordForm(animalId, recordType);
          }
        },
        {
          text: 'Save',
          handler: async (additionalData) => {
            const completeData = {
              animalId,
              recordType,
              ...formData,
              ...additionalData
            };
            await this.saveHealthRecord(completeData);
          }
        }
      ]
    });

    await alert.present();
  }

  async saveHealthRecord(data: any) {
    try {
      const currentUser = this.auth.currentUser;
      if (!currentUser) {
        this.presentToast('Please log in to save record', 'warning');
        return;
      }

      // Find selected animal
      const selectedAnimal = this.livestock.find(animal => animal.id === data.animalId);
      if (!selectedAnimal) {
        this.presentToast('Selected animal not found', 'danger');
        return;
      }

      const recordData: HealthRecord = {
        animalId: data.animalId,
        animalName: selectedAnimal.name,
        animalType: selectedAnimal.type,
        recordType: data.recordType,
        date: new Date(data.date),
        description: data.description,
        medication: data.medication || '',
        dosage: data.dosage || '',
        veterinarian: data.veterinarian || '',
        cost: data.cost ? parseFloat(data.cost) : 0,
        nextDate: data.nextDate ? new Date(data.nextDate) : null,
        status: data.status || 'completed',
        notes: data.notes || '',
        ownerId: currentUser.uid,
        createdAt: new Date()
      };

      const recordsCollection = collection(this.firestore, 'healthRecords');
      await addDoc(recordsCollection, recordData);
      
      this.presentToast('Health record added successfully', 'success');
      await this.loadData(); // Refresh data
    } catch (error) {
      console.error('Error saving health record:', error);
      this.presentToast('Error saving health record', 'danger');
    }
  }

  async editRecord(record: HealthRecord) {
    const alert = await this.alertController.create({
      header: 'Edit Health Record',
      inputs: [
        {
          name: 'description',
          type: 'text',
          placeholder: 'Description',
          value: record.description
        },
        {
          name: 'medication',
          type: 'text',
          placeholder: 'Medication/Treatment',
          value: record.medication || ''
        },
        {
          name: 'dosage',
          type: 'text',
          placeholder: 'Dosage',
          value: record.dosage || ''
        },
        {
          name: 'status',
          type: 'radio',
          label: 'Completed',
          value: 'completed',
          checked: record.status === 'completed'
        },
        {
          name: 'status',
          type: 'radio',
          label: 'Scheduled',
          value: 'scheduled',
          checked: record.status === 'scheduled'
        },
        {
          name: 'status',
          type: 'radio',
          label: 'In Progress',
          value: 'in-progress',
          checked: record.status === 'in-progress'
        },
        {
          name: 'notes',
          type: 'textarea',
          placeholder: 'Additional notes',
          value: record.notes || ''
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
            await this.updateHealthRecord(record.id!, data);
          }
        }
      ]
    });

    await alert.present();
  }

  async updateHealthRecord(recordId: string, data: any) {
    try {
      const docRef = doc(this.firestore, 'healthRecords', recordId);
      await updateDoc(docRef, {
        ...data,
        updatedAt: new Date()
      });
      
      this.presentToast('Health record updated successfully', 'success');
      await this.loadData(); // Refresh data
    } catch (error) {
      console.error('Error updating health record:', error);
      this.presentToast('Error updating health record', 'danger');
    }
  }

  async deleteRecord(record: HealthRecord) {
    const alert = await this.alertController.create({
      header: 'Confirm Delete',
      message: `Are you sure you want to delete this health record for ${record.animalName}?`,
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
              if (record.id) {
                const docRef = doc(this.firestore, 'healthRecords', record.id);
                await deleteDoc(docRef);
                this.presentToast('Health record deleted successfully', 'success');
                await this.loadData(); // Refresh data
              }
            } catch (error) {
              console.error('Error deleting health record:', error);
              this.presentToast('Error deleting health record', 'danger');
            }
          }
        }
      ]
    });

    await alert.present();
  }

  async viewRecordDetails(record: HealthRecord) {
    const alert = await this.alertController.create({
      header: 'Health Record Details',
      message: `
        <div class="health-record-details">
          <p><strong>Animal:</strong> ${record.animalName} (${record.animalType})</p>
          <p><strong>Type:</strong> ${this.getRecordTypeLabel(record.recordType)}</p>
          <p><strong>Date:</strong> ${this.formatDate(record.date)}</p>
          <p><strong>Description:</strong> ${record.description}</p>
          ${record.medication ? `<p><strong>Medication:</strong> ${record.medication}</p>` : ''}
          ${record.dosage ? `<p><strong>Dosage:</strong> ${record.dosage}</p>` : ''}
          ${record.veterinarian ? `<p><strong>Veterinarian:</strong> ${record.veterinarian}</p>` : ''}
          ${record.cost ? `<p><strong>Cost:</strong> M ${record.cost}</p>` : ''}
          ${record.nextDate ? `<p><strong>Next Date:</strong> ${this.formatDate(record.nextDate)}</p>` : ''}
          <p><strong>Status:</strong> <span class="status-${record.status}">${this.getStatusLabel(record.status)}</span></p>
          ${record.notes ? `<p><strong>Notes:</strong> ${record.notes}</p>` : ''}
        </div>
      `,
      buttons: [
        {
          text: 'Edit',
          handler: () => {
            this.editRecord(record);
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
  getRecordTypeLabel(type: string): string {
    const typeMap: { [key: string]: string } = {
      'vaccination': 'Vaccination',
      'treatment': 'Treatment',
      'checkup': 'Check-up',
      'deworming': 'Deworming',
      'surgery': 'Surgery',
      'other': 'Other'
    };
    return typeMap[type] || type;
  }

  getStatusLabel(status: string): string {
    const statusMap: { [key: string]: string } = {
      'completed': 'Completed',
      'scheduled': 'Scheduled',
      'in-progress': 'In Progress',
      'cancelled': 'Cancelled'
    };
    return statusMap[status] || status;
  }

  getStatusColor(status: string): string {
    const colorMap: { [key: string]: string } = {
      'completed': 'success',
      'scheduled': 'warning',
      'in-progress': 'tertiary',
      'cancelled': 'danger'
    };
    return colorMap[status] || 'medium';
  }

  getRecordTypeIcon(type: string): string {
    const iconMap: { [key: string]: string } = {
      'vaccination': 'fitness',
      'treatment': 'medical',
      'checkup': 'heart',
      'deworming': 'bug',
      'surgery': 'medkit',
      'other': 'document'
    };
    return iconMap[type] || 'document';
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

  isUpcoming(record: HealthRecord): boolean {
    if (!record.nextDate) return false;
    const nextDate = record.nextDate instanceof Date ? record.nextDate : new Date(record.nextDate);
    const today = new Date();
    return nextDate >= today;
  }

  // Quick Actions
  async performAction(action: string) {
    switch (action) {
      case 'addRecord':
        await this.addHealthRecord('other');
        break;
      case 'addVaccination':
        await this.addHealthRecord('vaccination');
        break;
      case 'addTreatment':
        await this.addHealthRecord('treatment');
        break;
      case 'addCheckup':
        await this.addHealthRecord('checkup');
        break;
    }
  }

  async refreshData() {
    await this.loadData();
    this.presentToast('Health records refreshed', 'success');
  }

  clearFilters() {
    this.searchTerm = '';
    this.selectedAnimal = 'all';
    this.selectedRecordType = 'all';
    this.selectedStatus = 'all';
    this.dateRange = 'all';
    this.filterRecords();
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