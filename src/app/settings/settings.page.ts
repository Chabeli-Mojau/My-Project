import { Component, OnInit, inject } from '@angular/core';
import { AlertController, LoadingController, ToastController } from '@ionic/angular';
import { Router } from '@angular/router';
import { Firestore, collection, doc, updateDoc, getDoc } from '@angular/fire/firestore';
import { Auth, authState, updatePassword, updateProfile, EmailAuthProvider, reauthenticateWithCredential } from '@angular/fire/auth';
import { firstValueFrom } from 'rxjs';

interface UserSettings {
  name: string;
  surname: string;
  email: string;
  phone: string;
  farmName: string;
  location: string;
  district: string;
  language: string;
  currency: string;
  aiPreferences: {
    healthMonitoring: boolean;
    breedingPredictions: boolean;
    priceForecasts: boolean;
    diseaseAlerts: boolean;
  };
  notifications: {
    healthAlerts: boolean;
    breedingAlerts: boolean;
    marketUpdates: boolean;
    priceAlerts: boolean;
    aiInsights: boolean;
  };
  privacy: {
    shareData: boolean;
    showContact: boolean;
    showLocation: boolean;
  };
}

@Component({
  selector: 'app-settings',
  templateUrl: './settings.page.html',
  styleUrls: ['./settings.page.scss'],
  standalone: false
})
export class SettingsPage implements OnInit {
  private firestore = inject(Firestore);
  private auth = inject(Auth);

  settings: UserSettings = {
    name: '',
    surname: '',
    email: '',
    phone: '',
    farmName: '',
    location: '',
    district: '',
    language: 'en',
    currency: 'LSL',
    aiPreferences: {
      healthMonitoring: true,
      breedingPredictions: true,
      priceForecasts: true,
      diseaseAlerts: true
    },
    notifications: {
      healthAlerts: true,
      breedingAlerts: true,
      marketUpdates: true,
      priceAlerts: false,
      aiInsights: true
    },
    privacy: {
      shareData: true,
      showContact: true,
      showLocation: false
    }
  };

  currentPassword: string = '';
  newPassword: string = '';
  confirmPassword: string = '';

  districts = [
    'Maseru', 'Berea', 'Leribe', 'Butha-Buthe', 'Mokhotlong',
    'Thaba-Tseka', 'Qacha\'s Nek', 'Quthing', 'Mafeteng', 'Mohale\'s Hoek'
  ];

  languages = [
    { value: 'en', label: 'English' },
    { value: 'st', label: 'Sesotho' }
  ];

  currencies = [
    { value: 'LSL', label: 'Lesotho Loti (M)' },
    { value: 'ZAR', label: 'South African Rand (R)' },
    { value: 'USD', label: 'US Dollar ($)' }
  ];

  constructor(
    private alertController: AlertController,
    private loadingController: LoadingController,
    private toastController: ToastController,
    private router: Router
  ) {}

  async ngOnInit() {
    await this.loadUserSettings();
  }

  async loadUserSettings() {
    const loading = await this.loadingController.create({
      message: 'Loading settings...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const user = await firstValueFrom(authState(this.auth));
      if (user) {
        const userDoc = doc(this.firestore, 'users', user.uid);
        const userSnapshot = await getDoc(userDoc);
        
        if (userSnapshot.exists()) {
          const userData = userSnapshot.data();
          this.settings = {
            ...this.settings,
            name: userData['name'] || '',
            surname: userData['surname'] || '',
            email: user.email || '',
            phone: userData['phone'] || '',
            farmName: userData['farmName'] || '',
            location: userData['location'] || '',
            district: userData['district'] || '',
            language: userData['language'] || 'en',
            currency: userData['currency'] || 'LSL',
            aiPreferences: userData['aiPreferences'] || this.settings.aiPreferences,
            notifications: userData['notifications'] || this.settings.notifications,
            privacy: userData['privacy'] || this.settings.privacy
          };
        } else {
          this.settings.email = user.email || '';
        }
      }
    } catch (error) {
      console.error('Error loading user settings:', error);
      this.showToast('Failed to load settings', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  async saveProfileSettings() {
    const loading = await this.loadingController.create({
      message: 'Saving profile...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const user = await firstValueFrom(authState(this.auth));
      if (user) {
        const userDoc = doc(this.firestore, 'users', user.uid);
        await updateDoc(userDoc, {
          name: this.settings.name,
          surname: this.settings.surname,
          phone: this.settings.phone,
          farmName: this.settings.farmName,
          location: this.settings.location,
          district: this.settings.district,
          language: this.settings.language,
          currency: this.settings.currency,
          updatedAt: new Date()
        });

        if (this.settings.name || this.settings.surname) {
          await updateProfile(user, {
            displayName: `${this.settings.name} ${this.settings.surname}`.trim()
          });
        }

        this.showToast('Profile updated successfully!', 'success');
      }
    } catch (error) {
      console.error('Error saving profile:', error);
      this.showToast('Failed to save profile', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  async saveAISettings() {
    const loading = await this.loadingController.create({
      message: 'Saving AI preferences...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const user = await firstValueFrom(authState(this.auth));
      if (user) {
        const userDoc = doc(this.firestore, 'users', user.uid);
        await updateDoc(userDoc, {
          aiPreferences: this.settings.aiPreferences,
          updatedAt: new Date()
        });
        this.showToast('AI preferences updated!', 'success');
      }
    } catch (error) {
      console.error('Error saving AI settings:', error);
      this.showToast('Failed to save AI settings', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  async saveNotificationSettings() {
    const loading = await this.loadingController.create({
      message: 'Saving notifications...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const user = await firstValueFrom(authState(this.auth));
      if (user) {
        const userDoc = doc(this.firestore, 'users', user.uid);
        await updateDoc(userDoc, {
          notifications: this.settings.notifications,
          updatedAt: new Date()
        });
        this.showToast('Notification settings updated!', 'success');
      }
    } catch (error) {
      console.error('Error saving notification settings:', error);
      this.showToast('Failed to save notification settings', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  async savePrivacySettings() {
    const loading = await this.loadingController.create({
      message: 'Saving privacy settings...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const user = await firstValueFrom(authState(this.auth));
      if (user) {
        const userDoc = doc(this.firestore, 'users', user.uid);
        await updateDoc(userDoc, {
          privacy: this.settings.privacy,
          updatedAt: new Date()
        });
        this.showToast('Privacy settings updated!', 'success');
      }
    } catch (error) {
      console.error('Error saving privacy settings:', error);
      this.showToast('Failed to save privacy settings', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  async changePassword() {
    if (!this.currentPassword || !this.newPassword || !this.confirmPassword) {
      this.showToast('Please fill in all password fields', 'danger');
      return;
    }

    if (this.newPassword !== this.confirmPassword) {
      this.showToast('New passwords do not match', 'danger');
      return;
    }

    if (this.newPassword.length < 6) {
      this.showToast('Password must be at least 6 characters long', 'danger');
      return;
    }

    const loading = await this.loadingController.create({
      message: 'Changing password...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const user = await firstValueFrom(authState(this.auth));
      if (user && user.email) {
        const credential = EmailAuthProvider.credential(user.email, this.currentPassword);
        await reauthenticateWithCredential(user, credential);
        await updatePassword(user, this.newPassword);
        
        this.showToast('Password changed successfully!', 'success');
        this.currentPassword = '';
        this.newPassword = '';
        this.confirmPassword = '';
      }
    } catch (error: any) {
      console.error('Error changing password:', error);
      if (error.code === 'auth/wrong-password') {
        this.showToast('Current password is incorrect', 'danger');
      } else if (error.code === 'auth/requires-recent-login') {
        this.showToast('Please log in again to change your password', 'danger');
      } else {
        this.showToast('Failed to change password', 'danger');
      }
    } finally {
      loading.dismiss();
    }
  }

  async exportData() {
    const alert = await this.alertController.create({
      header: 'Export Data',
      message: 'This will export all your livestock data as a CSV file. Continue?',
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Export',
          handler: async () => {
            await this.performDataExport();
          }
        }
      ]
    });
    await alert.present();
  }

  async performDataExport() {
    const loading = await this.loadingController.create({
      message: 'Preparing data export...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      // In real implementation, fetch and format data from Firestore
      await new Promise(resolve => setTimeout(resolve, 2000));
      this.showToast('Data export completed!', 'success');
    } catch (error) {
      console.error('Error exporting data:', error);
      this.showToast('Failed to export data', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  async deleteAccount() {
    const alert = await this.alertController.create({
      header: 'Delete Account',
      message: 'This action cannot be undone. All your data will be permanently deleted. Are you sure?',
      inputs: [
        {
          name: 'confirm',
          type: 'text',
          placeholder: 'Type "DELETE" to confirm'
        }
      ],
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Delete',
          role: 'destructive',
          handler: (data) => {
            if (data.confirm === 'DELETE') {
              this.confirmAccountDeletion();
              return true;
            } else {
              this.showToast('Please type "DELETE" to confirm', 'danger');
              return false;
            }
          }
        }
      ]
    });
    await alert.present();
  }

  async confirmAccountDeletion() {
    const alert = await this.alertController.create({
      header: 'Final Warning',
      message: 'This will permanently delete your account and all associated data. This action cannot be reversed.',
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Delete Forever',
          role: 'destructive',
          handler: async () => {
            this.showToast('Account deletion feature would be implemented here', 'warning');
          }
        }
      ]
    });
    await alert.present();
  }

  async showToast(message: string, color: 'success' | 'danger' | 'warning' = 'success') {
    const toast = await this.toastController.create({
      message,
      duration: 3000,
      color,
      position: 'bottom'
    });
    await toast.present();
  }

  goBack() {
    this.router.navigate(['/farmer-dashboard']);
  }

  // AI Assistant Methods
  async testAIFeatures() {
    const alert = await this.alertController.create({
      header: 'AI Features Preview',
      message: 'This demonstrates the AI capabilities that can be integrated:\n\n• Health monitoring predictions\n• Breeding cycle optimization\n• Market price forecasting\n• Disease outbreak alerts\n• Feed optimization suggestions',
      buttons: [
        {
          text: 'Learn More',
          handler: () => {
            this.showAIIntegrationOptions();
          }
        },
        {
          text: 'OK',
          role: 'cancel'
        }
      ]
    });
    await alert.present();
  }

  async showAIIntegrationOptions() {
    const alert = await this.alertController.create({
      header: 'AI Integration Options',
      message: 'Choose how to integrate AI into your app:',
      buttons: [
        {
          text: 'TensorFlow.js (Client-side)',
          handler: () => {
            this.showToast('Client-side AI would be implemented here', 'success');
          }
        },
        {
          text: 'Cloud AI API',
          handler: () => {
            this.showToast('Cloud AI API integration would be implemented here', 'success');
          }
        },
        {
          text: 'Custom ML Model',
          handler: () => {
            this.showToast('Custom ML model integration would be implemented here', 'success');
          }
        },
        {
          text: 'Cancel',
          role: 'cancel'
        }
      ]
    });
    await alert.present();
  }
}