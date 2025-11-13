import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, AlertController, LoadingController, ModalController } from '@ionic/angular';
import { Router } from '@angular/router';
import { Firestore, collection, collectionData, addDoc, updateDoc, doc, deleteDoc, query, where, orderBy } from '@angular/fire/firestore';
import { Auth } from '@angular/fire/auth';
import { Observable, Subscription, map } from 'rxjs';
import { Chart, registerables } from 'chart.js';

// Register Chart.js components
Chart.register(...registerables);

interface BreedingProgram {
  id?: string;
  name: string;
  description: string;
  startDate: string;
  endDate: string;
  targetSpecies: string;
  status: 'active' | 'completed' | 'planned' | 'cancelled';
  successRate: number;
  participants: number;
  budget: number;
  coordinator: string;
  objectives: string[];
  predictedSuccessRate?: number;
  aiConfidence?: number;
}

interface BreedingPrediction {
  programId: string;
  programName: string;
  predictedSuccessRate: number;
  confidence: number;
  factors: {
    name: string;
    impact: 'positive' | 'negative' | 'neutral';
    score: number;
  }[];
  recommendations: string[];
  riskLevel: 'low' | 'medium' | 'high';
}

interface GeneticTrait {
  name: string;
  value: number;
  trend: 'improving' | 'declining' | 'stable';
  target: number;
}

@Component({
  selector: 'app-breeding-programs',
  templateUrl: './breeding-programs.page.html',
  styleUrls: ['./breeding-programs.page.scss'],
  standalone: false
})
export class BreedingProgramsPage implements OnInit, OnDestroy {
  private firestore = inject(Firestore);
  private auth = inject(Auth);
  private router = inject(Router);
  
  private subscriptions: Subscription = new Subscription();

  // UI State
  selectedSegment = 'programs';
  searchTerm = '';
  loading = false;

  // Data
  breedingPrograms: BreedingProgram[] = [];
  filteredPrograms: BreedingProgram[] = [];
  predictions: BreedingPrediction[] = [];
  geneticTraits: GeneticTrait[] = [];

  // Charts
  successRateChart: any;
  geneticTrendsChart: any;

  // New program form
  newProgram: Partial<BreedingProgram> = {
    name: '',
    description: '',
    startDate: new Date().toISOString().split('T')[0],
    endDate: '',
    targetSpecies: 'cattle',
    status: 'planned',
    successRate: 0,
    participants: 0,
    budget: 0,
    coordinator: '',
    objectives: ['']
  };

  // Filter options
  statusFilter = 'all';
  speciesFilter = 'all';

  // Species options
  speciesOptions = ['cattle', 'sheep', 'goats', 'poultry', 'pigs'];

  // Computed properties for template
  get activeProgramsCount(): number {
    return this.breedingPrograms.filter(p => p.status === 'active').length;
  }

  get averageSuccessRate(): number {
    if (this.breedingPrograms.length === 0) return 0;
    const total = this.breedingPrograms.reduce((sum, program) => sum + program.successRate, 0);
    return Math.round(total / this.breedingPrograms.length);
  }

  get totalParticipants(): number {
    return this.breedingPrograms.reduce((sum, program) => sum + program.participants, 0);
  }

  constructor(
    private alertController: AlertController,
    private loadingController: LoadingController,
    private modalController: ModalController
  ) {}

  async ngOnInit() {
    await this.loadBreedingData();
  }

  async loadBreedingData() {
    const loading = await this.loadingController.create({
      message: 'Loading breeding programs...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      await this.loadBreedingPrograms();
      await this.generateAIPredictions();
      await this.loadGeneticTrends();
      
      // Initialize charts after data is loaded
      setTimeout(() => {
        this.createCharts();
      }, 500);
    } catch (error) {
      console.error('Error loading breeding data:', error);
      this.presentAlert('Error', 'Failed to load breeding programs data');
    } finally {
      loading.dismiss();
    }
  }

  async loadBreedingPrograms() {
    const programsCollection = collection(this.firestore, 'breeding-programs');
    const programsQuery = query(programsCollection, orderBy('startDate', 'desc'));
    const programs$ = collectionData(programsQuery, { idField: 'id' }) as Observable<BreedingProgram[]>;

    const programsSub = programs$.subscribe({
      next: (programs) => {
        this.breedingPrograms = programs;
        this.applyFilters();
      },
      error: (error) => {
        console.error('Error fetching breeding programs:', error);
      }
    });

    this.subscriptions.add(programsSub);
  }

  async generateAIPredictions() {
    // Simulate AI prediction generation
    // In a real application, this would call a machine learning API
    this.predictions = this.breedingPrograms.map(program => {
      const baseSuccessRate = Math.random() * 40 + 50; // 50-90%
      const confidence = Math.random() * 30 + 60; // 60-90%
      
      const factors = [
        { name: 'Genetic Diversity', impact: 'positive' as const, score: Math.random() * 40 + 60 },
        { name: 'Environmental Factors', impact: 'neutral' as const, score: Math.random() * 30 + 50 },
        { name: 'Participant Engagement', impact: 'positive' as const, score: Math.random() * 35 + 55 },
        { name: 'Resource Availability', impact: 'negative' as const, score: Math.random() * 25 + 40 }
      ];

      const recommendations = [
        'Increase genetic testing frequency',
        'Optimize feeding protocols',
        'Enhance participant training',
        'Monitor environmental conditions closely'
      ];

      const riskLevel = baseSuccessRate > 80 ? 'low' : baseSuccessRate > 60 ? 'medium' : 'high';

      return {
        programId: program.id || '',
        programName: program.name,
        predictedSuccessRate: Math.round(baseSuccessRate),
        confidence: Math.round(confidence),
        factors,
        recommendations,
        riskLevel
      };
    });

    // Update programs with AI predictions
    this.breedingPrograms = this.breedingPrograms.map(program => {
      const prediction = this.predictions.find(p => p.programId === program.id);
      return {
        ...program,
        predictedSuccessRate: prediction?.predictedSuccessRate,
        aiConfidence: prediction?.confidence
      };
    });
  }

  async loadGeneticTrends() {
    // Simulate genetic trends data
    this.geneticTraits = [
      { name: 'Milk Yield', value: 68, trend: 'improving', target: 75 },
      { name: 'Disease Resistance', value: 72, trend: 'stable', target: 80 },
      { name: 'Growth Rate', value: 65, trend: 'improving', target: 70 },
      { name: 'Fertility Rate', value: 58, trend: 'declining', target: 65 },
      { name: 'Meat Quality', value: 74, trend: 'improving', target: 78 }
    ];
  }

  createCharts() {
    this.createSuccessRateChart();
    this.createGeneticTrendsChart();
  }

  createSuccessRateChart() {
    const canvas = document.getElementById('successRateChart') as HTMLCanvasElement;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const successRates = this.breedingPrograms.map(p => p.successRate);
    const predictedRates = this.breedingPrograms.map(p => p.predictedSuccessRate || 0);

    this.successRateChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: this.breedingPrograms.map(p => p.name),
        datasets: [
          {
            label: 'Current Success Rate',
            data: successRates,
            backgroundColor: 'rgba(54, 162, 235, 0.7)',
            borderColor: 'rgba(54, 162, 235, 1)',
            borderWidth: 1
          },
          {
            label: 'AI Predicted Rate',
            data: predictedRates,
            backgroundColor: 'rgba(255, 99, 132, 0.7)',
            borderColor: 'rgba(255, 99, 132, 1)',
            borderWidth: 1
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            beginAtZero: true,
            max: 100,
            title: {
              display: true,
              text: 'Success Rate (%)'
            }
          }
        },
        plugins: {
          legend: {
            position: 'top'
          },
          title: {
            display: true,
            text: 'Breeding Program Success Rates vs AI Predictions'
          }
        }
      }
    });
  }

  createGeneticTrendsChart() {
    const canvas = document.getElementById('geneticTrendsChart') as HTMLCanvasElement;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    this.geneticTrendsChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'],
        datasets: [
          {
            label: 'Milk Yield',
            data: [62, 64, 63, 66, 67, 68, 68],
            borderColor: 'rgba(54, 162, 235, 1)',
            backgroundColor: 'rgba(54, 162, 235, 0.1)',
            tension: 0.4
          },
          {
            label: 'Disease Resistance',
            data: [70, 71, 72, 71, 72, 72, 72],
            borderColor: 'rgba(75, 192, 192, 1)',
            backgroundColor: 'rgba(75, 192, 192, 0.1)',
            tension: 0.4
          },
          {
            label: 'Growth Rate',
            data: [60, 61, 62, 63, 64, 65, 65],
            borderColor: 'rgba(255, 159, 64, 1)',
            backgroundColor: 'rgba(255, 159, 64, 0.1)',
            tension: 0.4
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            beginAtZero: false,
            min: 50,
            title: {
              display: true,
              text: 'Genetic Score'
            }
          }
        },
        plugins: {
          legend: {
            position: 'top'
          },
          title: {
            display: true,
            text: 'Genetic Traits Progress Over Time'
          }
        }
      }
    });
  }

  // Filtering and Search
  applyFilters() {
    let filtered = this.breedingPrograms;

    // Apply search filter
    if (this.searchTerm) {
      filtered = filtered.filter(program =>
        program.name.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        program.description.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        program.coordinator.toLowerCase().includes(this.searchTerm.toLowerCase())
      );
    }

    // Apply status filter
    if (this.statusFilter !== 'all') {
      filtered = filtered.filter(program => program.status === this.statusFilter);
    }

    // Apply species filter
    if (this.speciesFilter !== 'all') {
      filtered = filtered.filter(program => program.targetSpecies === this.speciesFilter);
    }

    this.filteredPrograms = filtered;
  }

  onSearchChange(event: any) {
    this.searchTerm = event.detail.value || '';
    this.applyFilters();
  }

  onStatusFilterChange(event: any) {
    this.statusFilter = event.detail.value;
    this.applyFilters();
  }

  onSpeciesFilterChange(event: any) {
    this.speciesFilter = event.detail.value;
    this.applyFilters();
  }

  // Program Management
  async addNewProgram() {
    if (!this.validateProgram()) {
      return;
    }

    const loading = await this.loadingController.create({
      message: 'Creating new breeding program...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const programsCollection = collection(this.firestore, 'breeding-programs');
      await addDoc(programsCollection, {
        ...this.newProgram,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });

      this.presentAlert('Success', 'Breeding program created successfully!');
      this.resetNewProgramForm();
      this.loadBreedingPrograms();
    } catch (error) {
      console.error('Error creating breeding program:', error);
      this.presentAlert('Error', 'Failed to create breeding program');
    } finally {
      loading.dismiss();
    }
  }

  validateProgram(): boolean {
    if (!this.newProgram.name || !this.newProgram.description || !this.newProgram.startDate || !this.newProgram.endDate) {
      this.presentAlert('Validation Error', 'Please fill in all required fields');
      return false;
    }

    if (new Date(this.newProgram.startDate) >= new Date(this.newProgram.endDate!)) {
      this.presentAlert('Validation Error', 'End date must be after start date');
      return false;
    }

    return true;
  }

  resetNewProgramForm() {
    this.newProgram = {
      name: '',
      description: '',
      startDate: new Date().toISOString().split('T')[0],
      endDate: '',
      targetSpecies: 'cattle',
      status: 'planned',
      successRate: 0,
      participants: 0,
      budget: 0,
      coordinator: '',
      objectives: ['']
    };
  }

  addObjective() {
    this.newProgram.objectives!.push('');
  }

  removeObjective(index: number) {
    this.newProgram.objectives!.splice(index, 1);
  }

  // Utility Methods
  getSpeciesIcon(species: string): string {
    const icons: { [key: string]: string } = {
      'cattle': 'paw',
      'sheep': 'git-compare',
      'goats': 'accessibility',
      'poultry': 'egg',
      'pigs': 'nutrition'
    };
    return icons[species] || 'paw';
  }

  getStatusColor(status: string): string {
    switch (status) {
      case 'active': return 'success';
      case 'completed': return 'primary';
      case 'planned': return 'warning';
      case 'cancelled': return 'danger';
      default: return 'medium';
    }
  }

  getRiskColor(riskLevel: string): string {
    switch (riskLevel) {
      case 'low': return 'success';
      case 'medium': return 'warning';
      case 'high': return 'danger';
      default: return 'medium';
    }
  }

  getProgressColor(value: number, target: number): string {
    const percentage = (value / target) * 100;
    if (percentage >= 90) return 'success';
    if (percentage >= 70) return 'warning';
    return 'danger';
  }

  // Program Actions
  async editProgram(program: BreedingProgram) {
    // Navigate to edit page or open modal
    this.presentAlert('Edit Program', `Edit functionality for ${program.name} would open here`);
  }

  async deleteProgram(program: BreedingProgram) {
    const alert = await this.alertController.create({
      header: 'Confirm Delete',
      message: `Are you sure you want to delete the breeding program "${program.name}"?`,
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Delete',
          role: 'destructive',
          handler: () => {
            this.performDeleteProgram(program);
          }
        }
      ]
    });

    await alert.present();
  }

  async performDeleteProgram(program: BreedingProgram) {
    if (!program.id) return;

    const loading = await this.loadingController.create({
      message: 'Deleting program...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const programDoc = doc(this.firestore, 'breeding-programs', program.id);
      await deleteDoc(programDoc);
      
      this.presentAlert('Success', 'Breeding program deleted successfully!');
      this.loadBreedingPrograms();
    } catch (error) {
      console.error('Error deleting breeding program:', error);
      this.presentAlert('Error', 'Failed to delete breeding program');
    } finally {
      loading.dismiss();
    }
  }

  async viewProgramDetails(program: BreedingProgram) {
    const alert = await this.alertController.create({
      header: program.name,
      subHeader: `Status: ${program.status}`,
      message: `
        <p><strong>Description:</strong> ${program.description}</p>
        <p><strong>Species:</strong> ${program.targetSpecies}</p>
        <p><strong>Coordinator:</strong> ${program.coordinator}</p>
        <p><strong>Participants:</strong> ${program.participants}</p>
        <p><strong>Budget:</strong> M ${program.budget.toLocaleString()}</p>
        <p><strong>Success Rate:</strong> ${program.successRate}%</p>
        ${program.predictedSuccessRate ? `<p><strong>AI Predicted Success:</strong> ${program.predictedSuccessRate}%</p>` : ''}
      `,
      buttons: ['OK']
    });

    await alert.present();
  }

  // AI Prediction Actions
  async viewPredictionDetails(prediction: BreedingPrediction) {
    const factorsHtml = prediction.factors.map(factor => 
      `<p><strong>${factor.name}:</strong> ${factor.impact} (${factor.score}%)</p>`
    ).join('');

    const recommendationsHtml = prediction.recommendations.map(rec => 
      `<li>${rec}</li>`
    ).join('');

    const alert = await this.alertController.create({
      header: `AI Prediction: ${prediction.programName}`,
      message: `
        <div style="text-align: left;">
          <p><strong>Predicted Success Rate:</strong> ${prediction.predictedSuccessRate}%</p>
          <p><strong>AI Confidence:</strong> ${prediction.confidence}%</p>
          <p><strong>Risk Level:</strong> <span class="risk-${prediction.riskLevel}">${prediction.riskLevel.toUpperCase()}</span></p>
          
          <h4>Key Factors:</h4>
          ${factorsHtml}
          
          <h4>Recommendations:</h4>
          <ul>${recommendationsHtml}</ul>
        </div>
      `,
      buttons: ['OK']
    });

    await alert.present();
  }

  async refreshPredictions() {
    const loading = await this.loadingController.create({
      message: 'Generating new AI predictions...',
      spinner: 'crescent',
      duration: 2000
    });
    await loading.present();

    await this.generateAIPredictions();
    this.updateCharts();
  }

  updateCharts() {
    if (this.successRateChart) {
      this.successRateChart.destroy();
    }
    if (this.geneticTrendsChart) {
      this.geneticTrendsChart.destroy();
    }
    this.createCharts();
  }

  // TrackBy functions
  trackByProgram(index: number, program: BreedingProgram): string {
    return program.id || index.toString();
  }

  trackByPrediction(index: number, prediction: BreedingPrediction): string {
    return prediction.programId;
  }

  trackByObjective(index: number, obj: any): number {
    return index;
  }

  trackByTrait(index: number, trait: GeneticTrait): string {
    return trait.name;
  }

  async presentAlert(header: string, message: string) {
    const alert = await this.alertController.create({
      header,
      message,
      buttons: ['OK']
    });
    await alert.present();
  }

  segmentChanged(event: any) {
    this.selectedSegment = event.detail.value;
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe();
    
    if (this.successRateChart) {
      this.successRateChart.destroy();
    }
    if (this.geneticTrendsChart) {
      this.geneticTrendsChart.destroy();
    }
  }
}