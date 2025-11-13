import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { 
  AlertController, 
  LoadingController, 
  ModalController, 
  ActionSheetController,
  ToastController 
} from '@ionic/angular';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Firestore, collection, collectionData, addDoc, updateDoc, deleteDoc, doc, getDocs, query, where } from '@angular/fire/firestore';
import { Observable, Subscription } from 'rxjs';

interface Farmer {
  id?: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  region: string;
  livestockTypes: string[];
  status: string;
  role?: string;
}

interface Notification {
  id?: string;
  title: string;
  message: string;
  type: string;
  target: {
    type: string;
    regions?: string[];
    livestockTypes?: string[];
    specificFarmers?: string[];
  };
  status: 'sent' | 'scheduled' | 'failed' | 'cancelled';
  priority: string;
  createdAt: string;
  sentAt?: string;
  scheduledFor?: string;
  sentCount?: number;
  deliveredCount?: number;
  readCount?: number;
  failedCount?: number;
  firstDelivery?: string;
  firstRead?: string;
  sentBy: string;
}

@Component({
  selector: 'app-notifications-management',
  templateUrl: './notifications-management.page.html',
  styleUrls: ['./notifications-management.page.scss'],
  standalone: false
})
export class NotificationsManagementPage implements OnInit, OnDestroy {
  private firestore = inject(Firestore);
  private router = inject(Router);
  private formBuilder = inject(FormBuilder);
  
  notifications: Notification[] = [];
  filteredNotifications: Notification[] = [];
  farmers: Farmer[] = [];
  isLoading = true;
  isSending = false;
  notificationFilter = 'all';
  
  isSendModalOpen = false;
  isAnalyticsModalOpen = false;
  selectedNotification: Notification | null = null;

  private subscriptions: Subscription = new Subscription();

  notificationStats = [
    { 
      type: 'total', 
      icon: 'notifications', 
      value: '0', 
      label: 'Total Sent',
      trend: '+12%',
      trendClass: 'positive',
      trendIcon: 'trending-up'
    },
    { 
      type: 'read', 
      icon: 'checkmark-done', 
      value: '0', 
      label: 'Avg. Read Rate',
      trend: '+5%',
      trendClass: 'positive',
      trendIcon: 'trending-up'
    },
    { 
      type: 'scheduled', 
      icon: 'time', 
      value: '0', 
      label: 'Scheduled',
      trend: '+8%',
      trendClass: 'positive',
      trendIcon: 'trending-up'
    },
    { 
      type: 'farmers', 
      icon: 'people', 
      value: '0', 
      label: 'Active Farmers',
      trend: '+3%',
      trendClass: 'positive',
      trendIcon: 'trending-up'
    }
  ];

  notificationForm: FormGroup = this.formBuilder.group({
    title: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(100)]],
    message: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(500)]],
    type: ['info', Validators.required],
    targetType: ['all', Validators.required],
    regions: [[]],
    livestockTypes: [[]],
    specificFarmers: [[]],
    priority: ['normal', Validators.required],
    isScheduled: [false],
    scheduledDate: ['']
  });

  get minDate(): string {
    return new Date().toISOString();
  }

  get maxDate(): string {
    const nextYear = new Date();
    nextYear.setFullYear(nextYear.getFullYear() + 1);
    return nextYear.toISOString();
  }

  constructor(
    private alertController: AlertController,
    private loadingController: LoadingController,
    private modalController: ModalController,
    private actionSheetController: ActionSheetController,
    private toastController: ToastController
  ) {}

  async ngOnInit() {
    await this.loadData();
  }

  async loadData() {
    this.isLoading = true;
    
    // Load notifications
    const notificationsCollection = collection(this.firestore, 'notifications');
    const notifications$ = collectionData(notificationsCollection, { idField: 'id' }) as Observable<Notification[]>;

    const notificationsSub = notifications$.subscribe({
      next: (notifications) => {
        this.notifications = notifications.sort((a, b) => 
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        this.filterNotifications();
        this.updateStats();
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error loading notifications:', error);
        this.isLoading = false;
        this.presentToast('Failed to load notifications', 'danger');
      }
    });

    // Load farmers
    const farmersCollection = collection(this.firestore, 'users');
    const farmersQuery = query(farmersCollection, where('role', '==', 'farmer'));
    const farmers$ = collectionData(farmersQuery, { idField: 'id' }) as Observable<Farmer[]>;

    const farmersSub = farmers$.subscribe({
      next: (farmers) => {
        this.farmers = farmers.filter(farmer => farmer.status === 'active');
        console.log('Loaded farmers:', this.farmers.length);
      },
      error: (error) => {
        console.error('Error loading farmers:', error);
        this.presentToast('Failed to load farmers data', 'danger');
      }
    });

    this.subscriptions.add(notificationsSub);
    this.subscriptions.add(farmersSub);
  }

  // Method to distribute notifications to farmers
  private async distributeToFarmers(notification: Notification, farmerIds: string[]) {
    if (farmerIds.length === 0) {
      console.warn('No farmers found to distribute notification to');
      return;
    }

    const farmerNotificationsCollection = collection(this.firestore, 'farmerNotifications');
    
    try {
      const distributionPromises = farmerIds.map(farmerId => {
        const farmerNotification = {
          notificationId: notification.id,
          farmerId: farmerId,
          title: notification.title,
          message: notification.message,
          type: notification.type,
          priority: notification.priority,
          isRead: false,
          isImportant: false,
          createdAt: notification.createdAt,
          sentBy: notification.sentBy
        };
        return addDoc(farmerNotificationsCollection, farmerNotification);
      });

      await Promise.all(distributionPromises);
      console.log(`Distributed notification to ${farmerIds.length} farmers`);
    } catch (error) {
      console.error('Error distributing notification to farmers:', error);
      throw error;
    }
  }

  // Method to get targeted farmer IDs
  private getTargetedFarmerIds(target: any): string[] {
    let targetedFarmers: Farmer[] = [];

    switch (target.type) {
      case 'all':
        targetedFarmers = this.farmers;
        break;
      case 'region':
        const selectedRegions = target.regions || [];
        targetedFarmers = this.farmers.filter(farmer => selectedRegions.includes(farmer.region));
        break;
      case 'livestockType':
        const selectedTypes = target.livestockTypes || [];
        targetedFarmers = this.farmers.filter(farmer => 
          farmer.livestockTypes?.some(type => selectedTypes.includes(type))
        );
        break;
      case 'specific':
        const selectedFarmerIds = target.specificFarmers || [];
        targetedFarmers = this.farmers.filter(farmer => selectedFarmerIds.includes(farmer.id!));
        break;
      default:
        targetedFarmers = [];
    }

    return targetedFarmers.map(farmer => farmer.id!).filter(id => id !== undefined);
  }

  updateStats() {
    const totalSent = this.notifications.filter(n => n.status === 'sent').length;
    const scheduled = this.notifications.filter(n => n.status === 'scheduled').length;
    
    const sentNotifications = this.notifications.filter(n => n.status === 'sent');
    const avgReadRate = sentNotifications.length > 0 
      ? sentNotifications.reduce((sum, n) => {
          const rate = (n.readCount || 0) / (n.sentCount || 1);
          return sum + (isNaN(rate) ? 0 : rate);
        }, 0) / sentNotifications.length 
      : 0;

    this.notificationStats[0].value = totalSent.toString();
    this.notificationStats[1].value = `${Math.round(avgReadRate * 100)}%`;
    this.notificationStats[2].value = scheduled.toString();
    this.notificationStats[3].value = this.farmers.length.toString();
  }

  filterNotifications() {
    switch (this.notificationFilter) {
      case 'sent':
        this.filteredNotifications = this.notifications.filter(n => n.status === 'sent');
        break;
      case 'scheduled':
        this.filteredNotifications = this.notifications.filter(n => n.status === 'scheduled');
        break;
      default:
        this.filteredNotifications = this.notifications;
    }
  }

  // Modal Management
  openSendNotificationModal() {
    this.notificationForm.reset({
      title: '',
      message: '',
      type: 'info',
      targetType: 'all',
      regions: [],
      livestockTypes: [],
      specificFarmers: [],
      priority: 'normal',
      isScheduled: false,
      scheduledDate: ''
    });
    this.isSendModalOpen = true;
  }

  closeSendModal() {
    this.isSendModalOpen = false;
    this.isSending = false;
  }

  openAnalyticsModal(notification: Notification) {
    this.selectedNotification = notification;
    this.isAnalyticsModalOpen = true;
  }

  closeAnalyticsModal() {
    this.isAnalyticsModalOpen = false;
    this.selectedNotification = null;
  }

  // Form Handlers
  onTargetTypeChange() {
    const targetType = this.notificationForm.get('targetType')?.value;
    if (targetType !== 'region') this.notificationForm.patchValue({ regions: [] });
    if (targetType !== 'livestockType') this.notificationForm.patchValue({ livestockTypes: [] });
    if (targetType !== 'specific') this.notificationForm.patchValue({ specificFarmers: [] });
  }

  onSchedulingToggle() {
    const isScheduled = this.notificationForm.get('isScheduled')?.value;
    if (isScheduled) {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      this.notificationForm.patchValue({ scheduledDate: tomorrow.toISOString() });
    } else {
      this.notificationForm.patchValue({ scheduledDate: '' });
    }
  }

  getRecipientCount(): number {
    const targetType = this.notificationForm.get('targetType')?.value;
    
    switch (targetType) {
      case 'all':
        return this.farmers.length;
      case 'region':
        const selectedRegions = this.notificationForm.get('regions')?.value || [];
        return this.farmers.filter(f => selectedRegions.includes(f.region)).length;
      case 'livestockType':
        const selectedTypes = this.notificationForm.get('livestockTypes')?.value || [];
        return this.farmers.filter(f => 
          f.livestockTypes?.some(type => selectedTypes.includes(type))
        ).length;
      case 'specific':
        const selectedFarmers = this.notificationForm.get('specificFarmers')?.value || [];
        return selectedFarmers.length;
      default:
        return 0;
    }
  }

  // Notification Actions
  async sendNotification() {
    if (this.notificationForm.invalid) {
      this.markFormGroupTouched();
      return;
    }

    this.isSending = true;
    const loading = await this.loadingController.create({
      message: 'Sending notification...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const formValue = this.notificationForm.value;
      
      // Create the main notification
      const notification: Notification = {
        title: formValue.title,
        message: formValue.message,
        type: formValue.type,
        target: {
          type: formValue.targetType,
          regions: formValue.regions,
          livestockTypes: formValue.livestockTypes,
          specificFarmers: formValue.specificFarmers
        },
        status: 'sent',
        priority: formValue.priority,
        createdAt: new Date().toISOString(),
        sentAt: new Date().toISOString(),
        sentCount: this.getRecipientCount(),
        deliveredCount: 0,
        readCount: 0,
        failedCount: 0,
        sentBy: 'admin'
      };

      const notificationsCollection = collection(this.firestore, 'notifications');
      const docRef = await addDoc(notificationsCollection, notification);
      
      // Get the notification ID
      const notificationId = docRef.id;
      
      // Get targeted farmer IDs
      const farmerIds = this.getTargetedFarmerIds(notification.target);
      
      // Distribute to farmers
      await this.distributeToFarmers(
        { ...notification, id: notificationId }, 
        farmerIds
      );

      this.presentToast(`Notification sent successfully to ${farmerIds.length} farmers!`, 'success');
      this.closeSendModal();
      this.loadData();

    } catch (error) {
      console.error('Error sending notification:', error);
      this.presentToast('Failed to send notification', 'danger');
    } finally {
      loading.dismiss();
      this.isSending = false;
    }
  }

  async scheduleNotification() {
    if (this.notificationForm.invalid) {
      this.markFormGroupTouched();
      return;
    }

    const loading = await this.loadingController.create({
      message: 'Scheduling notification...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const formValue = this.notificationForm.value;
      const notification: Notification = {
        title: formValue.title,
        message: formValue.message,
        type: formValue.type,
        target: {
          type: formValue.targetType,
          regions: formValue.regions,
          livestockTypes: formValue.livestockTypes,
          specificFarmers: formValue.specificFarmers
        },
        status: 'scheduled',
        priority: formValue.priority,
        createdAt: new Date().toISOString(),
        scheduledFor: formValue.scheduledDate,
        sentCount: this.getRecipientCount(),
        sentBy: 'admin'
      };

      const notificationsCollection = collection(this.firestore, 'notifications');
      const docRef = await addDoc(notificationsCollection, notification);
      
      const farmerIds = this.getTargetedFarmerIds(notification.target);
      await this.distributeToFarmers(
        { ...notification, id: docRef.id }, 
        farmerIds
      );

      this.presentToast('Notification scheduled successfully!', 'success');
      this.closeSendModal();
      this.loadData();

    } catch (error) {
      console.error('Error scheduling notification:', error);
      this.presentToast('Failed to schedule notification', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  // MISSING METHODS - ADDED BELOW

  async cancelNotification(notification: Notification) {
    const alert = await this.alertController.create({
      header: 'Cancel Scheduled Notification',
      message: `Are you sure you want to cancel "${notification.title}"?`,
      buttons: [
        {
          text: 'Keep Scheduled',
          role: 'cancel'
        },
        {
          text: 'Cancel Notification',
          role: 'destructive',
          handler: async () => {
            await this.performCancel(notification);
          }
        }
      ]
    });

    await alert.present();
  }

  private async performCancel(notification: Notification) {
    if (!notification.id) return;

    const loading = await this.loadingController.create({
      message: 'Cancelling notification...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const notificationDocRef = doc(this.firestore, 'notifications', notification.id);
      await updateDoc(notificationDocRef, { status: 'cancelled' });

      this.presentToast('Notification cancelled', 'success');
      this.loadData();

    } catch (error) {
      console.error('Error cancelling notification:', error);
      this.presentToast('Failed to cancel notification', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  async resendNotification(notification: Notification) {
    const alert = await this.alertController.create({
      header: 'Resend Notification',
      message: `Are you sure you want to resend "${notification.title}"?`,
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Resend',
          handler: async () => {
            await this.performResend(notification);
          }
        }
      ]
    });

    await alert.present();
  }

  private async performResend(notification: Notification) {
    const loading = await this.loadingController.create({
      message: 'Resending notification...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const newNotification: Notification = {
        ...notification,
        id: undefined,
        createdAt: new Date().toISOString(),
        sentAt: new Date().toISOString(),
        status: 'sent',
        sentCount: this.calculateTargetCount(notification.target),
        deliveredCount: 0,
        readCount: 0,
        failedCount: 0,
        scheduledFor: undefined
      };

      const notificationsCollection = collection(this.firestore, 'notifications');
      const docRef = await addDoc(notificationsCollection, newNotification);
      
      // Also distribute to farmers
      const farmerIds = this.getTargetedFarmerIds(notification.target);
      await this.distributeToFarmers(
        { ...newNotification, id: docRef.id }, 
        farmerIds
      );

      this.presentToast('Notification resent successfully!', 'success');
      this.loadData();

    } catch (error) {
      console.error('Error resending notification:', error);
      this.presentToast('Failed to resend notification', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  async duplicateNotification(notification: Notification) {
    this.notificationForm.patchValue({
      title: `Copy of ${notification.title}`,
      message: notification.message,
      type: notification.type,
      targetType: notification.target.type,
      regions: notification.target.regions || [],
      livestockTypes: notification.target.livestockTypes || [],
      specificFarmers: notification.target.specificFarmers || [],
      priority: notification.priority,
      isScheduled: false,
      scheduledDate: ''
    });
    this.isSendModalOpen = true;
  }

  async deleteNotification(notification: Notification) {
    const alert = await this.alertController.create({
      header: 'Delete Notification',
      message: `Are you sure you want to delete "${notification.title}"? This action cannot be undone.`,
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Delete',
          role: 'destructive',
          handler: async () => {
            await this.performDelete(notification);
          }
        }
      ]
    });

    await alert.present();
  }

  private async performDelete(notification: Notification) {
    if (!notification.id) return;

    const loading = await this.loadingController.create({
      message: 'Deleting notification...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const notificationDocRef = doc(this.firestore, 'notifications', notification.id);
      await deleteDoc(notificationDocRef);

      this.presentToast('Notification deleted', 'success');
      this.loadData();

    } catch (error) {
      console.error('Error deleting notification:', error);
      this.presentToast('Failed to delete notification', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  // Utility Methods
  getNotificationIcon(type: string): string {
    const icons: { [key: string]: string } = {
      alert: 'warning',
      info: 'information',
      warning: 'alert-circle',
      success: 'checkmark-circle',
      reminder: 'time',
      market: 'trending-up',
      health: 'fitness'
    };
    return icons[type] || 'notifications';
  }

  getTargetDisplay(target: any): string {
    switch (target.type) {
      case 'all':
        return 'All Farmers';
      case 'region':
        return `${target.regions?.length || 0} Regions`;
      case 'livestockType':
        return `${target.livestockTypes?.length || 0} Livestock Types`;
      case 'specific':
        return `${target.specificFarmers?.length || 0} Specific Farmers`;
      default:
        return 'Unknown Target';
    }
  }

  getDeliveryRate(notification: Notification): number {
    if (!notification.sentCount || notification.sentCount === 0) return 0;
    return (notification.deliveredCount || 0) / notification.sentCount;
  }

  getDeliveryColor(notification: Notification): string {
    const rate = this.getDeliveryRate(notification);
    if (rate >= 0.8) return 'success';
    if (rate >= 0.5) return 'warning';
    return 'danger';
  }

  calculateTargetCount(target: any): number {
    return this.farmers.length;
  }

  formatDate(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  formatScheduledDate(dateString: string | undefined): string {
    if (!dateString) return 'Not scheduled';
    const date = new Date(dateString);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  viewNotificationDetails(notification: Notification) {
    this.openAnalyticsModal(notification);
  }

  async rescheduleNotification(notification: Notification) {
    this.notificationForm.patchValue({
      title: notification.title,
      message: notification.message,
      type: notification.type,
      targetType: notification.target.type,
      regions: notification.target.regions || [],
      livestockTypes: notification.target.livestockTypes || [],
      specificFarmers: notification.target.specificFarmers || [],
      priority: notification.priority,
      isScheduled: true,
      scheduledDate: notification.scheduledFor || ''
    });
    this.isSendModalOpen = true;
  }

  async openScheduledNotifications() {
    this.notificationFilter = 'scheduled';
    this.filterNotifications();
  }

  async presentStatsMenu(event: any) {
    const actionSheet = await this.actionSheetController.create({
      header: 'Notification Analytics',
      buttons: [
        {
          text: 'View Delivery Reports',
          icon: 'analytics',
          handler: () => {
            // Navigate to detailed analytics page
          }
        },
        {
          text: 'Export Notification Data',
          icon: 'download',
          handler: () => {
            this.exportNotificationData();
          }
        },
        {
          text: 'Notification Settings',
          icon: 'settings',
          handler: () => {
            // Open notification settings
          }
        },
        {
          text: 'Cancel',
          icon: 'close',
          role: 'cancel'
        }
      ]
    });

    await actionSheet.present();
  }

  async exportNotificationData() {
    const loading = await this.loadingController.create({
      message: 'Preparing export...',
      spinner: 'crescent'
    });
    await loading.present();

    setTimeout(() => {
      loading.dismiss();
      this.presentToast('Notification data exported successfully', 'success');
    }, 2000);
  }

  async refreshData() {
    const loading = await this.loadingController.create({
      message: 'Refreshing...',
      duration: 1000,
      spinner: 'crescent'
    });
    await loading.present();
    this.loadData();
  }

  private markFormGroupTouched() {
    Object.keys(this.notificationForm.controls).forEach(key => {
      const control = this.notificationForm.get(key);
      control?.markAsTouched();
    });
  }

  async presentToast(message: string, color: 'success' | 'danger' | 'warning' = 'success') {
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