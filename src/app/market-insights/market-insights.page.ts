import { Component, OnInit, OnDestroy, ViewChild, ElementRef, AfterViewInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController, LoadingController, ToastController } from '@ionic/angular';
import { Firestore, collection, collectionData, query, where, orderBy } from '@angular/fire/firestore';
import { Auth } from '@angular/fire/auth';
import { Chart, registerables } from 'chart.js';
import { Observable, Subscription } from 'rxjs';

// Register Chart.js components
Chart.register(...registerables);

interface MarketListing {
  id?: string;
  title: string;
  description: string;
  animalType: string;
  breed: string;
  age: number;
  weight: number;
  price: number;
  location: string;
  contactInfo: string;
  images: string[];
  sellerId: string;
  sellerName: string;
  createdAt: string;
  status: 'active' | 'sold' | 'expired';
  category: string;
}

interface PriceTrend {
  date: string;
  cattle: number;
  sheep: number;
  goats: number;
  poultry: number;
  pigs: number;
}

interface AIPrediction {
  commodity: string;
  currentPrice: number;
  predictedPrice: number;
  trend: 'up' | 'down' | 'stable';
  confidence: number;
  predictionDate: string;
  factors: string[];
  recommendation: string;
  riskLevel: 'low' | 'medium' | 'high';
}

interface MarketStats {
  totalListings: number;
  activeListings: number;
  averagePrice: number;
  totalValue: number;
  mostPopularCategory: string;
  priceChange30d: number;
}

@Component({
  selector: 'app-market-insights',
  templateUrl: './market-insights.page.html',
  styleUrls: ['./market-insights.page.scss'],
  standalone: false
})
export class MarketInsightsPage implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('priceTrendsChart') priceTrendsChartRef!: ElementRef;
  @ViewChild('marketShareChart') marketShareChartRef!: ElementRef;
  @ViewChild('regionalPricesChart') regionalPricesChartRef!: ElementRef;
  @ViewChild('demandSupplyChart') demandSupplyChartRef!: ElementRef;

  marketListings: MarketListing[] = [];
  priceTrends: PriceTrend[] = [];
  aiPredictions: AIPrediction[] = [];
  marketStats: MarketStats = {
    totalListings: 0,
    activeListings: 0,
    averagePrice: 0,
    totalValue: 0,
    mostPopularCategory: '',
    priceChange30d: 0
  };

  // Charts
  priceTrendsChart: any;
  marketShareChart: any;
  regionalPricesChart: any;
  demandSupplyChart: any;

  // Filter options
  timeRange = '30days';
  animalType = 'all';
  region = 'all';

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

  regions = [
    { value: 'all', label: 'All Regions' },
    { value: 'Maseru', label: 'Maseru' },
    { value: 'Leribe', label: 'Leribe' },
    { value: 'Berea', label: 'Berea' },
    { value: 'Mafeteng', label: 'Mafeteng' },
    { value: 'Mohale\'s Hoek', label: 'Mohale\'s Hoek' }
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
    this.loadMarketData();
    this.generateAIPredictions();
  }

  ngAfterViewInit() {
    setTimeout(() => {
      this.createCharts();
    }, 1000);
  }

  async loadMarketData() {
    const loading = await this.loadingController.create({
      message: 'Loading market insights...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      // In a real app, you would query actual market data from Firestore
      // For now, we'll simulate the data
      this.simulateMarketData();
      this.simulatePriceTrends();
      
      this.calculateMarketStats();
      this.updateCharts();
      
    } catch (error) {
      console.error('Error loading market data:', error);
      this.showToast('Failed to load market insights', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  simulateMarketData() {
    // Simulate market listings data
    this.marketListings = [
      {
        id: '1',
        title: 'Premium Angus Cattle',
        description: 'Healthy Angus cattle ready for sale',
        animalType: 'cattle',
        breed: 'Angus',
        age: 24,
        weight: 450,
        price: 8500,
        location: 'Maseru',
        contactInfo: '+26612345678',
        images: [],
        sellerId: 'seller1',
        sellerName: 'John Mohale',
        createdAt: new Date().toISOString(),
        status: 'active',
        category: 'beef'
      },
      {
        id: '2',
        title: 'Dorper Sheep Flock',
        description: 'Quality Dorper sheep for breeding',
        animalType: 'sheep',
        breed: 'Dorper',
        age: 18,
        weight: 65,
        price: 1200,
        location: 'Leribe',
        contactInfo: '+26623456789',
        images: [],
        sellerId: 'seller2',
        sellerName: 'Mary Senate',
        createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
        status: 'active',
        category: 'meat'
      },
      {
        id: '3',
        title: 'Boer Goats',
        description: 'Healthy Boer goats for sale',
        animalType: 'goats',
        breed: 'Boer',
        age: 12,
        weight: 45,
        price: 800,
        location: 'Berea',
        contactInfo: '+26634567890',
        images: [],
        sellerId: 'seller3',
        sellerName: 'Peter Mokoena',
        createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
        status: 'active',
        category: 'meat'
      }
    ];
  }

  simulatePriceTrends() {
    // Generate price trend data for the last 6 months
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
    this.priceTrends = months.map((month, index) => ({
      date: month,
      cattle: 8000 + Math.random() * 2000,
      sheep: 1000 + Math.random() * 500,
      goats: 700 + Math.random() * 300,
      poultry: 150 + Math.random() * 100,
      pigs: 1200 + Math.random() * 600
    }));
  }

  calculateMarketStats() {
    const activeListings = this.marketListings.filter(listing => listing.status === 'active');
    const totalValue = activeListings.reduce((sum, listing) => sum + listing.price, 0);
    
    this.marketStats = {
      totalListings: this.marketListings.length,
      activeListings: activeListings.length,
      averagePrice: activeListings.length > 0 ? totalValue / activeListings.length : 0,
      totalValue: totalValue,
      mostPopularCategory: this.getMostPopularCategory(),
      priceChange30d: 4.2 // Simulated price change
    };
  }

  getMostPopularCategory(): string {
    const categories = this.marketListings.reduce((acc, listing) => {
      acc[listing.animalType] = (acc[listing.animalType] || 0) + 1;
      return acc;
    }, {} as { [key: string]: number });

    return Object.keys(categories).reduce((a, b) => categories[a] > categories[b] ? a : b, 'cattle');
  }

  async generateAIPredictions() {
    this.isGeneratingPredictions = true;
    
    try {
      // Simulate AI prediction generation
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      this.aiPredictions = [
        {
          commodity: 'Cattle',
          currentPrice: 8500,
          predictedPrice: 8900,
          trend: 'up',
          confidence: 0.82,
          predictionDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          factors: [
            'Increased export demand',
            'Seasonal price patterns',
            'Feed cost stabilization',
            'Government subsidies'
          ],
          recommendation: 'Consider holding sales for 2-3 weeks to benefit from expected price increase',
          riskLevel: 'low'
        },
        {
          commodity: 'Sheep',
          currentPrice: 1200,
          predictedPrice: 1150,
          trend: 'down',
          confidence: 0.75,
          predictionDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          factors: [
            'Oversupply in local market',
            'Decreased festival demand',
            'Competition from imports',
            'Feed price increase'
          ],
          recommendation: 'Sell within next 2 weeks before further price decline',
          riskLevel: 'medium'
        },
        {
          commodity: 'Goats',
          currentPrice: 800,
          predictedPrice: 850,
          trend: 'up',
          confidence: 0.68,
          predictionDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          factors: [
            'Growing export market',
            'Cultural event demand',
            'Limited supply',
            'Strong consumer preference'
          ],
          recommendation: 'Good time to buy for breeding, expect 6.25% return in 30 days',
          riskLevel: 'low'
        },
        {
          commodity: 'Poultry',
          currentPrice: 180,
          predictedPrice: 175,
          trend: 'down',
          confidence: 0.71,
          predictionDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          factors: [
            'Increased local production',
            'Feed cost pressure',
            'Seasonal demand drop',
            'Import competition'
          ],
          recommendation: 'Consider diversifying to other livestock with better margins',
          riskLevel: 'medium'
        }
      ];

      this.lastPredictionUpdate = new Date().toLocaleString();
      this.showToast('AI market predictions updated successfully', 'success');
      
    } catch (error) {
      console.error('Error generating AI predictions:', error);
      this.showToast('Failed to generate market predictions', 'danger');
    } finally {
      this.isGeneratingPredictions = false;
    }
  }

  createCharts() {
    this.createPriceTrendsChart();
    this.createMarketShareChart();
    this.createRegionalPricesChart();
    this.createDemandSupplyChart();
  }

  createPriceTrendsChart() {
    if (!this.priceTrendsChartRef?.nativeElement) return;

    const ctx = this.priceTrendsChartRef.nativeElement.getContext('2d');
    
    this.priceTrendsChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: this.priceTrends.map(trend => trend.date),
        datasets: [
          {
            label: 'Cattle (M)',
            data: this.priceTrends.map(trend => trend.cattle / 1000),
            borderColor: 'rgba(33, 150, 243, 1)',
            backgroundColor: 'rgba(33, 150, 243, 0.1)',
            tension: 0.4,
            fill: true
          },
          {
            label: 'Sheep (M)',
            data: this.priceTrends.map(trend => trend.sheep / 1000),
            borderColor: 'rgba(76, 175, 80, 1)',
            backgroundColor: 'rgba(76, 175, 80, 0.1)',
            tension: 0.4,
            fill: true
          },
          {
            label: 'Goats (M)',
            data: this.priceTrends.map(trend => trend.goats / 1000),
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
            beginAtZero: false,
            title: {
              display: true,
              text: 'Price (Thousands M)'
            }
          }
        },
        plugins: {
          title: {
            display: true,
            text: 'Livestock Price Trends',
            font: {
              size: 16
            }
          }
        }
      }
    });
  }

  createMarketShareChart() {
    if (!this.marketShareChartRef?.nativeElement) return;

    const ctx = this.marketShareChartRef.nativeElement.getContext('2d');
    
    const marketShareData = {
      cattle: this.marketListings.filter(l => l.animalType === 'cattle').length,
      sheep: this.marketListings.filter(l => l.animalType === 'sheep').length,
      goats: this.marketListings.filter(l => l.animalType === 'goats').length,
      poultry: this.marketListings.filter(l => l.animalType === 'poultry').length,
      pigs: this.marketListings.filter(l => l.animalType === 'pigs').length
    };
    
    this.marketShareChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Cattle', 'Sheep', 'Goats', 'Poultry', 'Pigs'],
        datasets: [{
          data: [
            marketShareData.cattle,
            marketShareData.sheep,
            marketShareData.goats,
            marketShareData.poultry,
            marketShareData.pigs
          ],
          backgroundColor: [
            'rgba(33, 150, 243, 0.8)',
            'rgba(76, 175, 80, 0.8)',
            'rgba(255, 152, 0, 0.8)',
            'rgba(156, 39, 176, 0.8)',
            'rgba(244, 67, 54, 0.8)'
          ],
          borderColor: [
            'rgba(33, 150, 243, 1)',
            'rgba(76, 175, 80, 1)',
            'rgba(255, 152, 0, 1)',
            'rgba(156, 39, 176, 1)',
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
            text: 'Market Share by Livestock Type',
            font: {
              size: 16
            }
          }
        }
      }
    });
  }

  createRegionalPricesChart() {
    if (!this.regionalPricesChartRef?.nativeElement) return;

    const ctx = this.regionalPricesChartRef.nativeElement.getContext('2d');
    
    this.regionalPricesChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: ['Maseru', 'Leribe', 'Berea', 'Mafeteng', 'Mohale\'s Hoek'],
        datasets: [
          {
            label: 'Cattle Price (M)',
            data: [8500, 8200, 8300, 8100, 8000],
            backgroundColor: 'rgba(33, 150, 243, 0.7)'
          },
          {
            label: 'Sheep Price (M)',
            data: [1200, 1150, 1180, 1100, 1050],
            backgroundColor: 'rgba(76, 175, 80, 0.7)'
          },
          {
            label: 'Goats Price (M)',
            data: [800, 780, 790, 770, 750],
            backgroundColor: 'rgba(255, 152, 0, 0.7)'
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
              text: 'Price (M)'
            }
          }
        },
        plugins: {
          title: {
            display: true,
            text: 'Regional Price Comparison',
            font: {
              size: 16
            }
          }
        }
      }
    });
  }

  createDemandSupplyChart() {
    if (!this.demandSupplyChartRef?.nativeElement) return;

    const ctx = this.demandSupplyChartRef.nativeElement.getContext('2d');
    
    this.demandSupplyChart = new Chart(ctx, {
      type: 'radar',
      data: {
        labels: ['Cattle', 'Sheep', 'Goats', 'Poultry', 'Pigs'],
        datasets: [
          {
            label: 'Demand Index',
            data: [85, 70, 75, 90, 65],
            backgroundColor: 'rgba(33, 150, 243, 0.2)',
            borderColor: 'rgba(33, 150, 243, 1)',
            pointBackgroundColor: 'rgba(33, 150, 243, 1)'
          },
          {
            label: 'Supply Index',
            data: [70, 85, 80, 95, 75],
            backgroundColor: 'rgba(76, 175, 80, 0.2)',
            borderColor: 'rgba(76, 175, 80, 1)',
            pointBackgroundColor: 'rgba(76, 175, 80, 1)'
          }
        ]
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
            text: 'Demand vs Supply Analysis',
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
    if (this.priceTrendsChart) {
      this.priceTrendsChart.update();
    }
    if (this.marketShareChart) {
      this.marketShareChart.update();
    }
    if (this.regionalPricesChart) {
      this.regionalPricesChart.update();
    }
    if (this.demandSupplyChart) {
      this.demandSupplyChart.update();
    }
  }

  getTrendColor(trend: string): string {
    switch (trend) {
      case 'up': return 'success';
      case 'down': return 'danger';
      case 'stable': return 'warning';
      default: return 'medium';
    }
  }

  getTrendIcon(trend: string): string {
    switch (trend) {
      case 'up': return 'trending-up';
      case 'down': return 'trending-down';
      case 'stable': return 'remove';
      default: return 'help';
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

  async viewPredictionDetails(prediction: AIPrediction) {
    const priceChange = ((prediction.predictedPrice - prediction.currentPrice) / prediction.currentPrice * 100);
    
    const alert = await this.alertController.create({
      header: `AI Market Prediction: ${prediction.commodity}`,
      message: `
        <div class="prediction-details">
          <div class="price-comparison">
            <div class="current-price">
              <strong>Current Price:</strong> M ${prediction.currentPrice.toLocaleString()}
            </div>
            <div class="predicted-price">
              <strong>Predicted Price:</strong> M ${prediction.predictedPrice.toLocaleString()}
            </div>
            <div class="price-change ${priceChange >= 0 ? 'positive' : 'negative'}">
              <strong>Expected Change:</strong> ${priceChange >= 0 ? '+' : ''}${priceChange.toFixed(2)}%
            </div>
          </div>
          
          <p><strong>Confidence Level:</strong> ${(prediction.confidence * 100).toFixed(1)}%</p>
          <p><strong>Risk Level:</strong> <ion-badge color="${this.getRiskLevelColor(prediction.riskLevel)}">${prediction.riskLevel}</ion-badge></p>
          <p><strong>Prediction Date:</strong> ${new Date(prediction.predictionDate).toLocaleDateString()}</p>
          
          <p><strong>Key Factors:</strong></p>
          <ul>
            ${prediction.factors.map(factor => `<li>${factor}</li>`).join('')}
          </ul>
          
          <p><strong>AI Recommendation:</strong></p>
          <div class="recommendation">
            ${prediction.recommendation}
          </div>
        </div>
      `,
      buttons: [
        {
          text: 'Set Price Alert',
          handler: () => {
            this.setPriceAlert(prediction);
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

  async setPriceAlert(prediction: AIPrediction) {
    const alert = await this.alertController.create({
      header: 'Set Price Alert',
      subHeader: prediction.commodity,
      inputs: [
        {
          name: 'targetPrice',
          type: 'number',
          placeholder: 'Target price (M)',
          value: prediction.predictedPrice.toString()
        },
        {
          name: 'alertType',
          type: 'text',
          placeholder: 'Alert when price goes above/below',
          value: prediction.trend === 'up' ? 'above' : 'below'
        }
      ],
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Set Alert',
          handler: (data) => {
            this.performSetAlert(prediction, data);
          }
        }
      ]
    });

    await alert.present();
  }

  private async performSetAlert(prediction: AIPrediction, alertData: any) {
    const loading = await this.loadingController.create({
      message: 'Setting price alert...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      // Simulate setting alert
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      this.showToast(`Price alert set for ${prediction.commodity} at M ${alertData.targetPrice}`, 'success');
      
    } catch (error) {
      console.error('Error setting alert:', error);
      this.showToast('Failed to set price alert', 'danger');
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

  exportMarketReport() {
    const report = {
      generatedAt: new Date().toISOString(),
      marketStats: this.marketStats,
      predictions: this.aiPredictions,
      priceTrends: this.priceTrends,
      recentListings: this.marketListings.slice(0, 10)
    };

    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `market-insights-report-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    window.URL.revokeObjectURL(url);

    this.showToast('Market report exported successfully', 'success');
  }

  generateTradingOpportunities() {
    // Identify best trading opportunities based on AI predictions
    const opportunities = this.aiPredictions
      .filter(prediction => prediction.confidence > 0.7 && prediction.trend === 'up')
      .sort((a, b) => b.confidence - a.confidence);

    if (opportunities.length > 0) {
      this.showToast(`Found ${opportunities.length} high-confidence trading opportunities`, 'success');
    } else {
      this.showToast('No high-confidence trading opportunities found', 'warning');
    }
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
    if (this.priceTrendsChart) {
      this.priceTrendsChart.destroy();
    }
    if (this.marketShareChart) {
      this.marketShareChart.destroy();
    }
    if (this.regionalPricesChart) {
      this.regionalPricesChart.destroy();
    }
    if (this.demandSupplyChart) {
      this.demandSupplyChart.destroy();
    }
  }
}