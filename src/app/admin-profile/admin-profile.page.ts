import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators, AbstractControl } from '@angular/forms';
import { Router } from '@angular/router';
import { AlertController, LoadingController, ToastController } from '@ionic/angular';
import { Auth, updatePassword, updateProfile, EmailAuthProvider, reauthenticateWithCredential } from '@angular/fire/auth';
import { Firestore, doc, getDoc, updateDoc, collection, query, where, getDocs } from '@angular/fire/firestore';

interface AdminProfile {
  uid: string;
  name: string;
  surname: string;
  email: string;
  role: string;
  contact: string;
  address: string;
  nationalId: string;
  createdAt: string;
  lastLogin: string;
  profileImage?: string;
}

@Component({
  selector: 'app-admin-profile',
  templateUrl: './admin-profile.page.html',
  styleUrls: ['./admin-profile.page.scss'],
  standalone: false
})
export class AdminProfilePage implements OnInit {
  profileForm!: FormGroup;
  passwordForm!: FormGroup;
  adminProfile!: AdminProfile;
  isLoading = false;
  isEditing = false;
  isChangingPassword = false;
  selectedFile: File | null = null;
  profileImageUrl: string | null = null;

  private auth = inject(Auth);
  private firestore = inject(Firestore);
  private router = inject(Router);

  constructor(
    private fb: FormBuilder,
    private alertController: AlertController,
    private loadingController: LoadingController,
    private toastController: ToastController
  ) {}

  ngOnInit() {
    this.initializeForms();
    this.loadAdminProfile();
  }

  initializeForms() {
    // Profile form
    this.profileForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(2)]],
      surname: ['', [Validators.required, Validators.minLength(2)]],
      contact: ['', [Validators.required, Validators.pattern(/^\+266\d{8}$/)]],
      address: ['', [Validators.required, Validators.minLength(5)]],
      nationalId: ['', [Validators.required, Validators.pattern(/^\d{12}$/)]]
    });

    // Password change form
    this.passwordForm = this.fb.group({
      currentPassword: ['', [Validators.required, Validators.minLength(8)]],
      newPassword: ['', [
        Validators.required,
        Validators.minLength(8),
        this.strongPasswordValidator
      ]],
      confirmPassword: ['', [Validators.required]]
    }, { validators: this.passwordMatchValidator });
  }

  // Custom password validator
  strongPasswordValidator(control: AbstractControl) {
    const value = control.value;
    if (!value) return null;

    const hasUpperCase = /[A-Z]/.test(value);
    const hasLowerCase = /[a-z]/.test(value);
    const hasNumbers = /\d/.test(value);
    const hasSpecialChar = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(value);

    const errors: any = {};

    if (!hasUpperCase) errors['missingUpperCase'] = true;
    if (!hasLowerCase) errors['missingLowerCase'] = true;
    if (!hasNumbers) errors['missingNumbers'] = true;
    if (!hasSpecialChar) errors['missingSpecialChar'] = true;

    return Object.keys(errors).length > 0 ? errors : null;
  }

  passwordMatchValidator(form: AbstractControl) {
    const newPassword = form.get('newPassword')?.value;
    const confirmPassword = form.get('confirmPassword')?.value;
    return newPassword === confirmPassword ? null : { mismatch: true };
  }

  // Password validation helper methods for template
  hasUpperCase(): boolean {
    const password = this.newPassword?.value;
    return password && /[A-Z]/.test(password);
  }

  hasLowerCase(): boolean {
    const password = this.newPassword?.value;
    return password && /[a-z]/.test(password);
  }

  hasNumber(): boolean {
    const password = this.newPassword?.value;
    return password && /\d/.test(password);
  }

  hasSpecialChar(): boolean {
    const password = this.newPassword?.value;
    return password && /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);
  }

  hasMinLength(): boolean {
    const password = this.newPassword?.value;
    return password && password.length >= 8;
  }

  async loadAdminProfile() {
    const user = this.auth.currentUser;
    if (!user) {
      this.showToast('Please log in to view profile', 'danger');
      this.router.navigate(['/login']);
      return;
    }

    this.isLoading = true;
    const loading = await this.loadingController.create({
      message: 'Loading profile...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      // Get admin data from Firestore
      const userDocRef = doc(this.firestore, 'users', user.uid);
      const userDoc = await getDoc(userDocRef);

      if (userDoc.exists()) {
        const userData = userDoc.data() as AdminProfile;
        this.adminProfile = userData;
        
        // Populate form with current data
        this.profileForm.patchValue({
          name: userData.name || '',
          surname: userData.surname || '',
          contact: userData.contact || '',
          address: userData.address || '',
          nationalId: userData.nationalId || ''
        });

        // Set profile image if available
        if (userData.profileImage) {
          this.profileImageUrl = userData.profileImage;
        } else if (user.photoURL) {
          this.profileImageUrl = user.photoURL;
        }
      } else {
        this.showToast('Admin profile not found', 'danger');
      }
    } catch (error) {
      console.error('Error loading admin profile:', error);
      this.showToast('Failed to load profile', 'danger');
    } finally {
      this.isLoading = false;
      loading.dismiss();
    }
  }

  getInitials(): string {
    if (this.adminProfile) {
      return `${this.adminProfile.name?.charAt(0) || ''}${this.adminProfile.surname?.charAt(0) || ''}`.toUpperCase();
    }
    return 'AD';
  }

  onFileSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      // Validate file type and size
      const validTypes = ['image/jpeg', 'image/png', 'image/gif'];
      const maxSize = 5 * 1024 * 1024; // 5MB

      if (!validTypes.includes(file.type)) {
        this.showToast('Please select a valid image file (JPEG, PNG, GIF)', 'danger');
        return;
      }

      if (file.size > maxSize) {
        this.showToast('Image size should be less than 5MB', 'danger');
        return;
      }

      this.selectedFile = file;
      
      // Preview image
      const reader = new FileReader();
      reader.onload = (e: any) => {
        this.profileImageUrl = e.target.result;
      };
      reader.readAsDataURL(file);
    }
  }

  async updateProfile() {
    if (this.profileForm.invalid) {
      this.markFormGroupTouched(this.profileForm);
      this.showToast('Please fix validation errors', 'warning');
      return;
    }

    this.isLoading = true;
    const loading = await this.loadingController.create({
      message: 'Updating profile...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const user = this.auth.currentUser;
      if (!user) throw new Error('No user logged in');

      const formData = this.profileForm.value;

      // Update in Firestore
      const userDocRef = doc(this.firestore, 'users', user.uid);
      await updateDoc(userDocRef, {
        name: formData.name,
        surname: formData.surname,
        contact: formData.contact,
        address: formData.address,
        nationalId: formData.nationalId,
        updatedAt: new Date().toISOString()
      });

      // Update Firebase Auth profile
      await updateProfile(user, {
        displayName: `${formData.name} ${formData.surname}`
      });

      // Handle profile image upload (simplified - in real app, upload to storage)
      if (this.selectedFile) {
        // Here you would typically upload to Firebase Storage
        // For now, we'll just update the local URL
        const imageUrl = await this.uploadProfileImage(this.selectedFile, user.uid);
        if (imageUrl) {
          await updateDoc(userDocRef, { profileImage: imageUrl });
          await updateProfile(user, { photoURL: imageUrl });
          this.profileImageUrl = imageUrl;
        }
      }

      // Reload profile data
      await this.loadAdminProfile();
      
      this.isEditing = false;
      this.showToast('Profile updated successfully!', 'success');
    } catch (error: any) {
      console.error('Error updating profile:', error);
      this.showToast('Failed to update profile: ' + error.message, 'danger');
    } finally {
      this.isLoading = false;
      loading.dismiss();
    }
  }

  async changePassword() {
    if (this.passwordForm.invalid) {
      this.markFormGroupTouched(this.passwordForm);
      this.showToast('Please fix validation errors', 'warning');
      return;
    }

    const { currentPassword, newPassword } = this.passwordForm.value;

    this.isLoading = true;
    const loading = await this.loadingController.create({
      message: 'Changing password...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const user = this.auth.currentUser;
      if (!user || !user.email) throw new Error('No user logged in');

      // Re-authenticate user
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);

      // Update password
      await updatePassword(user, newPassword);

      this.passwordForm.reset();
      this.isChangingPassword = false;
      this.showToast('Password changed successfully!', 'success');
    } catch (error: any) {
      console.error('Error changing password:', error);
      
      let errorMessage = 'Failed to change password';
      switch (error.code) {
        case 'auth/wrong-password':
          errorMessage = 'Current password is incorrect';
          break;
        case 'auth/weak-password':
          errorMessage = 'New password is too weak';
          break;
        case 'auth/requires-recent-login':
          errorMessage = 'Please log in again to change your password';
          break;
      }
      
      this.showToast(errorMessage, 'danger');
    } finally {
      this.isLoading = false;
      loading.dismiss();
    }
  }

  // Simulated image upload - replace with actual Firebase Storage upload
  private async uploadProfileImage(file: File, userId: string): Promise<string> {
    // In a real application, you would:
    // 1. Upload the file to Firebase Storage
    // 2. Get the download URL
    // 3. Return the URL
    
    // For now, we'll simulate this with a timeout
    return new Promise((resolve) => {
      setTimeout(() => {
        // This would be the actual download URL from Firebase Storage
        resolve(`https://example.com/profiles/${userId}/${file.name}`);
      }, 1000);
    });
  }

  toggleEdit() {
    this.isEditing = !this.isEditing;
    if (!this.isEditing) {
      // Reset form to original values when canceling edit
      this.profileForm.patchValue({
        name: this.adminProfile.name,
        surname: this.adminProfile.surname,
        contact: this.adminProfile.contact,
        address: this.adminProfile.address,
        nationalId: this.adminProfile.nationalId
      });
    }
  }

  togglePasswordChange() {
    this.isChangingPassword = !this.isChangingPassword;
    if (!this.isChangingPassword) {
      this.passwordForm.reset();
    }
  }

  async showAccountStats() {
    try {
      const loading = await this.loadingController.create({
        message: 'Loading account statistics...',
        spinner: 'crescent'
      });
      await loading.present();

      // Get user count
      const usersCollection = collection(this.firestore, 'users');
      const usersQuery = query(usersCollection);
      const usersSnapshot = await getDocs(usersQuery);
      const totalUsers = usersSnapshot.size;

      // Get farmers count
      const farmersQuery = query(usersCollection, where('role', '==', 'farmer'));
      const farmersSnapshot = await getDocs(farmersQuery);
      const totalFarmers = farmersSnapshot.size;

      // Get veterinarians count
      const vetsQuery = query(usersCollection, where('role', '==', 'veterinarian'));
      const vetsSnapshot = await getDocs(vetsQuery);
      const totalVets = vetsSnapshot.size;

      loading.dismiss();

      const alert = await this.alertController.create({
        header: 'Account Statistics',
        message: `
          <div class="account-stats">
            <p><strong>Total Users:</strong> ${totalUsers}</p>
            <p><strong>Total Farmers:</strong> ${totalFarmers}</p>
            <p><strong>Total Veterinarians:</strong> ${totalVets}</p>
            <p><strong>Total Admins:</strong> 1</p>
            <p><strong>Account Created:</strong> ${new Date(this.adminProfile.createdAt).toLocaleDateString()}</p>
            <p><strong>Last Login:</strong> ${this.adminProfile.lastLogin ? new Date(this.adminProfile.lastLogin).toLocaleDateString() : 'Never'}</p>
          </div>
        `,
        buttons: ['OK']
      });

      await alert.present();
    } catch (error) {
      console.error('Error loading account stats:', error);
      this.showToast('Failed to load account statistics', 'danger');
    }
  }

  async exportProfileData() {
    const alert = await this.alertController.create({
      header: 'Export Profile Data',
      message: 'This will download all your profile data in JSON format.',
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Export',
          handler: () => {
            this.downloadProfileData();
          }
        }
      ]
    });

    await alert.present();
  }

  private downloadProfileData() {
    const dataStr = JSON.stringify(this.adminProfile, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    
    const link = document.createElement('a');
    link.href = URL.createObjectURL(dataBlob);
    link.download = `admin-profile-${this.adminProfile.uid}.json`;
    link.click();
    
    this.showToast('Profile data exported successfully', 'success');
  }

  private markFormGroupTouched(formGroup: FormGroup) {
    Object.keys(formGroup.controls).forEach(key => {
      const control = formGroup.get(key);
      control?.markAsTouched();
    });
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

  // Field getters for template
  get name() { return this.profileForm.get('name'); }
  get surname() { return this.profileForm.get('surname'); }
  get contact() { return this.profileForm.get('contact'); }
  get address() { return this.profileForm.get('address'); }
  get nationalId() { return this.profileForm.get('nationalId'); }
  get currentPassword() { return this.passwordForm.get('currentPassword'); }
  get newPassword() { return this.passwordForm.get('newPassword'); }
  get confirmPassword() { return this.passwordForm.get('confirmPassword'); }
}