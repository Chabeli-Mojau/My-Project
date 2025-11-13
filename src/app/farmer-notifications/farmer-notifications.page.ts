import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { 
  AlertController, 
  LoadingController, 
  ModalController, 
  ActionSheetController,
  ToastController 
} from '@ionic/angular';
import { Router } from '@angular/router';
import { Firestore, collection, collectionData, query, where, updateDoc, doc } from '@angular/fire/firestore';
import { Auth, onAuthStateChanged } from '@angular/fire/auth';
import { Observable, Subscription } from 'rxjs';

interface FarmerNotification {
  id?: string;
  notificationId: string;
  farmerId: string;
  title: string;
  message: string;
  type: string;
  priority: string;
  isRead: boolean;
  isImportant: boolean;
  createdAt: string;
  readAt?: string;
  sentBy: string;
}

interface NotificationGroup {
  date: string;
  notifications: FarmerNotification[];
}

@Component({
  selector: 'app-farmer-notifications',
  templateUrl: './farmer-notifications.page.html',
  styleUrls: ['./farmer-notifications.page.scss'],
  standalone: false
})
export class FarmerNotificationsPage implements OnInit, OnDestroy {
  private firestore = inject(Firestore);
  private auth = inject(Auth);
  private router = inject(Router);
  
  notifications: FarmerNotification[] = [];
  filteredNotifications: FarmerNotification[] = [];
  groupedNotifications: NotificationGroup[] = [];
  isLoading = true;
  currentFilter = 'all';
  currentFarmerId: string | null = null;

  isDetailModalOpen = false;
  selectedNotification: FarmerNotification | null = null;

  private subscriptions: Subscription = new Subscription();

  notificationSummary = [
    { 
      type: 'total', 
      icon: 'notifications', 
      count: 0, 
      label: 'Total'
    },
    { 
      type: 'unread', 
      icon: 'mail-unread', 
      count: 0, 
      label: 'Unread'
    },
    { 
      type: 'important', 
      icon: 'star', 
      count: 0, 
      label: 'Important'
    },
    { 
      type: 'urgent', 
      icon: 'warning', 
      count: 0, 
      label: 'Urgent'
    }
  ];

  constructor(
    private alertController: AlertController,
    private loadingController: LoadingController,
    private modalController: ModalController,
    private actionSheetController: ActionSheetController,
    private toastController: ToastController
  ) {}

  async ngOnInit() {
    await this.initializeFarmer();
    this.loadNotifications();
  }

  async initializeFarmer() {
    return new Promise((resolve) => {
      const unsubscribe = onAuthStateChanged(this.auth, (user) => {
        if (user) {
          this.currentFarmerId = user.uid;
          console.log('Farmer user:', user.uid);
          resolve(true);
        } else {
          console.log('No farmer user logged in');
          this.router.navigate(['/login']);
          resolve(false);
        }
        unsubscribe();
      });
    });
  }

  async loadNotifications() {
    if (!this.currentFarmerId) return;

    this.isLoading = true;
    
    try {
      // Query notifications for this specific farmer
      const notificationsCollection = collection(this.firestore, 'farmerNotifications');
      const farmerNotificationsQuery = query(
        notificationsCollection, 
        where('farmerId', '==', this.currentFarmerId)
      );
      
      const notifications$ = collectionData(farmerNotificationsQuery, { idField: 'id' }) as Observable<FarmerNotification[]>;

      const notificationsSub = notifications$.subscribe({
        next: (notifications) => {
          this.notifications = notifications.sort((a, b) => 
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
          this.applyFilter();
          this.updateSummary();
          this.groupNotificationsByDate();
          this.isLoading = false;
        },
        error: (error) => {
          console.error('Error loading notifications:', error);
          this.isLoading = false;
          this.presentToast('Failed to load notifications', 'danger');
        }
      });

      this.subscriptions.add(notificationsSub);

    } catch (error) {
      console.error('Error in loadNotifications:', error);
      this.isLoading = false;
      this.presentToast('Error loading notifications', 'danger');
    }
  }

  applyFilter() {
    switch (this.currentFilter) {
      case 'unread':
        this.filteredNotifications = this.notifications.filter(n => !n.isRead);
        break;
      case 'important':
        this.filteredNotifications = this.notifications.filter(n => n.isImportant);
        break;
      case 'urgent':
        this.filteredNotifications = this.notifications.filter(n => n.priority === 'urgent');
        break;
      case 'market':
        this.filteredNotifications = this.notifications.filter(n => n.type === 'market');
        break;
      case 'health':
        this.filteredNotifications = this.notifications.filter(n => n.type === 'health');
        break;
      default:
        this.filteredNotifications = this.notifications;
    }
    this.groupNotificationsByDate();
  }

  groupNotificationsByDate() {
    const groups: { [key: string]: FarmerNotification[] } = {};
    
    this.filteredNotifications.forEach(notification => {
      const date = new Date(notification.createdAt).toDateString();
      if (!groups[date]) {
        groups[date] = [];
      }
      groups[date].push(notification);
    });

    this.groupedNotifications = Object.keys(groups).map(date => ({
      date: this.formatGroupDate(date),
      notifications: groups[date]
    }));
  }

  updateSummary() {
    const total = this.notifications.length;
    const unread = this.notifications.filter(n => !n.isRead).length;
    const important = this.notifications.filter(n => n.isImportant).length;
    const urgent = this.notifications.filter(n => n.priority === 'urgent').length;

    this.notificationSummary[0].count = total;
    this.notificationSummary[1].count = unread;
    this.notificationSummary[2].count = important;
    this.notificationSummary[3].count = urgent;
  }

  // Notification Actions
  async viewNotification(notification: FarmerNotification) {
    this.selectedNotification = notification;
    
    // Mark as read if not already read
    if (!notification.isRead) {
      await this.markAsRead(notification);
    }
    
    this.isDetailModalOpen = true;
  }

  async markAsRead(notification: FarmerNotification) {
    if (!notification.id) return;

    try {
      const notificationDocRef = doc(this.firestore, 'farmerNotifications', notification.id);
      await updateDoc(notificationDocRef, {
        isRead: true,
        readAt: new Date().toISOString()
      });

      // Update local state
      notification.isRead = true;
      notification.readAt = new Date().toISOString();
      this.updateSummary();

    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  }

  async markAllAsRead() {
    const unreadNotifications = this.notifications.filter(n => !n.isRead);
    
    if (unreadNotifications.length === 0) {
      this.presentToast('All notifications are already read', 'success');
      return;
    }

    const loading = await this.loadingController.create({
      message: 'Marking all as read...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const updatePromises = unreadNotifications.map(async (notification) => {
        if (notification.id) {
          const notificationDocRef = doc(this.firestore, 'farmerNotifications', notification.id);
          return updateDoc(notificationDocRef, {
            isRead: true,
            readAt: new Date().toISOString()
          });
        }
        return Promise.resolve();
      });

      await Promise.all(updatePromises);

      // Update local state
      this.notifications.forEach(n => {
        if (!n.isRead) {
          n.isRead = true;
          n.readAt = new Date().toISOString();
        }
      });
      
      this.updateSummary();
      this.applyFilter();
      this.presentToast('All notifications marked as read', 'success');

    } catch (error) {
      console.error('Error marking all as read:', error);
      this.presentToast('Failed to mark all as read', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  async toggleReadStatus(notification: FarmerNotification, event?: Event) {
    if (event) {
      event.stopPropagation();
    }

    try {
      if (!notification.id) return;

      const newReadStatus = !notification.isRead;
      const notificationDocRef = doc(this.firestore, 'farmerNotifications', notification.id);
      await updateDoc(notificationDocRef, {
        isRead: newReadStatus,
        readAt: newReadStatus ? new Date().toISOString() : null
      });

      // Update local state
      notification.isRead = newReadStatus;
      notification.readAt = newReadStatus ? new Date().toISOString() : undefined;
      this.updateSummary();

      const message = newReadStatus ? 'Notification marked as read' : 'Notification marked as unread';
      this.presentToast(message, 'success');

    } catch (error) {
      console.error('Error toggling read status:', error);
      this.presentToast('Failed to update notification', 'danger');
    }
  }

  // Fixed: Handle null notification parameter
  async toggleImportant(notification: FarmerNotification | null, event?: Event) {
    if (event) {
      event.stopPropagation();
    }

    // Check if notification is null
    if (!notification) {
      console.warn('Cannot toggle important: notification is null');
      return;
    }

    try {
      if (!notification.id) return;

      const newImportantStatus = !notification.isImportant;
      const notificationDocRef = doc(this.firestore, 'farmerNotifications', notification.id);
      await updateDoc(notificationDocRef, {
        isImportant: newImportantStatus
      });

      // Update local state
      notification.isImportant = newImportantStatus;
      this.updateSummary();

      const message = newImportantStatus ? 'Notification marked as important' : 'Notification unmarked as important';
      this.presentToast(message, 'success');

    } catch (error) {
      console.error('Error toggling important status:', error);
      this.presentToast('Failed to update notification', 'danger');
    }
  }

  // Filtering
  async presentFilterMenu(event: any) {
    const actionSheet = await this.actionSheetController.create({
      header: 'Filter Notifications',
      buttons: [
        {
          text: 'All Notifications',
          icon: 'list',
          handler: () => {
            this.currentFilter = 'all';
            this.applyFilter();
          }
        },
        {
          text: 'Unread Only',
          icon: 'mail-unread',
          handler: () => {
            this.currentFilter = 'unread';
            this.applyFilter();
          }
        },
        {
          text: 'Important Only',
          icon: 'star',
          handler: () => {
            this.currentFilter = 'important';
            this.applyFilter();
          }
        },
        {
          text: 'Urgent Only',
          icon: 'warning',
          handler: () => {
            this.currentFilter = 'urgent';
            this.applyFilter();
          }
        },
        {
          text: 'Market Updates',
          icon: 'trending-up',
          handler: () => {
            this.currentFilter = 'market';
            this.applyFilter();
          }
        },
        {
          text: 'Health Advisories',
          icon: 'medical',
          handler: () => {
            this.currentFilter = 'health';
            this.applyFilter();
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

  // Notification Type Handling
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

  getTypeColor(type: string): string {
    const colors: { [key: string]: string } = {
      alert: 'danger',
      info: 'primary',
      warning: 'warning',
      success: 'success',
      reminder: 'secondary',
      market: 'tertiary',
      health: 'success'
    };
    return colors[type] || 'medium';
  }

  getTypeDisplay(type: string): string {
    const displays: { [key: string]: string } = {
      alert: 'Alert',
      info: 'Information',
      warning: 'Warning',
      success: 'Success',
      reminder: 'Reminder',
      market: 'Market Update',
      health: 'Health Advisory'
    };
    return displays[type] || 'Notification';
  }

  hasActions(notification: FarmerNotification): boolean {
    return ['market', 'health', 'info', 'reminder'].includes(notification.type);
  }

  async handleNotificationAction(notification: FarmerNotification, action: string) {
    switch (action) {
      case 'view':
        if (notification.type === 'market') {
          await this.viewMarketDetails();
        }
        break;
      case 'schedule':
        if (notification.type === 'health') {
          await this.scheduleVetAppointment();
        }
        break;
      case 'learn':
        await this.learnMore(notification);
        break;
    }
  }

  async viewMarketDetails() {
    this.presentToast('Opening market details...', 'success');
    // Navigate to market page or open market details
    this.router.navigate(['/market-prices']);
    this.closeDetailModal();
  }

  async scheduleVetAppointment() {
    this.presentToast('Opening veterinarian scheduling...', 'success');
    // Navigate to vet appointment page
    this.router.navigate(['/vet-appointments']);
    this.closeDetailModal();
  }

  async learnMore(notification: FarmerNotification) {
    const alert = await this.alertController.create({
      header: 'Learn More',
      message: `Additional information about: ${notification.title}`,
      buttons: ['OK']
    });
    await alert.present();
  }

  // Utility Methods
  formatTime(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  formatGroupDate(dateString: string): string {
    const date = new Date(dateString);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
      return 'Today';
    } else if (date.toDateString() === yesterday.toDateString()) {
      return 'Yesterday';
    } else {
      return date.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
    }
  }

  formatDetailedDate(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleDateString([], { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  // Modal Management
  closeDetailModal() {
    this.isDetailModalOpen = false;
    this.selectedNotification = null;
  }

  async refreshNotifications() {
    const loading = await this.loadingController.create({
      message: 'Refreshing...',
      duration: 1000,
      spinner: 'crescent'
    });
    await loading.present();
    this.loadNotifications();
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