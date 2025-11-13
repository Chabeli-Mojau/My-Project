import { Component, OnInit, inject } from '@angular/core';
import { AlertController, LoadingController, ToastController } from '@ionic/angular';
import { Firestore, collection, collectionData, query, where, orderBy, doc, getDoc } from '@angular/fire/firestore';
import { Auth } from '@angular/fire/auth';
import { Observable } from 'rxjs';

interface Report {
  id?: string;
  title: string;
  description: string;
  type: string;
  generatedDate: any;
  generatedBy: string;
  filters: any;
  data: any;
  recordCount: number;
  format: string;
  status: string;
  visibleTo: string[];
  isPublic: boolean;
  adminName?: string;
  adminEmail?: string;
}

@Component({
  selector: 'app-farmer-reports',
  templateUrl: './farmer-reports.page.html',
  styleUrls: ['./farmer-reports.page.scss'],
  standalone: false
})
export class FarmerReportsPage implements OnInit {
  private firestore = inject(Firestore);
  private auth = inject(Auth);

  availableReports: Report[] = [];
  filteredReports: Report[] = [];
  
  searchTerm: string = '';
  selectedType: string = 'all';
  sortBy: string = 'newest';
  
  isLoading: boolean = false;

  reportTypes = [
    { value: 'all', label: 'All Reports' },
    { value: 'livestock-overview', label: 'Livestock Overview' },
    { value: 'health-status', label: 'Health Status' },
    { value: 'breeding-analysis', label: 'Breeding Analysis' },
    { value: 'vaccination-tracker', label: 'Vaccination Tracker' },
    { value: 'financial-summary', label: 'Financial Summary' },
    { value: 'farmer-performance', label: 'Farmer Performance' },
    { value: 'disease-outbreak', label: 'Disease Outbreak' }
  ];

  constructor(
    private alertController: AlertController,
    private loadingController: LoadingController,
    private toastController: ToastController
  ) {}

  async ngOnInit() {
    await this.loadReports();
  }

  async loadReports() {
    this.isLoading = true;
    
    try {
      const currentFarmerId = this.auth.currentUser?.uid;
      if (!currentFarmerId) {
        this.presentToast('Please log in to view reports', 'warning');
        return;
      }

      const reportsCollection = collection(this.firestore, 'reports');
      const reportsQuery = query(
        reportsCollection,
        where('status', '==', 'completed'),
        orderBy('generatedDate', 'desc')
      );
      
      const reports$ = collectionData(reportsQuery, { idField: 'id' }) as Observable<Report[]>;
      
      reports$.subscribe(async (reports) => {
        this.availableReports = reports.filter(report => 
          this.canFarmerAccessReport(report, currentFarmerId)
        );
        
        await this.loadAdminNames();
        this.applyFilters();
        this.isLoading = false;
      });

    } catch (error) {
      console.error('Error loading reports:', error);
      this.presentToast('Error loading reports', 'danger');
      this.isLoading = false;
    }
  }

  canFarmerAccessReport(report: Report, farmerId: string): boolean {
    if (report.isPublic) {
      return true;
    }
    
    if (report.visibleTo && report.visibleTo.includes(farmerId)) {
      return true;
    }
    
    if (report.filters?.farmerIds && report.filters.farmerIds.includes(farmerId)) {
      return true;
    }
    
    if (report.type === 'farmer-performance' && 
        report.filters?.farmerIds && 
        report.filters.farmerIds.includes(farmerId)) {
      return true;
    }
    
    return false;
  }

  async loadAdminNames() {
    for (let report of this.availableReports) {
      if (report.generatedBy && !report.adminName) {
        try {
          const adminDoc = doc(this.firestore, 'users', report.generatedBy);
          const adminSnapshot = await getDoc(adminDoc);
          
          if (adminSnapshot.exists()) {
            const adminData = adminSnapshot.data();
            report.adminName = adminData['name'] || 'Administrator';
            report.adminEmail = adminData['email'] || 'admin@system.com';
          } else {
            report.adminName = 'Administrator';
            report.adminEmail = 'admin@system.com';
          }
        } catch (error) {
          console.error('Error loading admin info:', error);
          report.adminName = 'Administrator';
          report.adminEmail = 'admin@system.com';
        }
      }
    }
  }

  applyFilters() {
    this.filteredReports = this.availableReports.filter(report => {
      const matchesSearch = !this.searchTerm || 
        report.title.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        report.description.toLowerCase().includes(this.searchTerm.toLowerCase());
      
      const matchesType = this.selectedType === 'all' || report.type === this.selectedType;
      
      return matchesSearch && matchesType;
    });

    this.sortReports();
  }

  sortReports() {
    this.filteredReports.sort((a, b) => {
      const dateA = a.generatedDate?.toDate ? a.generatedDate.toDate() : new Date(a.generatedDate);
      const dateB = b.generatedDate?.toDate ? b.generatedDate.toDate() : new Date(b.generatedDate);
      
      switch (this.sortBy) {
        case 'newest':
          return dateB.getTime() - dateA.getTime();
        case 'oldest':
          return dateA.getTime() - dateB.getTime();
        case 'title':
          return a.title.localeCompare(b.title);
        default:
          return 0;
      }
    });
  }

  onSearchChange(event: any) {
    this.searchTerm = event.detail.value || '';
    this.applyFilters();
  }

  onTypeChange(event: any) {
    this.selectedType = event.detail.value;
    this.applyFilters();
  }

  onSortChange(event: any) {
    this.sortBy = event.detail.value;
    this.applyFilters();
  }

  async viewReport(report: Report) {
    const alert = await this.alertController.create({
      header: report.title,
      subHeader: `Generated by: ${report.adminName}`,
      message: `
        <div class="report-details">
          <p><strong>Description:</strong> ${report.description}</p>
          <p><strong>Type:</strong> ${this.getReportTypeLabel(report.type)}</p>
          <p><strong>Generated:</strong> ${this.formatDate(report.generatedDate)}</p>
          <p><strong>Records:</strong> ${report.recordCount}</p>
          <p><strong>Format:</strong> ${report.format.toUpperCase()}</p>
        </div>
        
        ${report.data ? `
        <div class="report-preview">
          <h4>Report Preview:</h4>
          <div style="max-height: 200px; overflow-y: auto; background: var(--ion-color-light); padding: 10px; border-radius: 5px;">
            <pre>${JSON.stringify(report.data, null, 2)}</pre>
          </div>
        </div>
        ` : ''}
      `,
      buttons: [
        {
          text: 'Download',
          handler: () => {
            this.downloadReport(report);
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
    const loading = await this.loadingController.create({
      message: `Preparing ${report.title} for download...`,
    });
    await loading.present();

    try {
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      let content: string;
      
      if (report.format === 'pdf') {
        content = this.generatePDFContent(report);
        this.downloadFile(content, `${report.title}.pdf`, 'application/pdf');
      } else if (report.format === 'excel') {
        content = this.generateExcelContent(report);
        this.downloadFile(content, `${report.title}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      } else {
        content = JSON.stringify(report.data, null, 2);
        this.downloadFile(content, `${report.title}.json`, 'application/json');
      }
      
      this.presentToast(`Report downloaded successfully as ${report.format.toUpperCase()}`, 'success');
      
    } catch (error) {
      console.error('Error downloading report:', error);
      this.presentToast('Error downloading report', 'danger');
    } finally {
      await loading.dismiss();
    }
  }

  downloadFile(content: string, filename: string, mimeType: string) {
    const blob = new Blob([content], { type: mimeType });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  }

  generatePDFContent(report: Report): string {
    return `
      PDF Report: ${report.title}
      Generated: ${this.formatDate(report.generatedDate)}
      Description: ${report.description}
      Record Count: ${report.recordCount}
      
      Report Data:
      ${JSON.stringify(report.data, null, 2)}
    `;
  }

  generateExcelContent(report: Report): string {
    return `
      Excel Report: ${report.title}
      Generated: ${this.formatDate(report.generatedDate)}
      Description: ${report.description}
      Record Count: ${report.recordCount}
    `;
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

  getReportTypeLabel(type: string): string {
    const typeMap: { [key: string]: string } = {
      'livestock-overview': 'Livestock Overview',
      'health-status': 'Health Status',
      'breeding-analysis': 'Breeding Analysis',
      'vaccination-tracker': 'Vaccination Tracker',
      'financial-summary': 'Financial Summary',
      'farmer-performance': 'Farmer Performance',
      'disease-outbreak': 'Disease Outbreak',
      'custom': 'Custom Report'
    };
    return typeMap[type] || type;
  }

  formatDate(date: any): string {
    if (!date) return 'Unknown';
    
    const dateObj = date?.toDate ? date.toDate() : new Date(date);
    return dateObj.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  async refreshReports() {
    await this.loadReports();
    this.presentToast('Reports refreshed', 'success');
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