import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ToastController, LoadingController } from '@ionic/angular';
import { Auth, signInWithEmailAndPassword, sendPasswordResetEmail } from '@angular/fire/auth';
import { Firestore, doc, getDoc, updateDoc } from '@angular/fire/firestore'; // Updated imports

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: false
})
export class LoginPage implements OnInit {
  loginForm!: FormGroup;
  isLoading = false;
  passwordFieldType: string = 'password';
  showForgotPassword: boolean = false;

  private auth = inject(Auth);
  private firestore = inject(Firestore);

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private toastController: ToastController,
    private loadingController: LoadingController
  ) {}

  ngOnInit() {
    this.initializeForm();
    this.checkExistingSession();
  }

  initializeForm() {
    this.loginForm = this.fb.group({
      email: ['', [
        Validators.required,
        Validators.email,
        Validators.pattern(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/)
      ]],
      password: ['', [
        Validators.required,
        Validators.minLength(8)
      ]]
    });
  }

  async checkExistingSession() {
    const user = this.auth.currentUser;
    if (user) {
      // User is already logged in, redirect to appropriate dashboard
      await this.redirectBasedOnRole(user.uid);
    }
  }

  // Field Getters
  get email() { return this.loginForm.get('email'); }
  get password() { return this.loginForm.get('password'); }

  togglePasswordVisibility() {
    this.passwordFieldType = this.passwordFieldType === 'password' ? 'text' : 'password';
  }

  toggleForgotPassword() {
    this.showForgotPassword = !this.showForgotPassword;
  }

  getErrorMessage(controlName: string): string {
    const control = this.loginForm.get(controlName);
    
    if (!control || !control.errors || !control.touched) return '';

    const errors = control.errors;

    if (errors['required']) return 'This field is required';
    if (errors['email'] || errors['pattern']) return 'Please enter a valid email address';
    if (errors['minlength']) return `Minimum ${errors['minlength'].requiredLength} characters required`;

    return 'Invalid field';
  }

  async login() {
    if (this.loginForm.invalid) {
      this.markAllFieldsAsTouched();
      this.showToast('Please fix validation errors before submitting.', 'warning');
      return;
    }

    this.isLoading = true;
    const loading = await this.loadingController.create({
      message: 'Signing in...',
      spinner: 'crescent'
    });
    await loading.present();

    const { email, password } = this.loginForm.value;

    try {
      // 1. Sign in with Firebase Authentication
      const userCredential = await signInWithEmailAndPassword(this.auth, email, password);
      const user = userCredential.user;

      console.log('User signed in with UID:', user.uid);

      // 2. Get user data from Firestore using direct document reference
      const userData = await this.getUserData(user.uid);

      if (!userData) {
        throw new Error('User data not found. Please contact support.');
      }

      console.log('User data found:', userData);

      // 3. Update last login timestamp
      await this.updateLastLogin(user.uid);

      // 4. Store user data in local storage
      localStorage.setItem('user', JSON.stringify(userData));

      // 5. Show success message
      this.showToast(`Welcome back, ${userData.name}!`, 'success');

      // 6. Redirect based on role
      await this.redirectBasedOnRole(user.uid);

    } catch (error: any) {
      console.error('Login error:', error);
      this.handleLoginError(error);
    } finally {
      this.isLoading = false;
      loading.dismiss();
    }
  }

  // FIXED: Get user data directly by document ID
  async getUserData(uid: string): Promise<any> {
    try {
      const userDocRef = doc(this.firestore, 'users', uid);
      const userDoc = await getDoc(userDocRef);
      
      if (!userDoc.exists()) {
        console.error('No user document found for UID:', uid);
        return null;
      }

      return userDoc.data();
    } catch (error) {
      console.error('Error getting user data:', error);
      return null;
    }
  }

  async updateLastLogin(uid: string) {
    try {
      const userDocRef = doc(this.firestore, 'users', uid);
      await updateDoc(userDocRef, {
        lastLogin: new Date().toISOString()
      });
    } catch (error) {
      console.error('Error updating last login:', error);
    }
  }

  async redirectBasedOnRole(uid: string) {
    try {
      const userData = await this.getUserData(uid);
      
      if (!userData) {
        this.showToast('User data not found. Redirecting to default dashboard.', 'warning');
        await this.router.navigate(['/dashboard']);
        return;
      }

      const role = userData?.role?.toLowerCase();
      console.log('Redirecting user with role:', role);

      switch (role) {
        case 'admin':
          await this.router.navigate(['/admin-dashboard']);
          break;
        case 'veterinarian':
        case 'vet':
          await this.router.navigate(['/veterinarian-dashboard']);
          break;
        case 'farmer':
          await this.router.navigate(['/farmer-dashboard']);
          break;
        default:
          await this.router.navigate(['/dashboard']);
          break;
      }
    } catch (error) {
      console.error('Error redirecting based on role:', error);
      await this.router.navigate(['/dashboard']);
    }
  }

  async resetPassword() {
    if (!this.email?.valid) {
      this.showToast('Please enter a valid email address to reset your password.', 'warning');
      return;
    }

    const loading = await this.loadingController.create({
      message: 'Sending reset email...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      await sendPasswordResetEmail(this.auth, this.email.value);
      this.showToast('Password reset email sent! Check your inbox.', 'success');
      this.showForgotPassword = false;
    } catch (error: any) {
      console.error('Password reset error:', error);
      this.handlePasswordResetError(error);
    } finally {
      loading.dismiss();
    }
  }

  private markAllFieldsAsTouched() {
    Object.keys(this.loginForm.controls).forEach(key => {
      const control = this.loginForm.get(key);
      control?.markAsTouched();
    });
  }

  private handleLoginError(error: any) {
    let errorMessage = 'Login failed. Please try again.';

    switch (error.code) {
      case 'auth/user-not-found':
        errorMessage = 'No account found with this email. Please check your email or register.';
        break;
      case 'auth/wrong-password':
        errorMessage = 'Incorrect password. Please try again.';
        break;
      case 'auth/invalid-email':
        errorMessage = 'Invalid email address. Please check your email.';
        break;
      case 'auth/user-disabled':
        errorMessage = 'This account has been disabled. Please contact support.';
        break;
      case 'auth/too-many-requests':
        errorMessage = 'Too many failed attempts. Please try again later or reset your password.';
        break;
      case 'auth/network-request-failed':
        errorMessage = 'Network error. Please check your internet connection.';
        break;
    }

    this.showToast(errorMessage, 'danger');
  }

  private handlePasswordResetError(error: any) {
    let errorMessage = 'Failed to send reset email. Please try again.';

    switch (error.code) {
      case 'auth/user-not-found':
        errorMessage = 'No account found with this email address.';
        break;
      case 'auth/invalid-email':
        errorMessage = 'Invalid email address.';
        break;
      case 'auth/too-many-requests':
        errorMessage = 'Too many attempts. Please try again later.';
        break;
    }

    this.showToast(errorMessage, 'danger');
  }

  async showToast(message: string, color: 'success' | 'danger' | 'warning' = 'danger') {
    const toast = await this.toastController.create({
      message,
      duration: 4000,
      color,
      position: 'bottom',
      buttons: [
        {
          text: 'OK',
          role: 'cancel'
        }
      ]
    });
    await toast.present();
  }

  goToRegister() {
    this.router.navigate(['/registration']);
  }
}