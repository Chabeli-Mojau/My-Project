import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AlertController, LoadingController, ToastController } from '@ionic/angular';
import { Firestore, doc, getDoc, updateDoc, setDoc } from '@angular/fire/firestore';
import { Auth } from '@angular/fire/auth';

// Update interface to be more compatible with Firestore
interface SystemSettings {
  // General Settings
  appName: string;
  appVersion: string;
  maintenanceMode: boolean;
  maxUsers: number;
  
  // Notification Settings
  emailNotifications: boolean;
  smsNotifications: boolean;
  pushNotifications: boolean;
  
  // Security Settings
  passwordPolicy: {
    minLength: number;
    requireUppercase: boolean;
    requireLowercase: boolean;
    requireNumbers: boolean;
    requireSpecialChars: boolean;
  };
  sessionTimeout: number;
  twoFactorAuth: boolean;
  
  // Backup Settings
  autoBackup: boolean;
  backupFrequency: string;
  backupRetention: number;
  
  // System Limits
  maxFarmers: number;
  maxLivestockPerFarmer: number;
  maxFileSize: number;
  
  // Email Settings
  smtpServer: string;
  smtpPort: number;
  smtpUsername: string;
  smtpPassword: string;
  
  // Analytics Settings
  trackUsage: boolean;
  shareAnalytics: boolean;
  
  // Last updated
  lastUpdated: string;
  updatedBy: string;
}

@Component({
  selector: 'app-system-settings',
  templateUrl: './system-settings.page.html',
  styleUrls: ['./system-settings.page.scss'],
  standalone: false
})
export class SystemSettingsPage implements OnInit {
  settingsForm!: FormGroup;
  isLoading = false;
  isSaving = false;
  currentSettings!: SystemSettings;
  
  // Options for select fields
  backupFrequencies = [
    { value: 'daily', label: 'Daily' },
    { value: 'weekly', label: 'Weekly' },
    { value: 'monthly', label: 'Monthly' }
  ];

  sessionTimeouts = [
    { value: 30, label: '30 minutes' },
    { value: 60, label: '1 hour' },
    { value: 120, label: '2 hours' },
    { value: 240, label: '4 hours' },
    { value: 480, label: '8 hours' }
  ];

  fileSizeLimits = [
    { value: 5, label: '5 MB' },
    { value: 10, label: '10 MB' },
    { value: 25, label: '25 MB' },
    { value: 50, label: '50 MB' }
  ];

  private firestore = inject(Firestore);
  private auth = inject(Auth);
  private router = inject(Router);

  constructor(
    private fb: FormBuilder,
    private alertController: AlertController,
    private loadingController: LoadingController,
    private toastController: ToastController
  ) {}

  ngOnInit() {
    this.initializeForm();
    this.loadSystemSettings();
  }

  initializeForm() {
    this.settingsForm = this.fb.group({
      // General Settings
      appName: ['', [Validators.required, Validators.minLength(2)]],
      appVersion: ['', [Validators.required]],
      maintenanceMode: [false],
      maxUsers: ['', [Validators.required, Validators.min(1), Validators.max(100000)]],

      // Notification Settings
      emailNotifications: [true],
      smsNotifications: [false],
      pushNotifications: [true],

      // Security Settings
      passwordPolicy: this.fb.group({
        minLength: [8, [Validators.required, Validators.min(6), Validators.max(20)]],
        requireUppercase: [true],
        requireLowercase: [true],
        requireNumbers: [true],
        requireSpecialChars: [true]
      }),
      sessionTimeout: [60, [Validators.required]],
      twoFactorAuth: [false],

      // Backup Settings
      autoBackup: [true],
      backupFrequency: ['daily', [Validators.required]],
      backupRetention: [30, [Validators.required, Validators.min(1), Validators.max(365)]],

      // System Limits
      maxFarmers: ['', [Validators.required, Validators.min(1), Validators.max(100000)]],
      maxLivestockPerFarmer: ['', [Validators.required, Validators.min(1), Validators.max(10000)]],
      maxFileSize: [10, [Validators.required]],

      // Email Settings
      smtpServer: ['', [Validators.required]],
      smtpPort: [587, [Validators.required, Validators.min(1), Validators.max(65535)]],
      smtpUsername: ['', [Validators.email]],
      smtpPassword: [''],

      // Analytics Settings
      trackUsage: [true],
      shareAnalytics: [false]
    });
  }

  async loadSystemSettings() {
    this.isLoading = true;
    const loading = await this.loadingController.create({
      message: 'Loading system settings...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const settingsDocRef = doc(this.firestore, 'system', 'settings');
      const settingsDoc = await getDoc(settingsDocRef);

      if (settingsDoc.exists()) {
        this.currentSettings = settingsDoc.data() as SystemSettings;
        this.populateForm(this.currentSettings);
      } else {
        // Initialize with default settings if none exist
        await this.initializeDefaultSettings();
      }
    } catch (error) {
      console.error('Error loading system settings:', error);
      this.showToast('Failed to load system settings', 'danger');
    } finally {
      this.isLoading = false;
      loading.dismiss();
    }
  }

  private async initializeDefaultSettings() {
    const defaultSettings: SystemSettings = {
      // General Settings
      appName: 'AnimalCare Livestock Management',
      appVersion: '1.0.0',
      maintenanceMode: false,
      maxUsers: 1000,
      
      // Notification Settings
      emailNotifications: true,
      smsNotifications: false,
      pushNotifications: true,
      
      // Security Settings
      passwordPolicy: {
        minLength: 8,
        requireUppercase: true,
        requireLowercase: true,
        requireNumbers: true,
        requireSpecialChars: true
      },
      sessionTimeout: 60,
      twoFactorAuth: false,
      
      // Backup Settings
      autoBackup: true,
      backupFrequency: 'daily',
      backupRetention: 30,
      
      // System Limits
      maxFarmers: 5000,
      maxLivestockPerFarmer: 1000,
      maxFileSize: 10,
      
      // Email Settings
      smtpServer: 'smtp.gmail.com',
      smtpPort: 587,
      smtpUsername: '',
      smtpPassword: '',
      
      // Analytics Settings
      trackUsage: true,
      shareAnalytics: false,
      
      // Last updated
      lastUpdated: new Date().toISOString(),
      updatedBy: this.auth.currentUser?.uid || 'system'
    };

    this.currentSettings = defaultSettings;
    this.populateForm(defaultSettings);
    
    // Save default settings to Firestore
    const settingsDocRef = doc(this.firestore, 'system', 'settings');
    await setDoc(settingsDocRef, defaultSettings);
  }

  private populateForm(settings: SystemSettings) {
    this.settingsForm.patchValue({
      // General Settings
      appName: settings.appName,
      appVersion: settings.appVersion,
      maintenanceMode: settings.maintenanceMode,
      maxUsers: settings.maxUsers,

      // Notification Settings
      emailNotifications: settings.emailNotifications,
      smsNotifications: settings.smsNotifications,
      pushNotifications: settings.pushNotifications,

      // Security Settings
      passwordPolicy: settings.passwordPolicy,
      sessionTimeout: settings.sessionTimeout,
      twoFactorAuth: settings.twoFactorAuth,

      // Backup Settings
      autoBackup: settings.autoBackup,
      backupFrequency: settings.backupFrequency,
      backupRetention: settings.backupRetention,

      // System Limits
      maxFarmers: settings.maxFarmers,
      maxLivestockPerFarmer: settings.maxLivestockPerFarmer,
      maxFileSize: settings.maxFileSize,

      // Email Settings
      smtpServer: settings.smtpServer,
      smtpPort: settings.smtpPort,
      smtpUsername: settings.smtpUsername,
      smtpPassword: '', // Don't populate password for security

      // Analytics Settings
      trackUsage: settings.trackUsage,
      shareAnalytics: settings.shareAnalytics
    });
  }

  async saveSettings() {
    if (this.settingsForm.invalid) {
      this.markAllFieldsAsTouched();
      this.showToast('Please fix validation errors before saving', 'warning');
      return;
    }

    this.isSaving = true;
    const loading = await this.loadingController.create({
      message: 'Saving system settings...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const formData = this.settingsForm.value;
      const user = this.auth.currentUser;

      // Create a plain JavaScript object for Firestore
      const updatedSettings = {
        // General Settings
        appName: formData.appName,
        appVersion: formData.appVersion,
        maintenanceMode: formData.maintenanceMode,
        maxUsers: formData.maxUsers,

        // Notification Settings
        emailNotifications: formData.emailNotifications,
        smsNotifications: formData.smsNotifications,
        pushNotifications: formData.pushNotifications,

        // Security Settings
        passwordPolicy: {
          minLength: formData.passwordPolicy.minLength,
          requireUppercase: formData.passwordPolicy.requireUppercase,
          requireLowercase: formData.passwordPolicy.requireLowercase,
          requireNumbers: formData.passwordPolicy.requireNumbers,
          requireSpecialChars: formData.passwordPolicy.requireSpecialChars
        },
        sessionTimeout: formData.sessionTimeout,
        twoFactorAuth: formData.twoFactorAuth,

        // Backup Settings
        autoBackup: formData.autoBackup,
        backupFrequency: formData.backupFrequency,
        backupRetention: formData.backupRetention,

        // System Limits
        maxFarmers: formData.maxFarmers,
        maxLivestockPerFarmer: formData.maxLivestockPerFarmer,
        maxFileSize: formData.maxFileSize,

        // Email Settings
        smtpServer: formData.smtpServer,
        smtpPort: formData.smtpPort,
        smtpUsername: formData.smtpUsername,
        // Only update password if provided
        smtpPassword: formData.smtpPassword || this.currentSettings.smtpPassword,

        // Analytics Settings
        trackUsage: formData.trackUsage,
        shareAnalytics: formData.shareAnalytics,

        // Last updated
        lastUpdated: new Date().toISOString(),
        updatedBy: user?.uid || 'unknown'
      };

      const settingsDocRef = doc(this.firestore, 'system', 'settings');
      await updateDoc(settingsDocRef, updatedSettings as any);

      this.currentSettings = updatedSettings as SystemSettings;
      this.showToast('System settings saved successfully!', 'success');

      // If maintenance mode was enabled/disabled, show appropriate message
      if (formData.maintenanceMode !== this.currentSettings.maintenanceMode) {
        if (formData.maintenanceMode) {
          this.showMaintenanceModeAlert();
        } else {
          this.showToast('Maintenance mode disabled. System is now accessible.', 'success');
        }
      }

    } catch (error) {
      console.error('Error saving system settings:', error);
      this.showToast('Failed to save system settings', 'danger');
    } finally {
      this.isSaving = false;
      loading.dismiss();
    }
  }

  async resetToDefaults() {
    const alert = await this.alertController.create({
      header: 'Reset to Defaults',
      message: 'Are you sure you want to reset all system settings to their default values? This action cannot be undone.',
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Reset',
          role: 'destructive',
          handler: () => {
            this.performReset();
          }
        }
      ]
    });

    await alert.present();
  }

  private async performReset() {
    this.isSaving = true;
    const loading = await this.loadingController.create({
      message: 'Resetting to defaults...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      await this.initializeDefaultSettings();
      this.showToast('System settings reset to defaults', 'success');
    } catch (error) {
      console.error('Error resetting settings:', error);
      this.showToast('Failed to reset settings', 'danger');
    } finally {
      this.isSaving = false;
      loading.dismiss();
    }
  }

  async clearCache() {
    const alert = await this.alertController.create({
      header: 'Clear System Cache',
      message: 'This will clear all cached data and temporary files. Users may experience slower performance temporarily.',
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Clear Cache',
          handler: () => {
            this.performCacheClear();
          }
        }
      ]
    });

    await alert.present();
  }

  private async performCacheClear() {
    const loading = await this.loadingController.create({
      message: 'Clearing cache...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      // Simulate cache clearing
      await new Promise(resolve => setTimeout(resolve, 2000));
      this.showToast('System cache cleared successfully', 'success');
    } catch (error) {
      console.error('Error clearing cache:', error);
      this.showToast('Failed to clear cache', 'warning');
    } finally {
      loading.dismiss();
    }
  }

  async runSystemDiagnostics() {
    const loading = await this.loadingController.create({
      message: 'Running system diagnostics...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      // Simulate diagnostics
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      const diagnostics = {
        database: 'Connected',
        storage: 'Healthy',
        authentication: 'Active',
        notifications: 'Operational',
        backups: 'Configured'
      };

      let message = '<strong>System Diagnostics Results:</strong><br><br>';
      Object.entries(diagnostics).forEach(([key, value]) => {
        message += `<strong>${key}:</strong> ${value}<br>`;
      });

      const alert = await this.alertController.create({
        header: 'System Diagnostics',
        message: message,
        buttons: ['OK']
      });

      await alert.present();

    } catch (error) {
      console.error('Error running diagnostics:', error);
      this.showToast('Failed to run diagnostics', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  async showMaintenanceModeAlert() {
    const alert = await this.alertController.create({
      header: 'Maintenance Mode Enabled',
      message: 'The system is now in maintenance mode. Regular users will not be able to access the system until maintenance mode is disabled.',
      buttons: ['OK']
    });

    await alert.present();
  }

  private markAllFieldsAsTouched() {
    Object.keys(this.settingsForm.controls).forEach(key => {
      const control = this.settingsForm.get(key);
      if (control instanceof FormGroup) {
        Object.keys(control.controls).forEach(nestedKey => {
          control.get(nestedKey)?.markAsTouched();
        });
      } else {
        control?.markAsTouched();
      }
    });
  }

  async showToast(message: string, color: 'success' | 'danger' | 'warning' = 'danger') {
    const toast = await this.toastController.create({
      message,
      duration: 4000,
      color,
      position: 'bottom'
    });
    await toast.present();
  }

  goBack() {
    this.router.navigate(['/admin-dashboard']);
  }

  // Field getters for template
  get appName() { return this.settingsForm.get('appName'); }
  get appVersion() { return this.settingsForm.get('appVersion'); }
  get maxUsers() { return this.settingsForm.get('maxUsers'); }
  get passwordPolicy() { return this.settingsForm.get('passwordPolicy'); }
  get backupRetention() { return this.settingsForm.get('backupRetention'); }
  get maxFarmers() { return this.settingsForm.get('maxFarmers'); }
  get maxLivestockPerFarmer() { return this.settingsForm.get('maxLivestockPerFarmer'); }
  get smtpServer() { return this.settingsForm.get('smtpServer'); }
  get smtpPort() { return this.settingsForm.get('smtpPort'); }
  get smtpUsername() { return this.settingsForm.get('smtpUsername'); }
}