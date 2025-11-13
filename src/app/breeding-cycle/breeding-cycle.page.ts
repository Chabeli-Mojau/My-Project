import { Component, OnInit, OnDestroy } from '@angular/core';
import { AlertController, LoadingController, ToastController } from '@ionic/angular';
import { Router } from '@angular/router';
import { Firestore, collection, collectionData, query, where, addDoc, doc, updateDoc, deleteDoc, orderBy } from '@angular/fire/firestore';
import { Auth, authState } from '@angular/fire/auth';
import { Observable, Subscription, map, firstValueFrom } from 'rxjs';

interface BreedingRecord {
  id?: string;
  animalId: string;
  animalName: string;
  animalType: string;
  breed: string;
  breedingDate: Date;
  expectedBirthDate: Date;
  actualBirthDate?: Date;
  status: 'pregnant' | 'birth' | 'failed' | 'in-progress';
  pregnancyConfirmed: boolean;
  notes: string;
  ownerId: string;
  createdAt: Date;
}

interface Animal {
  id?: string;
  name: string;
  type: string;
  breed: string;
  age: number;
  gender: 'male' | 'female';
  lastBreedingDate?: Date;
  isPregnant: boolean;
  healthStatus: string;
  ownerId: string;
}

interface AIPrediction {
  animalId: string;
  animalName: string;
  optimalBreedingDate: Date;
  successProbability: number;
  recommendedAction: string;
  riskFactors: string[];
  nextCheckupDate: Date;
}

@Component({
  selector: 'app-breeding-cycle',
  templateUrl: './breeding-cycle.page.html',
  styleUrls: ['./breeding-cycle.page.scss'],
  standalone: false
})
export class BreedingCyclePage implements OnInit, OnDestroy {
  currentUserId: string = '';
  breedingRecords: BreedingRecord[] = [];
  animals: Animal[] = [];
  femaleAnimals: Animal[] = [];
  predictions: AIPrediction[] = [];
  
  // Form properties
  newRecord: Partial<BreedingRecord> = {
    status: 'in-progress',
    pregnancyConfirmed: false
  };
  
  // UI state
  selectedTab: 'records' | 'predictions' | 'new' = 'records';
  isAddingRecord = false;
  loading = true;

  // Computed properties
  get pregnantCount(): number {
    return this.breedingRecords.filter(r => r.status === 'pregnant').length;
  }
  
  private subscriptions: Subscription = new Subscription();

  constructor(
    private firestore: Firestore,
    private auth: Auth,
    private alertController: AlertController,
    private loadingController: LoadingController,
    private toastController: ToastController,
    private router: Router
  ) {}

  async ngOnInit() {
    await this.initializeUser();
    this.loadData();
  }

  async initializeUser() {
    try {
      const user = await firstValueFrom(authState(this.auth));
      if (user) {
        this.currentUserId = user.uid;
      } else {
        this.router.navigate(['/login']);
      }
    } catch (error) {
      console.error('Error initializing user:', error);
    }
  }

  loadData() {
    if (!this.currentUserId) return;

    // Load breeding records
    const breedingCollection = collection(this.firestore, 'breedingRecords');
    const breedingQuery = query(
      breedingCollection, 
      where('ownerId', '==', this.currentUserId),
      orderBy('breedingDate', 'desc')
    );
    
    const breeding$ = collectionData(breedingQuery, { idField: 'id' }) as Observable<BreedingRecord[]>;

    // Load animals
    const animalsCollection = collection(this.firestore, 'livestock');
    const animalsQuery = query(
      animalsCollection, 
      where('ownerId', '==', this.currentUserId)
    );
    
    const animals$ = collectionData(animalsQuery, { idField: 'id' }) as Observable<Animal[]>;

    const breedingSub = breeding$.subscribe(records => {
      this.breedingRecords = records.map(record => ({
        ...record,
        breedingDate: this.toDate(record.breedingDate),
        expectedBirthDate: this.toDate(record.expectedBirthDate),
        actualBirthDate: record.actualBirthDate ? this.toDate(record.actualBirthDate) : undefined,
        createdAt: this.toDate(record.createdAt)
      }));
      this.generatePredictions();
    });

    const animalsSub = animals$.subscribe(animals => {
      this.animals = animals;
      this.femaleAnimals = animals.filter(animal => 
        animal.gender === 'female' && 
        animal.healthStatus?.toLowerCase() !== 'sick'
      );
    });

    this.subscriptions.add(breedingSub);
    this.subscriptions.add(animalsSub);
    
    this.loading = false;
  }

  toDate(value: any): Date {
    if (value instanceof Date) return value;
    if (value?.toDate) return value.toDate();
    return new Date(value);
  }

  generatePredictions() {
    // AI Prediction Logic based on:
    // 1. Animal breed and type
    // 2. Previous breeding history
    // 3. Health status
    // 4. Seasonal factors
    // 5. Age and reproductive maturity
    
    this.predictions = this.femaleAnimals.map(animal => {
      const lastBreeding = this.breedingRecords
        .filter(record => record.animalId === animal.id)
        .sort((a, b) => b.breedingDate.getTime() - a.breedingDate.getTime())[0];

      return this.calculatePrediction(animal, lastBreeding);
    }).filter(prediction => prediction.successProbability > 0.3);
  }

  calculatePrediction(animal: Animal, lastBreeding?: BreedingRecord): AIPrediction {
    const baseDate = new Date();
    let successProbability = 0.7; // Base probability
    
    // Factor 1: Age optimization (prime breeding age)
    if (animal.age >= 2 && animal.age <= 8) {
      successProbability += 0.15;
    } else if (animal.age < 1 || animal.age > 10) {
      successProbability -= 0.2;
    }

    // Factor 2: Health status
    if (animal.healthStatus?.toLowerCase() === 'healthy') {
      successProbability += 0.1;
    } else if (animal.healthStatus?.toLowerCase() === 'sick') {
      successProbability -= 0.3;
    }

    // Factor 3: Breeding history
    if (lastBreeding) {
      const monthsSinceLastBreeding = this.getMonthsDifference(baseDate, lastBreeding.breedingDate);
      if (monthsSinceLastBreeding >= 3) {
        successProbability += 0.1; // Adequate recovery time
      } else if (monthsSinceLastBreeding < 2) {
        successProbability -= 0.2; // Too soon
      }

      if (lastBreeding.status === 'birth') {
        successProbability += 0.05; // Previous success
      } else if (lastBreeding.status === 'failed') {
        successProbability -= 0.1; // Previous failure
      }
    }

    // Factor 4: Seasonal optimization (better breeding in certain seasons)
    const currentMonth = baseDate.getMonth();
    let seasonalBonus = 0;
    switch (animal.type.toLowerCase()) {
      case 'cattle':
        seasonalBonus = [0.05, 0.05, 0, -0.05, -0.1, -0.1, -0.05, 0, 0.05, 0.1, 0.1, 0.05][currentMonth];
        break;
      case 'sheep':
      case 'goats':
        seasonalBonus = [0.1, 0.05, 0, -0.05, -0.1, -0.15, -0.1, -0.05, 0, 0.05, 0.1, 0.15][currentMonth];
        break;
      default:
        seasonalBonus = 0;
    }
    successProbability += seasonalBonus;

    // Calculate optimal breeding date (21 days from now ± seasonal adjustment)
    const optimalBreedingDate = new Date(baseDate);
    const daysToAdd = 21 + (seasonalBonus * 10); // Adjust based on season
    optimalBreedingDate.setDate(optimalBreedingDate.getDate() + daysToAdd);

    // Determine risk factors
    const riskFactors: string[] = [];
    if (animal.age < 2) riskFactors.push('Young age');
    if (animal.age > 8) riskFactors.push('Advanced age');
    if (animal.healthStatus?.toLowerCase() !== 'healthy') riskFactors.push('Health concerns');
    if (lastBreeding?.status === 'failed') riskFactors.push('Previous breeding failure');
    if (seasonalBonus < -0.05) riskFactors.push('Suboptimal season');

    // Generate recommendation
    let recommendedAction = 'Proceed with breeding';
    if (successProbability < 0.4) {
      recommendedAction = 'Delay breeding and consult veterinarian';
    } else if (successProbability < 0.6) {
      recommendedAction = 'Monitor health and consider waiting';
    } else if (successProbability > 0.8) {
      recommendedAction = 'Excellent time for breeding';
    }

    // Next checkup date
    const nextCheckupDate = new Date(baseDate);
    nextCheckupDate.setDate(nextCheckupDate.getDate() + 14);

    return {
      animalId: animal.id!,
      animalName: animal.name,
      optimalBreedingDate,
      successProbability: Math.max(0, Math.min(1, successProbability)),
      recommendedAction,
      riskFactors,
      nextCheckupDate
    };
  }

  getMonthsDifference(date1: Date, date2: Date): number {
    return (date1.getFullYear() - date2.getFullYear()) * 12 + 
           (date1.getMonth() - date2.getMonth());
  }

  async addBreedingRecord() {
    if (!this.newRecord.animalId || !this.newRecord.breedingDate) {
      this.showToast('Please fill in all required fields', 'danger');
      return;
    }

    const loading = await this.loadingController.create({
      message: 'Adding breeding record...'
    });
    await loading.present();

    try {
      const selectedAnimal = this.animals.find(a => a.id === this.newRecord.animalId);
      
      const record: BreedingRecord = {
        animalId: this.newRecord.animalId!,
        animalName: selectedAnimal?.name || 'Unknown',
        animalType: selectedAnimal?.type || 'Unknown',
        breed: selectedAnimal?.breed || 'Unknown',
        breedingDate: this.newRecord.breedingDate!,
        expectedBirthDate: this.calculateExpectedBirthDate(this.newRecord.breedingDate!, selectedAnimal?.type),
        status: this.newRecord.status!,
        pregnancyConfirmed: this.newRecord.pregnancyConfirmed || false,
        notes: this.newRecord.notes || '',
        ownerId: this.currentUserId,
        createdAt: new Date()
      };

      const breedingCollection = collection(this.firestore, 'breedingRecords');
      await addDoc(breedingCollection, record);

      // Update animal record if pregnant
      if (record.status === 'pregnant' || record.pregnancyConfirmed) {
        const animalDoc = doc(this.firestore, 'livestock', record.animalId);
        await updateDoc(animalDoc, {
          isPregnant: true,
          lastBreedingDate: record.breedingDate
        });
      }

      this.showToast('Breeding record added successfully!', 'success');
      this.resetForm();
      this.loadData();

    } catch (error) {
      console.error('Error adding breeding record:', error);
      this.showToast('Failed to add breeding record', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  calculateExpectedBirthDate(breedingDate: Date, animalType?: string): Date {
    const birthDate = new Date(breedingDate);
    let gestationDays = 283; // Default for cattle
    
    switch (animalType?.toLowerCase()) {
      case 'sheep':
        gestationDays = 150;
        break;
      case 'goats':
        gestationDays = 150;
        break;
      case 'pigs':
        gestationDays = 114;
        break;
      case 'horse':
        gestationDays = 340;
        break;
    }
    
    birthDate.setDate(birthDate.getDate() + gestationDays);
    return birthDate;
  }

  async updateRecordStatus(recordId: string, status: BreedingRecord['status']) {
    try {
      const recordDoc = doc(this.firestore, 'breedingRecords', recordId);
      const updates: any = { status };
      
      if (status === 'birth') {
        updates.actualBirthDate = new Date();
        
        // Update animal record to not pregnant
        const record = this.breedingRecords.find(r => r.id === recordId);
        if (record) {
          const animalDoc = doc(this.firestore, 'livestock', record.animalId);
          await updateDoc(animalDoc, { isPregnant: false });
        }
      }
      
      await updateDoc(recordDoc, updates);
      this.showToast('Record updated successfully!', 'success');
      this.loadData();
    } catch (error) {
      console.error('Error updating record:', error);
      this.showToast('Failed to update record', 'danger');
    }
  }

  async deleteRecord(recordId: string) {
    const alert = await this.alertController.create({
      header: 'Confirm Delete',
      message: 'Are you sure you want to delete this breeding record?',
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Delete',
          handler: async () => {
            try {
              const recordDoc = doc(this.firestore, 'breedingRecords', recordId);
              await deleteDoc(recordDoc);
              this.showToast('Record deleted successfully!', 'success');
              this.loadData();
            } catch (error) {
              console.error('Error deleting record:', error);
              this.showToast('Failed to delete record', 'danger');
            }
          }
        }
      ]
    });

    await alert.present();
  }

  resetForm() {
    this.newRecord = {
      status: 'in-progress',
      pregnancyConfirmed: false
    };
    this.isAddingRecord = false;
  }

  getStatusColor(status: BreedingRecord['status']): string {
    switch (status) {
      case 'pregnant': return 'success';
      case 'birth': return 'primary';
      case 'failed': return 'danger';
      case 'in-progress': return 'warning';
      default: return 'medium';
    }
  }

  getStatusIcon(status: BreedingRecord['status']): string {
    switch (status) {
      case 'pregnant': return 'heart';
      case 'birth': return 'paw';
      case 'failed': return 'close-circle';
      case 'in-progress': return 'time';
      default: return 'help-circle';
    }
  }

  getDaysUntil(date: Date): string {
    const today = new Date();
    const targetDate = new Date(date);
    const diffTime = targetDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Tomorrow';
    if (diffDays > 0) return `In ${diffDays} days`;
    if (diffDays === -1) return 'Yesterday';
    return `${Math.abs(diffDays)} days ago`;
  }

  getProbabilityColor(probability: number): string {
    if (probability >= 0.8) return 'success';
    if (probability >= 0.6) return 'warning';
    return 'danger';
  }

  async showPredictionDetails(prediction: AIPrediction) {
    const alert = await this.alertController.create({
      header: `Breeding Prediction - ${prediction.animalName}`,
      message: `
        <strong>Optimal Breeding Date:</strong> ${prediction.optimalBreedingDate.toLocaleDateString()}<br>
        <strong>Success Probability:</strong> ${(prediction.successProbability * 100).toFixed(0)}%<br>
        <strong>Recommendation:</strong> ${prediction.recommendedAction}<br>
        <strong>Next Checkup:</strong> ${prediction.nextCheckupDate.toLocaleDateString()}<br>
        <strong>Risk Factors:</strong> ${prediction.riskFactors.length > 0 ? prediction.riskFactors.join(', ') : 'None'}
      `,
      buttons: ['OK']
    });

    await alert.present();
  }

  // Handle segment change
  onSegmentChange(event: any) {
    this.selectedTab = event.detail.value;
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

  ngOnDestroy() {
    this.subscriptions.unsubscribe();
  }
}