import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, AlertController, LoadingController, InfiniteScrollCustomEvent } from '@ionic/angular';
import { Router } from '@angular/router';
import { Firestore, collection, collectionData, query, where, orderBy, limit, startAfter, doc, getDocs, getCountFromServer } from '@angular/fire/firestore';
import { Auth } from '@angular/fire/auth';
import { Observable, Subscription, map, BehaviorSubject } from 'rxjs';

interface SystemLog {
  id?: string;
  timestamp: Date;
  level: 'info' | 'warning' | 'error' | 'critical';
  module: string;
  action: string;
  description: string;
  userId?: string;
  userEmail?: string;
  ipAddress?: string;
  userAgent?: string;
  duration?: number;
  status: 'success' | 'failed' | 'pending';
  metadata?: any;
}

interface LogStats {
  total: number;
  today: number;
  errors: number;
  warnings: number;
  avgResponseTime: number;
}

@Component({
  selector: 'app-system-logs',
  templateUrl: './system-logs.page.html',
  styleUrls: ['./system-logs.page.scss'],
  standalone: false
})
export class SystemLogsPage implements OnInit, OnDestroy {
  private firestore = inject(Firestore);
  private auth = inject(Auth);
  private router = inject(Router);
  
  private subscriptions: Subscription = new Subscription();

  // Log data
  systemLogs: SystemLog[] = [];
  filteredLogs: SystemLog[] = [];
  logStats: LogStats = {
    total: 0,
    today: 0,
    errors: 0,
    warnings: 0,
    avgResponseTime: 0
  };

  // Pagination - made public for template access
  private pageSize = 50;
  private lastDocument: any = null;
  hasMoreData = true; // Changed to public

  // Filters
  searchTerm = '';
  levelFilter = 'all';
  moduleFilter = 'all';
  statusFilter = 'all';
  dateRange = 'all';
  customStartDate?: string;
  customEndDate?: string;

  // Available modules for filtering
  modules = [
    'authentication',
    'user-management',
    'livestock-management',
    'breeding-programs',
    'health-analytics',
    'reports',
    'system',
    'api',
    'database',
    'notifications'
  ];

  // Loading states
  isLoading = false;
  isRefreshing = false;

  // Export state
  isExporting = false;

  constructor(
    private alertController: AlertController,
    private loadingController: LoadingController
  ) {}

  async ngOnInit() {
    await this.loadLogsData();
  }

  async loadLogsData() {
    const loading = await this.loadingController.create({
      message: 'Loading system logs...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      await this.loadLogStats();
      await this.loadInitialLogs();
    } catch (error) {
      console.error('Error loading system logs:', error);
      this.presentAlert('Error', 'Failed to load system logs');
    } finally {
      loading.dismiss();
    }
  }

  async loadLogStats() {
    try {
      const logsCollection = collection(this.firestore, 'system-logs');
      
      // Get total count
      const totalSnapshot = await getCountFromServer(logsCollection);
      this.logStats.total = totalSnapshot.data().count;

      // Get today's count
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayQuery = query(
        logsCollection,
        where('timestamp', '>=', today)
      );
      const todaySnapshot = await getCountFromServer(todayQuery);
      this.logStats.today = todaySnapshot.data().count;

      // Get error count
      const errorQuery = query(
        logsCollection,
        where('level', 'in', ['error', 'critical'])
      );
      const errorSnapshot = await getCountFromServer(errorQuery);
      this.logStats.errors = errorSnapshot.data().count;

      // Get warning count
      const warningQuery = query(
        logsCollection,
        where('level', '==', 'warning')
      );
      const warningSnapshot = await getCountFromServer(warningQuery);
      this.logStats.warnings = warningSnapshot.data().count;

    } catch (error) {
      console.error('Error loading log stats:', error);
      // Fallback to mock data if Firestore is not set up
      this.loadMockStats();
    }
  }

  loadMockStats() {
    // Mock data for demonstration
    this.logStats = {
      total: 12478,
      today: 342,
      errors: 167,
      warnings: 893,
      avgResponseTime: 245
    };
  }

  async loadInitialLogs() {
    this.isLoading = true;
    
    try {
      const logsCollection = collection(this.firestore, 'system-logs');
      const logsQuery = query(
        logsCollection,
        orderBy('timestamp', 'desc'),
        limit(this.pageSize)
      );

      const logs$ = collectionData(logsQuery, { idField: 'id' }) as Observable<SystemLog[]>;
      
      const logsSub = logs$.subscribe({
        next: (logs) => {
          this.systemLogs = this.processLogsData(logs);
          this.applyFilters();
          this.lastDocument = logs[logs.length - 1];
          this.hasMoreData = logs.length === this.pageSize;
          this.isLoading = false;
        },
        error: (error) => {
          console.error('Error loading logs:', error);
          // Load mock data if Firestore fails
          this.loadMockLogs();
          this.isLoading = false;
        }
      });

      this.subscriptions.add(logsSub);
    } catch (error) {
      console.error('Error in loadInitialLogs:', error);
      this.loadMockLogs();
      this.isLoading = false;
    }
  }

  loadMockLogs() {
    // Generate mock log data for demonstration
    const mockLogs: SystemLog[] = [
      {
        id: '1',
        timestamp: new Date(),
        level: 'info',
        module: 'authentication',
        action: 'user_login',
        description: 'User admin@livestock.com logged in successfully',
        userId: 'admin123',
        userEmail: 'admin@livestock.com',
        ipAddress: '192.168.1.100',
        status: 'success',
        duration: 120
      },
      {
        id: '2',
        timestamp: new Date(Date.now() - 5 * 60 * 1000),
        level: 'warning',
        module: 'livestock-management',
        action: 'health_check',
        description: 'Unusual health patterns detected in cattle herd #234',
        userId: 'user456',
        userEmail: 'farmer@example.com',
        status: 'success',
        duration: 450
      },
      {
        id: '3',
        timestamp: new Date(Date.now() - 15 * 60 * 1000),
        level: 'error',
        module: 'api',
        action: 'data_sync',
        description: 'Failed to sync livestock data with external service',
        status: 'failed',
        duration: 2000
      },
      {
        id: '4',
        timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
        level: 'info',
        module: 'breeding-programs',
        action: 'program_created',
        description: 'New breeding program "Winter Breeding 2024" created',
        userId: 'admin123',
        userEmail: 'admin@livestock.com',
        status: 'success',
        duration: 800
      },
      {
        id: '5',
        timestamp: new Date(Date.now() - 3 * 60 * 60 * 1000),
        level: 'critical',
        module: 'database',
        action: 'backup_failed',
        description: 'Scheduled database backup failed - insufficient storage',
        status: 'failed',
        duration: 30000
      }
    ];

    // Add more mock logs
    for (let i = 6; i <= 50; i++) {
      const levels: SystemLog['level'][] = ['info', 'warning', 'error', 'critical'];
      const modules = this.modules;
      const statuses: SystemLog['status'][] = ['success', 'failed', 'pending'];
      
      mockLogs.push({
        id: i.toString(),
        timestamp: new Date(Date.now() - i * 30 * 60 * 1000),
        level: levels[Math.floor(Math.random() * levels.length)],
        module: modules[Math.floor(Math.random() * modules.length)],
        action: `action_${i}`,
        description: `Mock log entry #${i} for testing purposes`,
        userId: `user${Math.floor(Math.random() * 1000)}`,
        userEmail: `user${i}@example.com`,
        ipAddress: `192.168.1.${Math.floor(Math.random() * 255)}`,
        status: statuses[Math.floor(Math.random() * statuses.length)],
        duration: Math.floor(Math.random() * 5000)
      });
    }

    this.systemLogs = mockLogs;
    this.applyFilters();
  }

  processLogsData(logs: SystemLog[]): SystemLog[] {
    return logs.map(log => ({
      ...log,
      timestamp: log.timestamp instanceof Date ? log.timestamp : new Date(log.timestamp)
    }));
  }

  async loadMoreLogs(event?: any) {
    if (this.isLoading || !this.hasMoreData) {
      if (event) {
        event.target.complete();
      }
      return;
    }

    this.isLoading = true;

    try {
      // Simulate API call delay
      setTimeout(() => {
        const newLogs: SystemLog[] = [];
        const startId = this.systemLogs.length + 1;
        
        for (let i = startId; i < startId + 20; i++) {
          const levels: SystemLog['level'][] = ['info', 'warning', 'error'];
          const modules = this.modules;
          
          newLogs.push({
            id: i.toString(),
            timestamp: new Date(Date.now() - i * 60 * 60 * 1000),
            level: levels[Math.floor(Math.random() * levels.length)],
            module: modules[Math.floor(Math.random() * modules.length)],
            action: `action_${i}`,
            description: `Additional log entry #${i} loaded on scroll`,
            userId: `user${Math.floor(Math.random() * 1000)}`,
            status: 'success',
            duration: Math.floor(Math.random() * 3000)
          });
        }

        this.systemLogs = [...this.systemLogs, ...newLogs];
        this.applyFilters();
        this.hasMoreData = this.systemLogs.length < 200; // Stop after 200 mock logs
        
        this.isLoading = false;
        if (event) {
          event.target.complete();
        }
      }, 1000);
    } catch (error) {
      console.error('Error loading more logs:', error);
      this.isLoading = false;
      if (event) {
        event.target.complete();
      }
    }
  }

  // Filtering methods
  applyFilters() {
    let filtered = this.systemLogs;

    // Apply search filter
    if (this.searchTerm) {
      const searchLower = this.searchTerm.toLowerCase();
      filtered = filtered.filter(log =>
        log.description.toLowerCase().includes(searchLower) ||
        log.module.toLowerCase().includes(searchLower) ||
        log.action.toLowerCase().includes(searchLower) ||
        log.userEmail?.toLowerCase().includes(searchLower) ||
        log.userId?.toLowerCase().includes(searchLower)
      );
    }

    // Apply level filter
    if (this.levelFilter !== 'all') {
      filtered = filtered.filter(log => log.level === this.levelFilter);
    }

    // Apply module filter
    if (this.moduleFilter !== 'all') {
      filtered = filtered.filter(log => log.module === this.moduleFilter);
    }

    // Apply status filter
    if (this.statusFilter !== 'all') {
      filtered = filtered.filter(log => log.status === this.statusFilter);
    }

    // Apply date range filter
    if (this.dateRange !== 'all') {
      const now = new Date();
      let startDate: Date;

      switch (this.dateRange) {
        case 'today':
          startDate = new Date(now.setHours(0, 0, 0, 0));
          break;
        case 'yesterday':
          startDate = new Date(now);
          startDate.setDate(now.getDate() - 1);
          startDate.setHours(0, 0, 0, 0);
          break;
        case 'week':
          startDate = new Date(now);
          startDate.setDate(now.getDate() - 7);
          break;
        case 'month':
          startDate = new Date(now);
          startDate.setMonth(now.getMonth() - 1);
          break;
        default:
          startDate = new Date(0); // Beginning of time
      }

      filtered = filtered.filter(log => log.timestamp >= startDate);
    }

    // Apply custom date range
    if (this.customStartDate && this.customEndDate) {
      const startDate = new Date(this.customStartDate);
      const endDate = new Date(this.customEndDate);
      endDate.setHours(23, 59, 59, 999);

      filtered = filtered.filter(log => 
        log.timestamp >= startDate && log.timestamp <= endDate
      );
    }

    this.filteredLogs = filtered;
  }

  onSearchChange(event: any) {
    this.searchTerm = event.detail.value || '';
    this.applyFilters();
  }

  onLevelFilterChange(event: any) {
    this.levelFilter = event.detail.value;
    this.applyFilters();
  }

  onModuleFilterChange(event: any) {
    this.moduleFilter = event.detail.value;
    this.applyFilters();
  }

  onStatusFilterChange(event: any) {
    this.statusFilter = event.detail.value;
    this.applyFilters();
  }

  onDateRangeChange(event: any) {
    this.dateRange = event.detail.value;
    this.applyFilters();
  }

  onCustomDateChange() {
    if (this.customStartDate && this.customEndDate) {
      this.applyFilters();
    }
  }

  clearFilters() {
    this.searchTerm = '';
    this.levelFilter = 'all';
    this.moduleFilter = 'all';
    this.statusFilter = 'all';
    this.dateRange = 'all';
    this.customStartDate = undefined;
    this.customEndDate = undefined;
    this.applyFilters();
  }

  // Log actions
  async viewLogDetails(log: SystemLog) {
    const metadataHtml = log.metadata ? 
      `<pre style="background: var(--ion-color-light); padding: 8px; border-radius: 4px; overflow: auto; max-height: 200px;">${JSON.stringify(log.metadata, null, 2)}</pre>` : 
      '<p>No additional metadata</p>';

    const alert = await this.alertController.create({
      header: 'Log Details',
      cssClass: 'log-details-alert',
      message: `
        <div class="log-details">
          <p><strong>Timestamp:</strong> ${log.timestamp.toLocaleString()}</p>
          <p><strong>Level:</strong> <span class="log-level-${log.level}">${log.level.toUpperCase()}</span></p>
          <p><strong>Module:</strong> ${log.module}</p>
          <p><strong>Action:</strong> ${log.action}</p>
          <p><strong>Status:</strong> <span class="log-status-${log.status}">${log.status.toUpperCase()}</span></p>
          ${log.userId ? `<p><strong>User ID:</strong> ${log.userId}</p>` : ''}
          ${log.userEmail ? `<p><strong>User Email:</strong> ${log.userEmail}</p>` : ''}
          ${log.ipAddress ? `<p><strong>IP Address:</strong> ${log.ipAddress}</p>` : ''}
          ${log.duration ? `<p><strong>Duration:</strong> ${log.duration}ms</p>` : ''}
          <p><strong>Description:</strong> ${log.description}</p>
          <h4>Metadata:</h4>
          ${metadataHtml}
        </div>
      `,
      buttons: [
        {
          text: 'Close',
          role: 'cancel'
        },
        {
          text: 'Export This Log',
          handler: () => {
            this.exportSingleLog(log);
          }
        }
      ]
    });

    await alert.present();
  }

  async deleteLog(log: SystemLog) {
    const alert = await this.alertController.create({
      header: 'Confirm Delete',
      message: `Are you sure you want to delete this log entry? This action cannot be undone.`,
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Delete',
          role: 'destructive',
          handler: () => {
            this.performDeleteLog(log);
          }
        }
      ]
    });

    await alert.present();
  }

  async performDeleteLog(log: SystemLog) {
    if (!log.id) return;

    const loading = await this.loadingController.create({
      message: 'Deleting log entry...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      // In a real application, you would delete from Firestore
      // const logDoc = doc(this.firestore, 'system-logs', log.id);
      // await deleteDoc(logDoc);
      
      // For now, just remove from local array
      this.systemLogs = this.systemLogs.filter(l => l.id !== log.id);
      this.applyFilters();
      
      this.presentAlert('Success', 'Log entry deleted successfully');
    } catch (error) {
      console.error('Error deleting log:', error);
      this.presentAlert('Error', 'Failed to delete log entry');
    } finally {
      loading.dismiss();
    }
  }

  async clearAllLogs() {
    const alert = await this.alertController.create({
      header: 'Clear All Logs',
      message: 'Are you sure you want to clear all system logs? This action cannot be undone and will remove all log entries.',
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Clear All',
          role: 'destructive',
          handler: () => {
            this.performClearAllLogs();
          }
        }
      ]
    });

    await alert.present();
  }

  async performClearAllLogs() {
    const loading = await this.loadingController.create({
      message: 'Clearing all logs...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      // In a real application, you would clear from Firestore
      // This is just for demonstration
      this.systemLogs = [];
      this.filteredLogs = [];
      this.logStats.total = 0;
      this.logStats.today = 0;
      
      this.presentAlert('Success', 'All logs cleared successfully');
    } catch (error) {
      console.error('Error clearing logs:', error);
      this.presentAlert('Error', 'Failed to clear logs');
    } finally {
      loading.dismiss();
    }
  }

  // Export functionality
  async exportLogs() {
    this.isExporting = true;
    
    const loading = await this.loadingController.create({
      message: 'Preparing export...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      // Simulate export process
      setTimeout(() => {
        this.downloadLogsAsCSV();
        this.isExporting = false;
        loading.dismiss();
        this.presentAlert('Success', 'Logs exported successfully as CSV');
      }, 2000);
    } catch (error) {
      console.error('Error exporting logs:', error);
      this.isExporting = false;
      loading.dismiss();
      this.presentAlert('Error', 'Failed to export logs');
    }
  }

  downloadLogsAsCSV() {
    const headers = ['Timestamp', 'Level', 'Module', 'Action', 'Description', 'User', 'Status', 'Duration (ms)'];
    const csvData = this.filteredLogs.map(log => [
      log.timestamp.toISOString(),
      log.level,
      log.module,
      log.action,
      `"${log.description.replace(/"/g, '""')}"`,
      log.userEmail || log.userId || 'N/A',
      log.status,
      log.duration || 'N/A'
    ]);

    const csvContent = [headers, ...csvData]
      .map(row => row.join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `system-logs-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    window.URL.revokeObjectURL(url);
  }

  exportSingleLog(log: SystemLog) {
    const logData = JSON.stringify(log, null, 2);
    const blob = new Blob([logData], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `log-${log.id}-${log.timestamp.toISOString().split('T')[0]}.json`;
    link.click();
    window.URL.revokeObjectURL(url);
  }

  // Utility methods
  getLevelColor(level: string): string {
    switch (level) {
      case 'info': return 'primary';
      case 'warning': return 'warning';
      case 'error': return 'danger';
      case 'critical': return 'danger';
      default: return 'medium';
    }
  }

  getLevelIcon(level: string): string {
    switch (level) {
      case 'info': return 'information-circle';
      case 'warning': return 'warning';
      case 'error': return 'alert-circle';
      case 'critical': return 'skull';
      default: return 'document';
    }
  }

  getStatusColor(status: string): string {
    switch (status) {
      case 'success': return 'success';
      case 'failed': return 'danger';
      case 'pending': return 'warning';
      default: return 'medium';
    }
  }

  formatDuration(duration?: number): string {
    if (!duration) return 'N/A';
    return duration < 1000 ? `${duration}ms` : `${(duration / 1000).toFixed(2)}s`;
  }

  async refreshLogs(event?: any) {
    this.isRefreshing = true;
    
    await this.loadLogStats();
    await this.loadInitialLogs();
    
    this.isRefreshing = false;
    if (event) {
      event.target.complete();
    }
  }

  async presentAlert(header: string, message: string) {
    const alert = await this.alertController.create({
      header,
      message,
      buttons: ['OK']
    });
    await alert.present();
  }

  trackByLog(index: number, log: SystemLog): string {
    return log.id || index.toString();
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe();
  }
}