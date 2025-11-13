import { Component, OnInit, OnDestroy, ViewChild, ElementRef, AfterViewInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController, LoadingController, ToastController } from '@ionic/angular';
import { Firestore, collection, collectionData, query, where, orderBy } from '@angular/fire/firestore';
import { Auth } from '@angular/fire/auth';
import { Chart, registerables } from 'chart.js';
import { Observable, Subscription } from 'rxjs';

// Register Chart.js components
Chart.register(...registerables);

interface HealthRecord {
  id?: string;
  animalId: string;
  animalName: string;
  animalType: string;
  ownerName: string;
  temperature: number;
  heartRate: number;
  respiratoryRate: number;
  weight: number;
  symptoms: string[];
  diagnosis: string;
  treatment: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: 'active' | 'resolved' | 'monitoring';
  recordedBy: string;
  recordedAt: string;
  nextCheckup: string;
}

interface DiseasePrediction {
  disease: string;
  probability: number;
  confidence: number;
  riskLevel: 'low' | 'medium' | 'high';
  symptoms: string[];
  recommendedActions: string[];
  outbreakProbability: number;
}

interface HealthStats {
  totalAnimals: number;
  healthyCount: number;
  sickCount: number;
  underTreatment: number;
  quarantined: number;
  avgTemperature: number;
  avgHeartRate: number;
  outbreakRisk: number;
}

@Component({
  selector: 'app-health-analytics',
  templateUrl: './health-analytics.page.html',
  styleUrls: ['./health-analytics.page.scss'],
  standalone: false
})
export class HealthAnalyticsPage implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('healthTrendsChart') healthTrendsChartRef!: ElementRef;
  @ViewChild('diseaseDistributionChart') diseaseDistributionChartRef!: ElementRef;
  @ViewChild('outbreakRiskChart') outbreakRiskChartRef!: ElementRef;
  @ViewChild('vitalSignsChart') vitalSignsChartRef!: ElementRef;

  healthRecords: HealthRecord[] = [];
  isLoading = false;
  aiPredictions: DiseasePrediction[] = [];
  healthStats: HealthStats = {
    totalAnimals: 0,
    healthyCount: 0,
    sickCount: 0,
    underTreatment: 0,
    quarantined: 0,
    avgTemperature: 0,
    avgHeartRate: 0,
    outbreakRisk: 0
  };

  // Charts
  healthTrendsChart: any;
  diseaseDistributionChart: any;
  outbreakRiskChart: any;
  vitalSignsChart: any;

  // Filter options
  timeRange = '30days';
  animalType = 'all';
  severityFilter = 'all';

  timeRanges = [
    { value: '7days', label: 'Last 7 Days' },
    { value: '30days', label: 'Last 30 Days' },
    { value: '90days', label: 'Last 90 Days' },
    { value: '1year', label: 'Last Year' }
  ];

  animalTypes = [
    { value: 'all', label: 'All Animals' },
    { value: 'cattle', label: 'Cattle' },
    { value: 'sheep', label: 'Sheep' },
    { value: 'goats', label: 'Goats' },
    { value: 'poultry', label: 'Poultry' },
    { value: 'pigs', label: 'Pigs' }
  ];

  severityLevels = [
    { value: 'all', label: 'All Severity' },
    { value: 'low', label: 'Low' },
    { value: 'medium', label: 'Medium' },
    { value: 'high', label: 'High' },
    { value: 'critical', label: 'Critical' }
  ];

  // AI Prediction States
  isGeneratingPredictions = false;
  lastPredictionUpdate = '';

  private firestore = inject(Firestore);
  private auth = inject(Auth);
  private router = inject(Router);
  private subscriptions: Subscription = new Subscription();

  constructor(
    private alertController: AlertController,
    private loadingController: LoadingController,
    private toastController: ToastController
  ) {}

  ngOnInit() {
    this.loadHealthData();
    this.generateAIPredictions();
  }

  ngAfterViewInit() {
    setTimeout(() => {
      this.createCharts();
    }, 1000);
  }

  async loadHealthData() {
    this.isLoading = true;
    const loading = await this.loadingController.create({
      message: 'Loading health analytics...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      // In a real app, you would query actual health records from Firestore
      // For now, we'll simulate the data
      this.simulateHealthData();
      
      this.calculateHealthStats();
      this.updateCharts();
      
    } catch (error) {
      console.error('Error loading health data:', error);
      this.showToast('Failed to load health analytics', 'danger');
    } finally {
      this.isLoading = false;
      loading.dismiss();
    }
  }

  simulateHealthData() {
    // Simulate health records data
    this.healthRecords = [
      {
        id: '1',
        animalId: 'A001',
        animalName: 'Bessie',
        animalType: 'cattle',
        ownerName: 'John Mohale',
        temperature: 38.5,
        heartRate: 65,
        respiratoryRate: 25,
        weight: 450,
        symptoms: ['Lethargy', 'Reduced appetite', 'Mild fever'],
        diagnosis: 'Bovine Respiratory Disease',
        treatment: 'Antibiotics, Rest',
        severity: 'medium',
        status: 'active',
        recordedBy: 'Dr. Smith',
        recordedAt: new Date().toISOString(),
        nextCheckup: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
      },
      {
        id: '2',
        animalId: 'A002',
        animalName: 'Woolly',
        animalType: 'sheep',
        ownerName: 'Mary Senate',
        temperature: 40.2,
        heartRate: 85,
        respiratoryRate: 35,
        weight: 65,
        symptoms: ['High fever', 'Coughing', 'Nasal discharge'],
        diagnosis: 'Pneumonia',
        treatment: 'Antibiotics, Anti-inflammatory',
        severity: 'high',
        status: 'active',
        recordedBy: 'Dr. Smith',
        recordedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
        nextCheckup: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString()
      },
      {
        id: '3',
        animalId: 'A003',
        animalName: 'Billy',
        animalType: 'goats',
        ownerName: 'Peter Mokoena',
        temperature: 39.8,
        heartRate: 90,
        respiratoryRate: 30,
        weight: 45,
        symptoms: ['Diarrhea', 'Dehydration', 'Fever'],
        diagnosis: 'Enterotoxemia',
        treatment: 'Vaccination, Fluid therapy',
        severity: 'critical',
        status: 'monitoring',
        recordedBy: 'Dr. Smith',
        recordedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
        nextCheckup: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString()
      }
    ];
  }

  calculateHealthStats() {
    // Calculate statistics from health records
    const totalRecords = this.healthRecords.length;
    
    this.healthStats = {
      totalAnimals: 156, // This would come from livestock collection
      healthyCount: 128,
      sickCount: 18,
      underTreatment: 8,
      quarantined: 2,
      avgTemperature: this.healthRecords.reduce((sum, record) => sum + record.temperature, 0) / totalRecords,
      avgHeartRate: this.healthRecords.reduce((sum, record) => sum + record.heartRate, 0) / totalRecords,
      outbreakRisk: this.calculateOutbreakRisk()
    };
  }

  calculateOutbreakRisk(): number {
    // Simple outbreak risk calculation based on various factors
    const criticalCases = this.healthRecords.filter(r => r.severity === 'critical').length;
    const highCases = this.healthRecords.filter(r => r.severity === 'high').length;
    const totalCases = this.healthRecords.length;
    
    if (totalCases === 0) return 0;
    
    const riskScore = (criticalCases * 0.6 + highCases * 0.4) / totalCases * 100;
    return Math.min(100, Math.max(0, riskScore * 2)); // Scale for demonstration
  }

  async generateAIPredictions() {
    this.isGeneratingPredictions = true;
    
    try {
      // Simulate AI prediction generation
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      this.aiPredictions = [
        {
          disease: 'Foot and Mouth Disease',
          probability: 0.78,
          confidence: 0.85,
          riskLevel: 'high',
          symptoms: ['Fever', 'Blisters on feet', 'Excessive salivation', 'Lameness'],
          recommendedActions: [
            'Immediate quarantine of affected animals',
            'Disinfect premises and equipment',
            'Contact veterinary authorities',
            'Restrict animal movement'
          ],
          outbreakProbability: 0.65
        },
        {
          disease: 'Bovine Tuberculosis',
          probability: 0.45,
          confidence: 0.72,
          riskLevel: 'medium',
          symptoms: ['Chronic cough', 'Weight loss', 'Lethargy', 'Respiratory distress'],
          recommendedActions: [
            'Regular testing and monitoring',
            'Isolate suspected cases',
            'Improve ventilation in housing',
            'Implement biosecurity measures'
          ],
          outbreakProbability: 0.30
        },
        {
          disease: 'Avian Influenza',
          probability: 0.32,
          confidence: 0.68,
          riskLevel: 'medium',
          symptoms: ['Sudden death', 'Swelling of head', 'Purple discoloration', 'Respiratory signs'],
          recommendedActions: [
            'Enhanced surveillance in poultry',
            'Strict biosecurity protocols',
            'Report to veterinary services',
            'Limit wild bird contact'
          ],
          outbreakProbability: 0.25
        },
        {
          disease: 'African Swine Fever',
          probability: 0.15,
          confidence: 0.60,
          riskLevel: 'low',
          symptoms: ['High fever', 'Loss of appetite', 'Skin redness', 'Abortions'],
          recommendedActions: [
            'Monitor pig populations closely',
            'Control wild boar interactions',
            'Proper waste disposal',
            'Vehicle and equipment disinfection'
          ],
          outbreakProbability: 0.12
        }
      ];

      this.lastPredictionUpdate = new Date().toLocaleString();
      this.showToast('AI predictions updated successfully', 'success');
      
    } catch (error) {
      console.error('Error generating AI predictions:', error);
      this.showToast('Failed to generate AI predictions', 'danger');
    } finally {
      this.isGeneratingPredictions = false;
    }
  }

  createCharts() {
    this.createHealthTrendsChart();
    this.createDiseaseDistributionChart();
    this.createOutbreakRiskChart();
    this.createVitalSignsChart();
  }

  createHealthTrendsChart() {
    if (!this.healthTrendsChartRef?.nativeElement) return;

    const ctx = this.healthTrendsChartRef.nativeElement.getContext('2d');
    
    this.healthTrendsChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'],
        datasets: [
          {
            label: 'Healthy Animals',
            data: [120, 125, 130, 128, 132, 130, 128],
            borderColor: 'rgba(76, 175, 80, 1)',
            backgroundColor: 'rgba(76, 175, 80, 0.1)',
            tension: 0.4,
            fill: true
          },
          {
            label: 'Sick Animals',
            data: [8, 12, 15, 18, 14, 16, 18],
            borderColor: 'rgba(244, 67, 54, 1)',
            backgroundColor: 'rgba(244, 67, 54, 0.1)',
            tension: 0.4,
            fill: true
          },
          {
            label: 'Under Treatment',
            data: [5, 8, 6, 8, 7, 9, 8],
            borderColor: 'rgba(255, 152, 0, 1)',
            backgroundColor: 'rgba(255, 152, 0, 0.1)',
            tension: 0.4,
            fill: true
          }
        ]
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
          title: {
            display: true,
            text: 'Health Trends Over Time',
            font: {
              size: 16
            }
          }
        }
      }
    });
  }

  createDiseaseDistributionChart() {
    if (!this.diseaseDistributionChartRef?.nativeElement) return;

    const ctx = this.diseaseDistributionChartRef.nativeElement.getContext('2d');
    
    this.diseaseDistributionChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Respiratory', 'Digestive', 'Parasitic', 'Metabolic', 'Other'],
        datasets: [{
          data: [45, 25, 15, 10, 5],
          backgroundColor: [
            'rgba(33, 150, 243, 0.8)',
            'rgba(76, 175, 80, 0.8)',
            'rgba(255, 152, 0, 0.8)',
            'rgba(156, 39, 176, 0.8)',
            'rgba(96, 125, 139, 0.8)'
          ],
          borderColor: [
            'rgba(33, 150, 243, 1)',
            'rgba(76, 175, 80, 1)',
            'rgba(255, 152, 0, 1)',
            'rgba(156, 39, 176, 1)',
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
            text: 'Disease Distribution',
            font: {
              size: 16
            }
          }
        }
      }
    });
  }

  createOutbreakRiskChart() {
    if (!this.outbreakRiskChartRef?.nativeElement) return;

    const ctx = this.outbreakRiskChartRef.nativeElement.getContext('2d');
    
    this.outbreakRiskChart = new Chart(ctx, {
      type: 'radar',
      data: {
        labels: ['Foot and Mouth', 'Bovine TB', 'Avian Flu', 'Swine Fever', 'Anthrax'],
        datasets: [{
          label: 'Outbreak Risk',
          data: [78, 45, 32, 15, 8],
          backgroundColor: 'rgba(244, 67, 54, 0.2)',
          borderColor: 'rgba(244, 67, 54, 1)',
          pointBackgroundColor: 'rgba(244, 67, 54, 1)',
          pointBorderColor: '#fff',
          pointHoverBackgroundColor: '#fff',
          pointHoverBorderColor: 'rgba(244, 67, 54, 1)'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          r: {
            beginAtZero: true,
            max: 100,
            ticks: {
              stepSize: 20
            }
          }
        },
        plugins: {
          title: {
            display: true,
            text: 'Disease Outbreak Risk Assessment',
            font: {
              size: 16
            }
          }
        }
      }
    });
  }

  createVitalSignsChart() {
    if (!this.vitalSignsChartRef?.nativeElement) return;

    const ctx = this.vitalSignsChartRef.nativeElement.getContext('2d');
    
    this.vitalSignsChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: ['Cattle', 'Sheep', 'Goats', 'Poultry', 'Pigs'],
        datasets: [
          {
            label: 'Avg Temperature (°C)',
            data: [38.5, 39.5, 39.2, 41.5, 39.0],
            backgroundColor: 'rgba(33, 150, 243, 0.7)',
            yAxisID: 'y'
          },
          {
            label: 'Avg Heart Rate (bpm)',
            data: [65, 85, 90, 280, 95],
            backgroundColor: 'rgba(76, 175, 80, 0.7)',
            yAxisID: 'y1'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            type: 'linear',
            display: true,
            position: 'left',
            title: {
              display: true,
              text: 'Temperature (°C)'
            }
          },
          y1: {
            type: 'linear',
            display: true,
            position: 'right',
            title: {
              display: true,
              text: 'Heart Rate (bpm)'
            },
            grid: {
              drawOnChartArea: false
            }
          }
        },
        plugins: {
          title: {
            display: true,
            text: 'Average Vital Signs by Animal Type',
            font: {
              size: 16
            }
          }
        }
      }
    });
  }

  updateCharts() {
    // Update charts with new data
    if (this.healthTrendsChart) {
      this.healthTrendsChart.update();
    }
    if (this.diseaseDistributionChart) {
      this.diseaseDistributionChart.update();
    }
    if (this.outbreakRiskChart) {
      this.outbreakRiskChart.update();
    }
    if (this.vitalSignsChart) {
      this.vitalSignsChart.update();
    }
  }

  getRiskLevelColor(riskLevel: string): string {
    switch (riskLevel) {
      case 'low': return 'success';
      case 'medium': return 'warning';
      case 'high': return 'danger';
      default: return 'medium';
    }
  }

  getSeverityColor(severity: string): string {
    switch (severity) {
      case 'low': return 'success';
      case 'medium': return 'warning';
      case 'high': return 'danger';
      case 'critical': return 'dark';
      default: return 'medium';
    }
  }

  async viewPredictionDetails(prediction: DiseasePrediction) {
    const alert = await this.alertController.create({
      header: `AI Prediction: ${prediction.disease}`,
      message: `
        <div class="prediction-details">
          <p><strong>Probability:</strong> ${(prediction.probability * 100).toFixed(1)}%</p>
          <p><strong>Confidence:</strong> ${(prediction.confidence * 100).toFixed(1)}%</p>
          <p><strong>Risk Level:</strong> <ion-badge color="${this.getRiskLevelColor(prediction.riskLevel)}">${prediction.riskLevel}</ion-badge></p>
          <p><strong>Outbreak Probability:</strong> ${(prediction.outbreakProbability * 100).toFixed(1)}%</p>
          
          <p><strong>Key Symptoms:</strong></p>
          <ul>
            ${prediction.symptoms.map(symptom => `<li>${symptom}</li>`).join('')}
          </ul>
          
          <p><strong>Recommended Actions:</strong></p>
          <ol>
            ${prediction.recommendedActions.map(action => `<li>${action}</li>`).join('')}
          </ol>
        </div>
      `,
      buttons: [
        {
          text: 'Generate Alert',
          handler: () => {
            this.generateHealthAlert(prediction);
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

  async generateHealthAlert(prediction: DiseasePrediction) {
    const alert = await this.alertController.create({
      header: 'Generate Health Alert',
      message: `Create an emergency alert for ${prediction.disease}? This will notify all veterinarians and farmers in affected areas.`,
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Generate Alert',
          handler: async () => {
            await this.performAlertGeneration(prediction);
          }
        }
      ]
    });

    await alert.present();
  }

  private async performAlertGeneration(prediction: DiseasePrediction) {
    const loading = await this.loadingController.create({
      message: 'Generating health alert...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      // Simulate alert generation
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      this.showToast(`Health alert generated for ${prediction.disease}`, 'success');
      
      // In a real app, you would:
      // 1. Save alert to Firestore
      // 2. Send push notifications
      // 3. Send email/SMS alerts
      // 4. Update dashboard status
      
    } catch (error) {
      console.error('Error generating alert:', error);
      this.showToast('Failed to generate health alert', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  async refreshPredictions() {
    await this.generateAIPredictions();
  }

  onFilterChange() {
    this.updateCharts();
  }

  exportHealthReport() {
    const report = {
      generatedAt: new Date().toISOString(),
      healthStats: this.healthStats,
      predictions: this.aiPredictions,
      recentCases: this.healthRecords.slice(0, 10)
    };

    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `health-analytics-report-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    window.URL.revokeObjectURL(url);

    this.showToast('Health report exported successfully', 'success');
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

  goBack() {
    this.router.navigate(['/admin-dashboard']);
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe();
    
    // Destroy charts
    if (this.healthTrendsChart) {
      this.healthTrendsChart.destroy();
    }
    if (this.diseaseDistributionChart) {
      this.diseaseDistributionChart.destroy();
    }
    if (this.outbreakRiskChart) {
      this.outbreakRiskChart.destroy();
    }
    if (this.vitalSignsChart) {
      this.vitalSignsChart.destroy();
    }
  }
}