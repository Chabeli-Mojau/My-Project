import { Component, OnInit, inject } from '@angular/core';
import { AlertController, LoadingController, ToastController } from '@ionic/angular';
import { Firestore, collection, collectionData, addDoc, query, where, orderBy, getDocs } from '@angular/fire/firestore';
import { Auth } from '@angular/fire/auth';
import { Observable } from 'rxjs';

interface Report {
  id?: string;
  title: string;
  description: string;
  type: string;
  generatedDate: Date;
  generatedBy: string;
  filters: any;
  data: any;
  recordCount: number;
  format: string;
  status: string;
}

interface Farmer {
  id: string;
  name: string;
  email: string;
  location: string;
  livestockCount: number;
}

interface ReportTemplate {
  title: string;
  description: string;
  type: string;
  icon: string;
  badgeColor: string;
  filters: any;
}

@Component({
  selector: 'app-admin-reports',
  templateUrl: './admin-reports.page.html',
  styleUrls: ['./admin-reports.page.scss'],
  standalone: false
})
export class AdminReportsPage implements OnInit {
  private firestore = inject(Firestore);
  private auth = inject(Auth);

  // Report generation form
  selectedReportType: string = '';
  startDate: string = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(); // 30 days ago
  endDate: string = new Date().toISOString();
  outputFormat: string = 'pdf';
  reportTitle: string = '';
  reportDescription: string = '';

  // Filters
  filters = {
    livestockType: [] as string[],
    healthStatus: [] as string[],
    region: [] as string[],
    farmerIds: [] as string[]
  };

  // Data
  farmers: Farmer[] = [];
  recentReports: Report[] = [];
  isGenerating: boolean = false;

  // Report templates
  reportTemplates: ReportTemplate[] = [
    {
      title: 'Monthly Health Summary',
      description: 'Comprehensive health status of all livestock',
      type: 'health-status',
      icon: 'fitness',
      badgeColor: 'success',
      filters: { healthStatus: ['healthy', 'sick', 'under-treatment'] }
    },
    {
      title: 'Breeding Program Report',
      description: 'Analysis of breeding activities and success rates',
      type: 'breeding-analysis',
      icon: 'heart',
      badgeColor: 'danger',
      filters: { livestockType: ['cattle', 'sheep', 'goats'] }
    },
    {
      title: 'Vaccination Coverage',
      description: 'Vaccination status and upcoming schedules',
      type: 'vaccination-tracker',
      icon: 'medical',
      badgeColor: 'primary',
      filters: { livestockType: [] }
    },
    {
      title: 'Financial Overview',
      description: 'Revenue, expenses and profitability analysis',
      type: 'financial-summary',
      icon: 'cash',
      badgeColor: 'warning',
      filters: { region: [] }
    }
  ];

  constructor(
    private alertController: AlertController,
    private loadingController: LoadingController,
    private toastController: ToastController
  ) {}

  async ngOnInit() {
    await this.loadFarmers();
    await this.loadRecentReports();
  }

  async loadFarmers() {
    try {
      const farmersCollection = collection(this.firestore, 'users');
      const farmersQuery = query(farmersCollection, where('role', '==', 'farmer'));
      const farmers$ = collectionData(farmersQuery, { idField: 'id' }) as Observable<Farmer[]>;
      
      farmers$.subscribe(farmers => {
        this.farmers = farmers;
      });
    } catch (error) {
      console.error('Error loading farmers:', error);
      this.presentToast('Error loading farmers data', 'danger');
    }
  }

  async loadRecentReports() {
    try {
      const reportsCollection = collection(this.firestore, 'reports');
      const reportsQuery = query(
        reportsCollection, 
        where('generatedBy', '==', this.auth.currentUser?.uid),
        orderBy('generatedDate', 'desc')
      );
      
      const reports$ = collectionData(reportsQuery, { idField: 'id' }) as Observable<Report[]>;
      reports$.subscribe(reports => {
        this.recentReports = reports.slice(0, 10); // Last 10 reports
      });
    } catch (error) {
      console.error('Error loading reports:', error);
    }
  }

  onReportTypeChange() {
    // Reset filters when report type changes
    this.filters = {
      livestockType: [],
      healthStatus: [],
      region: [],
      farmerIds: []
    };

    // Set default title based on report type
    if (this.selectedReportType && !this.reportTitle) {
      const typeTitles: { [key: string]: string } = {
        'livestock-overview': 'Livestock Overview Report',
        'health-status': 'Health Status Report',
        'breeding-analysis': 'Breeding Analysis Report',
        'vaccination-tracker': 'Vaccination Tracker Report',
        'financial-summary': 'Financial Summary Report',
        'farmer-performance': 'Farmer Performance Report',
        'disease-outbreak': 'Disease Outbreak Report',
        'custom': 'Custom Report'
      };
      this.reportTitle = typeTitles[this.selectedReportType] || 'Custom Report';
    }
  }

  get showLivestockTypeFilter(): boolean {
    return ['livestock-overview', 'health-status', 'breeding-analysis', 'vaccination-tracker', 'custom'].includes(this.selectedReportType);
  }

  get showHealthStatusFilter(): boolean {
    return ['health-status', 'disease-outbreak', 'custom'].includes(this.selectedReportType);
  }

  get showRegionFilter(): boolean {
    return ['livestock-overview', 'financial-summary', 'farmer-performance', 'custom'].includes(this.selectedReportType);
  }

  get showFarmerFilter(): boolean {
    return ['farmer-performance', 'custom'].includes(this.selectedReportType);
  }

  async generateReport() {
    if (!this.selectedReportType) {
      this.presentToast('Please select a report type', 'warning');
      return;
    }

    this.isGenerating = true;

    try {
      // Simulate report data generation (in real app, this would query Firestore)
      const reportData = await this.generateReportData();
      
      // Create report document
      const report: Report = {
        title: this.reportTitle || 'Untitled Report',
        description: this.reportDescription,
        type: this.selectedReportType,
        generatedDate: new Date(),
        generatedBy: this.auth.currentUser?.uid || '',
        filters: this.filters,
        data: reportData,
        recordCount: reportData.length,
        format: this.outputFormat,
        status: 'completed'
      };

      // Save to Firestore
      const reportsCollection = collection(this.firestore, 'reports');
      await addDoc(reportsCollection, report);

      this.presentToast('Report generated successfully!', 'success');
      this.loadRecentReports();

      // Reset form
      this.resetForm();

    } catch (error) {
      console.error('Error generating report:', error);
      this.presentToast('Error generating report', 'danger');
    } finally {
      this.isGenerating = false;
    }
  }

  async generateReportData(): Promise<any[]> {
    // This is a simplified version - in a real app, you would query Firestore based on filters
    const mockData = [
      { id: 1, type: 'cattle', healthStatus: 'healthy', region: 'maseru', farmerId: 'farmer1', value: 100 },
      { id: 2, type: 'sheep', healthStatus: 'sick', region: 'leribe', farmerId: 'farmer2', value: 50 },
      { id: 3, type: 'goats', healthStatus: 'healthy', region: 'berea', farmerId: 'farmer3', value: 75 },
      // Add more mock data as needed
    ];

    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 2000));

    return mockData.filter(item => {
      let include = true;

      if (this.filters.livestockType.length > 0) {
        include = include && this.filters.livestockType.includes(item.type);
      }

      if (this.filters.healthStatus.length > 0) {
        include = include && this.filters.healthStatus.includes(item.healthStatus);
      }

      if (this.filters.region.length > 0) {
        include = include && this.filters.region.includes(item.region);
      }

      if (this.filters.farmerIds.length > 0) {
        include = include && this.filters.farmerIds.includes(item.farmerId);
      }

      return include;
    });
  }

  loadTemplate(template: ReportTemplate) {
    this.selectedReportType = template.type;
    this.filters = { ...template.filters };
    this.reportTitle = template.title;
    this.reportDescription = template.description;
  }

  async viewReport(report: Report) {
    const alert = await this.alertController.create({
      header: report.title,
      message: `Type: ${report.type}<br>Records: ${report.recordCount}<br>Generated: ${report.generatedDate}`,
      buttons: [
        {
          text: 'View Full Report',
          handler: () => {
            // Navigate to report viewer
            this.presentToast('Opening report viewer...', 'success');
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

  async downloadReport(report: Report) {
    this.presentToast(`Downloading ${report.title} as ${report.format}...`, 'success');
    // Implement download logic based on format
  }

  async deleteReport(report: Report) {
    const alert = await this.alertController.create({
      header: 'Confirm Delete',
      message: `Are you sure you want to delete "${report.title}"?`,
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Delete',
          handler: async () => {
            // In real app, delete from Firestore
            this.presentToast('Report deleted successfully', 'success');
            this.loadRecentReports();
          }
        }
      ]
    });

    await alert.present();
  }

  getReportIcon(type: string): string {
    const icons: { [key: string]: string } = {
      'livestock-overview': 'paw',
      'health-status': 'fitness',
      'breeding-analysis': 'heart',
      'vaccination-tracker': 'medical',
      'financial-summary': 'cash',
      'farmer-performance': 'people',
      'disease-outbreak': 'warning',
      'custom': 'document-text'
    };
    return icons[type] || 'document-text';
  }

  getReportColor(type: string): string {
    const colors: { [key: string]: string } = {
      'livestock-overview': 'primary',
      'health-status': 'success',
      'breeding-analysis': 'danger',
      'vaccination-tracker': 'tertiary',
      'financial-summary': 'warning',
      'farmer-performance': 'secondary',
      'disease-outbreak': 'danger',
      'custom': 'medium'
    };
    return colors[type] || 'medium';
  }

  resetForm() {
    this.selectedReportType = '';
    this.reportTitle = '';
    this.reportDescription = '';
    this.filters = {
      livestockType: [],
      healthStatus: [],
      region: [],
      farmerIds: []
    };
  }

  async refreshData() {
    await this.loadFarmers();
    await this.loadRecentReports();
    this.presentToast('Data refreshed', 'success');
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