import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule, AlertController, LoadingController, NavController } from '@ionic/angular';
import { Firestore, doc, getDoc, updateDoc } from '@angular/fire/firestore';
import { Auth, authState } from '@angular/fire/auth';
import { firstValueFrom } from 'rxjs';

interface UserProfile {
  uid: string;
  name: string;
  surname: string;
  email: string;
  contact: string;
  address: string;
  nationalId: string;
  role: string;
  createdAt: string;
  userStatus: string;
  emailVerified: boolean;
  lastLogin: string;
}

@Component({
  selector: 'app-profile',
  templateUrl: './profile.page.html',
  styleUrls: ['./profile.page.scss'],
  standalone: false
})
export class ProfilePage implements OnInit {
  userProfile: UserProfile | null = null;
  isEditing = false;
  isLoading = true;

  // Temporary storage for edit form
  editData = {
    name: '',
    surname: '',
    contact: '',
    address: ''
  };

  private firestore = inject(Firestore);
  private auth = inject(Auth);
  private alertController = inject(AlertController);
  private loadingController = inject(LoadingController);
  private navController = inject(NavController);

  async ngOnInit() {
    await this.loadUserProfile();
  }

  async loadUserProfile() {
    const loading = await this.loadingController.create({
      message: 'Loading profile...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const user = await firstValueFrom(authState(this.auth));
      
      if (user) {
        const userDocRef = doc(this.firestore, 'users', user.uid);
        const userDoc = await getDoc(userDocRef);
        
        if (userDoc.exists()) {
          this.userProfile = userDoc.data() as UserProfile;
          this.initializeEditData();
        } else {
          this.showError('User profile not found');
        }
      } else {
        this.showError('No user logged in');
        this.navController.navigateBack(['/login']);
      }
    } catch (error) {
      console.error('Error loading profile:', error);
      this.showError('Failed to load profile');
    } finally {
      this.isLoading = false;
      loading.dismiss();
    }
  }

  initializeEditData() {
    if (this.userProfile) {
      this.editData = {
        name: this.userProfile.name || '',
        surname: this.userProfile.surname || '',
        contact: this.userProfile.contact || '',
        address: this.userProfile.address || ''
      };
    }
  }

  async updateProfile() {
    if (!this.userProfile) return;

    const loading = await this.loadingController.create({
      message: 'Updating profile...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const userDocRef = doc(this.firestore, 'users', this.userProfile.uid);
      await updateDoc(userDocRef, {
        name: this.editData.name,
        surname: this.editData.surname,
        contact: this.editData.contact,
        address: this.editData.address,
        updatedAt: new Date().toISOString()
      });

      // Update local userProfile
      if (this.userProfile) {
        this.userProfile.name = this.editData.name;
        this.userProfile.surname = this.editData.surname;
        this.userProfile.contact = this.editData.contact;
        this.userProfile.address = this.editData.address;
      }

      this.isEditing = false;
      this.showSuccess('Profile updated successfully!');
    } catch (error) {
      console.error('Error updating profile:', error);
      this.showError('Failed to update profile');
    } finally {
      loading.dismiss();
    }
  }

  toggleEdit() {
    this.isEditing = !this.isEditing;
    if (this.isEditing) {
      this.initializeEditData();
    }
  }

  cancelEdit() {
    this.isEditing = false;
    this.initializeEditData(); // Reset to original data
  }

  onInputChange(field: keyof typeof this.editData, event: any) {
    const value = event.detail?.value;
    if (value !== null && value !== undefined) {
      this.editData[field] = value;
    }
  }

  async showSuccess(message: string) {
    const alert = await this.alertController.create({
      header: 'Success',
      message: message,
      buttons: ['OK']
    });
    await alert.present();
  }

  async showError(message: string) {
    const alert = await this.alertController.create({
      header: 'Error',
      message: message,
      buttons: ['OK']
    });
    await alert.present();
  }

  goBack() {
    this.navController.navigateBack(['/farmer-dashboard']);
  }

  getUserInitials(): string {
    if (!this.userProfile) return 'U';
    return `${this.userProfile.name?.charAt(0) || ''}${this.userProfile.surname?.charAt(0) || ''}`.toUpperCase() || 'U';
  }

  getMemberSince(): string {
    if (!this.userProfile?.createdAt) return 'Unknown';
    const date = new Date(this.userProfile.createdAt);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
  }

  getLastLogin(): string {
    if (!this.userProfile?.lastLogin) return 'Never';
    const date = new Date(this.userProfile.lastLogin);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }
}