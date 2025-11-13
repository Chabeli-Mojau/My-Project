import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AlertController, LoadingController, ToastController, ModalController } from '@ionic/angular';
import { Firestore, collection, collectionData, doc, setDoc, updateDoc, deleteDoc, query, where, orderBy, addDoc } from '@angular/fire/firestore';
import { Auth, authState } from '@angular/fire/auth';
import { Observable, Subscription, map, firstValueFrom } from 'rxjs';

// AI Prediction Interface
interface AIPrediction {
  id?: string;
  animalId: string;
  animalType: string;
  predictedWeight: number;
  recommendedFeed: number;
  feedType: string;
  nutritionalRequirements: {
    protein: number;
    energy: number;
    fiber: number;
    minerals: number;
    [key: string]: number;
  };
  predictionDate: Date;
  confidence: number;
  factors: string[];
  ownerId?: string;
  createdAt?: Date;
}

// Feeding Schedule Interface with index signature
interface FeedingSchedule {
  id?: string;
  animalId: string;
  animalName: string;
  animalType: string;
  schedule: {
    morning: { time: string; amount: number; feedType: string };
    afternoon: { time: string; amount: number; feedType: string };
    evening: { time: string; amount: number; feedType: string };
    [key: string]: { time: string; amount: number; feedType: string };
  };
  totalDailyFeed: number;
  nutritionalBalance: {
    protein: number;
    energy: number;
    fiber: number;
    minerals: number;
    [key: string]: number;
  };
  lastUpdated: Date;
  status: 'active' | 'paused' | 'completed';
  aiRecommendation?: AIPrediction;
  ownerId?: string;
}

// Livestock Interface (extended for feeding)
interface Livestock {
  id?: string;
  name: string;
  type: string;
  breed: string;
  age: number;
  weight: number;
  healthStatus: string;
  productionStage: 'growing' | 'maintenance' | 'lactating' | 'pregnant' | 'breeding';
  activityLevel: 'low' | 'medium' | 'high';
  lastFeeding?: Date;
  feedingNotes?: string;
  ownerId?: string;
}

@Component({
  selector: 'app-feeding-schedule',
  templateUrl: './feeding-schedule.page.html',
  styleUrls: ['./feeding-schedule.page.scss'],
  standalone: false
})
export class FeedingSchedulePage implements OnInit, OnDestroy {
  // Form groups
  scheduleForm!: FormGroup;
  predictionForm!: FormGroup;

  // Data arrays
  livestock: Livestock[] = [];
  feedingSchedules: FeedingSchedule[] = [];
  aiPredictions: AIPrediction[] = [];
  recentFeedings: any[] = [];

  // UI state
  selectedTab: string = 'current';
  isLoading: boolean = false;
  showPredictionModal: boolean = false;
  selectedAnimal: Livestock | null = null;

  // Statistics
  feedingStats = {
    totalAnimals: 0,
    fedToday: 0,
    pendingFeedings: 0,
    monthlyFeedCost: 0
  };

  // Feed types by animal
  feedTypes = {
    cattle: ['Grass Hay', 'Alfalfa', 'Corn Silage', 'Protein Supplement', 'Mineral Mix'],
    sheep: ['Pasture Grass', 'Hay', 'Grain Mix', 'Mineral Block'],
    goats: ['Browse', 'Hay', 'Grain', 'Mineral Supplement'],
    poultry: ['Layer Mash', 'Starter Feed', 'Grower Feed', 'Grit'],
    pigs: ['Starter Feed', 'Grower Feed', 'Finisher Feed', 'Sow Feed']
  };

  // Fixed: Use string arrays for template iteration
  schedulePeriods: string[] = ['morning', 'afternoon', 'evening'];
  nutrients: string[] = ['protein', 'energy', 'fiber', 'minerals'];

  // Nutritional requirements (g per kg body weight)
  nutritionalRequirements = {
    cattle: { protein: 12, energy: 2.5, fiber: 20, minerals: 0.8 },
    sheep: { protein: 10, energy: 2.2, fiber: 18, minerals: 0.6 },
    goats: { protein: 11, energy: 2.3, fiber: 16, minerals: 0.7 },
    poultry: { protein: 18, energy: 3.0, fiber: 5, minerals: 0.5 },
    pigs: { protein: 16, energy: 3.2, fiber: 6, minerals: 0.9 }
  };

  private firestore = inject(Firestore);
  private auth = inject(Auth);
  private subscriptions: Subscription = new Subscription();

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private alertController: AlertController,
    private loadingController: LoadingController,
    private toastController: ToastController,
    private modalController: ModalController
  ) {}

  async ngOnInit() {
    await this.initializeForms();
    await this.loadData();
  }

  initializeForms() {
    // Schedule Form
    this.scheduleForm = this.fb.group({
      animalId: ['', Validators.required],
      morningTime: ['07:00', Validators.required],
      morningAmount: ['', [Validators.required, Validators.min(0.1)]],
      morningFeedType: ['', Validators.required],
      afternoonTime: ['13:00', Validators.required],
      afternoonAmount: ['', [Validators.required, Validators.min(0.1)]],
      afternoonFeedType: ['', Validators.required],
      eveningTime: ['18:00', Validators.required],
      eveningAmount: ['', [Validators.required, Validators.min(0.1)]],
      eveningFeedType: ['', Validators.required]
    });

    // Prediction Form
    this.predictionForm = this.fb.group({
      animalId: ['', Validators.required],
      targetWeight: ['', [Validators.required, Validators.min(1)]],
      timeframe: ['30', [Validators.required, Validators.min(7), Validators.max(365)]],
      includeWeather: [true],
      includeHealth: [true]
    });
  }

  async loadData() {
    const loading = await this.loadingController.create({
      message: 'Loading feeding data...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const user = await firstValueFrom(authState(this.auth));
      if (!user) {
        this.showToast('Please log in to access feeding schedules', 'danger');
        this.router.navigate(['/login']);
        return;
      }

      await this.loadLivestock(user.uid);
      await this.loadFeedingSchedules(user.uid);
      await this.loadAIPredictions(user.uid);
      await this.calculateStatistics();

    } catch (error) {
      console.error('Error loading data:', error);
      this.showToast('Failed to load feeding data', 'danger');
    } finally {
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
    
    const sub = livestock$.subscribe({
      next: (animals) => {
        this.livestock = animals;
        this.feedingStats.totalAnimals = animals.length;
      },
      error: (error) => {
        console.error('Error loading livestock:', error);
      }
    });

    this.subscriptions.add(sub);
  }

  async loadFeedingSchedules(userId: string) {
    const schedulesCollection = collection(this.firestore, 'feedingSchedules');
    const schedulesQuery = query(
      schedulesCollection,
      where('ownerId', '==', userId),
      orderBy('lastUpdated', 'desc')
    );

    const schedules$ = collectionData(schedulesQuery, { idField: 'id' }) as Observable<FeedingSchedule[]>;
    
    const sub = schedules$.subscribe({
      next: (schedules) => {
        this.feedingSchedules = schedules;
        this.updateRecentFeedings();
      },
      error: (error) => {
        console.error('Error loading feeding schedules:', error);
      }
    });

    this.subscriptions.add(sub);
  }

  async loadAIPredictions(userId: string) {
    const predictionsCollection = collection(this.firestore, 'aiPredictions');
    const predictionsQuery = query(
      predictionsCollection,
      where('ownerId', '==', userId),
      orderBy('predictionDate', 'desc')
    );

    const predictions$ = collectionData(predictionsQuery, { idField: 'id' }) as Observable<AIPrediction[]>;
    
    const sub = predictions$.subscribe({
      next: (predictions) => {
        this.aiPredictions = predictions;
      },
      error: (error) => {
        console.error('Error loading AI predictions:', error);
      }
    });

    this.subscriptions.add(sub);
  }

  updateRecentFeedings() {
    this.recentFeedings = this.feedingSchedules
      .slice(0, 10)
      .map(schedule => ({
        animalName: schedule.animalName,
        type: schedule.animalType,
        lastFed: schedule.lastUpdated,
        status: schedule.status,
        totalFeed: schedule.totalDailyFeed
      }));
  }

  async calculateStatistics() {
    const today = new Date().toDateString();
    
    this.feedingStats.fedToday = this.feedingSchedules.filter(schedule => {
      const lastFed = new Date(schedule.lastUpdated).toDateString();
      return lastFed === today && schedule.status === 'active';
    }).length;

    this.feedingStats.pendingFeedings = this.feedingSchedules.filter(
      schedule => schedule.status === 'active'
    ).length;

    // Calculate monthly feed cost (simplified)
    const totalDailyFeed = this.feedingSchedules.reduce((total, schedule) => {
      return total + (schedule.status === 'active' ? schedule.totalDailyFeed : 0);
    }, 0);

    // Assume average feed cost of M 5 per kg
    this.feedingStats.monthlyFeedCost = Math.round(totalDailyFeed * 5 * 30);
  }

  // AI Prediction Methods
  async generateAIPrediction() {
    if (this.predictionForm.invalid) {
      this.showToast('Please fill all required fields', 'warning');
      return;
    }

    const loading = await this.loadingController.create({
      message: 'Generating AI predictions...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const formData = this.predictionForm.value;
      const animal = this.livestock.find(a => a.id === formData.animalId);
      
      if (!animal) {
        throw new Error('Animal not found');
      }

      // Simulate AI prediction (in real app, this would call an AI service)
      const prediction = await this.simulateAIPrediction(animal, formData);
      
      // Save prediction to Firestore
      const user = await firstValueFrom(authState(this.auth));
      if (user) {
        const predictionsCollection = collection(this.firestore, 'aiPredictions');
        await addDoc(predictionsCollection, {
          ...prediction,
          ownerId: user.uid,
          createdAt: new Date()
        });
      }

      this.showToast('AI prediction generated successfully!', 'success');
      this.showPredictionModal = false;
      this.predictionForm.reset();

    } catch (error) {
      console.error('Error generating AI prediction:', error);
      this.showToast('Failed to generate prediction', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  private async simulateAIPrediction(animal: Livestock, formData: any): Promise<AIPrediction> {
    // Simulate AI processing delay
    await new Promise(resolve => setTimeout(resolve, 2000));

    const baseWeight = animal.weight;
    const timeframe = parseInt(formData.timeframe);
    const growthRate = this.calculateGrowthRate(animal.type, animal.productionStage);
    
    const predictedWeight = baseWeight * (1 + (growthRate * timeframe / 30));
    const recommendedFeed = this.calculateRecommendedFeed(animal.type, predictedWeight, animal.productionStage);
    
    const nutritionalReqs = this.nutritionalRequirements[animal.type as keyof typeof this.nutritionalRequirements] || 
                          this.nutritionalRequirements.cattle;

    return {
      animalId: animal.id!,
      animalType: animal.type,
      predictedWeight: Math.round(predictedWeight * 10) / 10,
      recommendedFeed: Math.round(recommendedFeed * 10) / 10,
      feedType: this.getOptimalFeedType(animal.type, animal.productionStage),
      nutritionalRequirements: nutritionalReqs,
      predictionDate: new Date(),
      confidence: 0.85 + (Math.random() * 0.1), // 85-95% confidence
      factors: this.generatePredictionFactors(animal, formData)
    };
  }

  private calculateGrowthRate(animalType: string, productionStage: string): number {
    const growthRates: any = {
      cattle: { growing: 0.03, maintenance: 0.01, lactating: 0.02, pregnant: 0.015, breeding: 0.025 },
      sheep: { growing: 0.04, maintenance: 0.012, lactating: 0.025, pregnant: 0.018, breeding: 0.03 },
      goats: { growing: 0.035, maintenance: 0.01, lactating: 0.022, pregnant: 0.016, breeding: 0.028 },
      poultry: { growing: 0.08, maintenance: 0.015, lactating: 0.035, pregnant: 0.025, breeding: 0.04 },
      pigs: { growing: 0.06, maintenance: 0.02, lactating: 0.04, pregnant: 0.03, breeding: 0.045 }
    };

    return growthRates[animalType]?.[productionStage] || 0.02;
  }

  private calculateRecommendedFeed(animalType: string, weight: number, productionStage: string): number {
    const baseRates: any = {
      cattle: { growing: 0.025, maintenance: 0.02, lactating: 0.03, pregnant: 0.022, breeding: 0.027 },
      sheep: { growing: 0.03, maintenance: 0.022, lactating: 0.035, pregnant: 0.025, breeding: 0.03 },
      goats: { growing: 0.028, maintenance: 0.02, lactating: 0.032, pregnant: 0.024, breeding: 0.029 },
      poultry: { growing: 0.12, maintenance: 0.08, lactating: 0.15, pregnant: 0.1, breeding: 0.13 },
      pigs: { growing: 0.04, maintenance: 0.03, lactating: 0.05, pregnant: 0.035, breeding: 0.045 }
    };

    const rate = baseRates[animalType]?.[productionStage] || 0.025;
    return weight * rate;
  }

  private getOptimalFeedType(animalType: string, productionStage: string): string {
    const optimalFeeds: any = {
      cattle: {
        growing: 'Protein Supplement + Grass Hay',
        maintenance: 'Grass Hay',
        lactating: 'Alfalfa + Protein Supplement',
        pregnant: 'Alfalfa + Mineral Mix',
        breeding: 'Protein Supplement + Corn Silage'
      },
      sheep: {
        growing: 'Grain Mix + Hay',
        maintenance: 'Pasture Grass',
        lactating: 'Grain Mix + Mineral Block',
        pregnant: 'Hay + Mineral Supplement',
        breeding: 'Protein-rich Grain Mix'
      }
    };

    return optimalFeeds[animalType]?.[productionStage] || 'Standard Feed';
  }

  private generatePredictionFactors(animal: Livestock, formData: any): string[] {
    const factors = [
      `Current weight: ${animal.weight}kg`,
      `Animal type: ${animal.type}`,
      `Production stage: ${animal.productionStage}`,
      `Timeframe: ${formData.timeframe} days`
    ];

    if (formData.includeHealth) {
      factors.push(`Health status: ${animal.healthStatus}`);
    }

    if (formData.includeWeather) {
      factors.push('Weather patterns considered');
    }

    factors.push('Historical growth patterns analyzed');
    factors.push('Nutritional requirements optimized');

    return factors;
  }

  // Feeding Schedule Methods
  async createFeedingSchedule() {
    if (this.scheduleForm.invalid) {
      this.showToast('Please fill all required fields', 'warning');
      return;
    }

    const loading = await this.loadingController.create({
      message: 'Creating feeding schedule...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const formData = this.scheduleForm.value;
      const animal = this.livestock.find(a => a.id === formData.animalId);
      
      if (!animal) {
        throw new Error('Animal not found');
      }

      const totalDailyFeed = 
        parseFloat(formData.morningAmount) + 
        parseFloat(formData.afternoonAmount) + 
        parseFloat(formData.eveningAmount);

      const nutritionalBalance = this.calculateNutritionalBalance(animal.type, totalDailyFeed);

      const schedule: FeedingSchedule = {
        animalId: animal.id!,
        animalName: animal.name,
        animalType: animal.type,
        schedule: {
          morning: {
            time: formData.morningTime,
            amount: parseFloat(formData.morningAmount),
            feedType: formData.morningFeedType
          },
          afternoon: {
            time: formData.afternoonTime,
            amount: parseFloat(formData.afternoonAmount),
            feedType: formData.afternoonFeedType
          },
          evening: {
            time: formData.eveningTime,
            amount: parseFloat(formData.eveningAmount),
            feedType: formData.eveningFeedType
          }
        },
        totalDailyFeed,
        nutritionalBalance,
        lastUpdated: new Date(),
        status: 'active'
      };

      // Save to Firestore
      const user = await firstValueFrom(authState(this.auth));
      if (user) {
        const schedulesCollection = collection(this.firestore, 'feedingSchedules');
        await addDoc(schedulesCollection, {
          ...schedule,
          ownerId: user.uid
        });
      }

      this.showToast('Feeding schedule created successfully!', 'success');
      this.scheduleForm.reset();

    } catch (error) {
      console.error('Error creating feeding schedule:', error);
      this.showToast('Failed to create schedule', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  private calculateNutritionalBalance(animalType: string, totalFeed: number): any {
    const requirements = this.nutritionalRequirements[animalType as keyof typeof this.nutritionalRequirements] || 
                        this.nutritionalRequirements.cattle;

    // Simulate nutritional calculation
    return {
      protein: Math.round((totalFeed * requirements.protein / 100) * 10) / 10,
      energy: Math.round((totalFeed * requirements.energy) * 10) / 10,
      fiber: Math.round((totalFeed * requirements.fiber / 100) * 10) / 10,
      minerals: Math.round((totalFeed * requirements.minerals / 100) * 10) / 10
    };
  }

  async markAsFed(scheduleId: string) {
    try {
      const scheduleDoc = doc(this.firestore, 'feedingSchedules', scheduleId);
      await updateDoc(scheduleDoc, {
        lastUpdated: new Date()
      });

      this.showToast('Feeding recorded!', 'success');
      this.loadData(); // Reload data to update statistics
    } catch (error) {
      console.error('Error marking as fed:', error);
      this.showToast('Failed to record feeding', 'danger');
    }
  }

  async toggleScheduleStatus(scheduleId: string, currentStatus: string) {
    const newStatus = currentStatus === 'active' ? 'paused' : 'active';
    
    try {
      const scheduleDoc = doc(this.firestore, 'feedingSchedules', scheduleId);
      await updateDoc(scheduleDoc, {
        status: newStatus
      });

      this.showToast(`Schedule ${newStatus === 'active' ? 'activated' : 'paused'}!`, 'success');
    } catch (error) {
      console.error('Error updating schedule status:', error);
      this.showToast('Failed to update schedule', 'danger');
    }
  }

  async deleteSchedule(scheduleId: string) {
    const alert = await this.alertController.create({
      header: 'Confirm Delete',
      message: 'Are you sure you want to delete this feeding schedule?',
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Delete',
          handler: async () => {
            try {
              const scheduleDoc = doc(this.firestore, 'feedingSchedules', scheduleId);
              await deleteDoc(scheduleDoc);
              this.showToast('Schedule deleted successfully!', 'success');
            } catch (error) {
              console.error('Error deleting schedule:', error);
              this.showToast('Failed to delete schedule', 'danger');
            }
          }
        }
      ]
    });

    await alert.present();
  }

  // Utility Methods
  getFeedTypesForAnimal(animalType: string): string[] {
    return this.feedTypes[animalType as keyof typeof this.feedTypes] || this.feedTypes.cattle;
  }

  getAnimalName(animalId: string): string {
    const animal = this.livestock.find(a => a.id === animalId);
    return animal ? animal.name : 'Unknown Animal';
  }

  getNutritionalScore(schedule: FeedingSchedule): number {
    const { nutritionalBalance } = schedule;
    const requirements = this.nutritionalRequirements[schedule.animalType as keyof typeof this.nutritionalRequirements];
    
    if (!requirements) return 0;

    const proteinScore = Math.min(nutritionalBalance.protein / requirements.protein, 1);
    const energyScore = Math.min(nutritionalBalance.energy / requirements.energy, 1);
    const fiberScore = Math.min(nutritionalBalance.fiber / requirements.fiber, 1);
    const mineralScore = Math.min(nutritionalBalance.minerals / requirements.minerals, 1);

    return Math.round(((proteinScore + energyScore + fiberScore + mineralScore) / 4) * 100);
  }

  getNutritionalColor(score: number): string {
    if (score >= 80) return 'success';
    if (score >= 60) return 'warning';
    return 'danger';
  }

  // UI Methods - Fixed to handle SegmentValue
  selectTab(tab: string | number | undefined) {
    if (typeof tab === 'string') {
      this.selectedTab = tab;
    } else if (typeof tab === 'number') {
      this.selectedTab = tab.toString();
    }
  }

  openPredictionModal(animal?: Livestock) {
    if (animal) {
      this.selectedAnimal = animal;
      this.predictionForm.patchValue({ animalId: animal.id });
    }
    this.showPredictionModal = true;
  }

  closePredictionModal() {
    this.showPredictionModal = false;
    this.selectedAnimal = null;
    this.predictionForm.reset();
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