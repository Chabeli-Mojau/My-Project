import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { Router } from '@angular/router';
import { ToastController, Platform, LoadingController } from '@ionic/angular';
import { Auth, createUserWithEmailAndPassword } from '@angular/fire/auth';
import { Firestore, doc, setDoc, collection, addDoc } from '@angular/fire/firestore';

@Component({
  selector: 'app-registration',
  templateUrl: './registration.page.html',
  styleUrls: ['./registration.page.scss'],
  standalone: false
})
export class RegistrationPage implements OnInit {
  registrationForm!: FormGroup;
  isLoading = false;
  passwordFieldType: string = 'password';
  confirmPasswordFieldType: string = 'password';

  private auth = inject(Auth);
  private firestore = inject(Firestore);

  roles = [
    { value: 'farmer', label: 'Farmer' },
    { value: 'veterinarian', label: 'Veterinarian' },
    { value: 'admin', label: 'Admin' }
  ];

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private toastController: ToastController,
    private platform: Platform,
    private loadingController: LoadingController
  ) {}

  ngOnInit() {
    this.initializeForm();
  }

  initializeForm() {
    this.registrationForm = this.fb.group({
      // Personal Information
      name: ['', [
        Validators.required,
        Validators.minLength(2),
        Validators.maxLength(50),
        Validators.pattern(/^[a-zA-Z\s]*$/)
      ]],
      surname: ['', [
        Validators.required,
        Validators.minLength(2),
        Validators.maxLength(50),
        Validators.pattern(/^[a-zA-Z\s]*$/)
      ]],
      address: ['', [
        Validators.required,
        Validators.minLength(5),
        Validators.maxLength(200)
      ]],
      
      // Identification
      nationalId: ['', [
        Validators.required,
        Validators.pattern(/^\d{12}$/),
        this.nationalIdValidator
      ]],
      contact: ['', [
        Validators.required,
        Validators.pattern(/^\+266\d{8}$/),
        this.phoneNumberValidator
      ]],
      
      // Account Information
      email: ['', [
        Validators.required,
        Validators.email,
        Validators.pattern(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/)
      ]],
      password: ['', [
        Validators.required,
        Validators.minLength(8),
        Validators.maxLength(50),
        this.strongPasswordValidator
      ]],
      confirmPassword: ['', [Validators.required]],
      role: ['', [Validators.required]]
    }, { validators: this.passwordMatchValidator });
  }

  // Custom Validators
  nationalIdValidator(control: AbstractControl): ValidationErrors | null {
    const value = control.value;
    if (!value) return null;

    // Check for consecutive same digits (e.g., 111111111111)
    if (/(\d)\1{11}/.test(value)) {
      return { consecutiveDigits: true };
    }

    return null;
  }

  phoneNumberValidator(control: AbstractControl): ValidationErrors | null {
    const value = control.value;
    if (!value) return null;

    // Lesotho phone number validation: +266 followed by 8 digits
    const phoneRegex = /^\+266\d{8}$/;
    if (!phoneRegex.test(value)) {
      return { invalidPhone: true };
    }

    return null;
  }

  strongPasswordValidator(control: AbstractControl): ValidationErrors | null {
    const value = control.value;
    if (!value) return null;

    const hasUpperCase = /[A-Z]/.test(value);
    const hasLowerCase = /[a-z]/.test(value);
    const hasNumbers = /\d/.test(value);
    const hasSpecialChar = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(value);

    const errors: ValidationErrors = {};

    if (!hasUpperCase) errors['missingUpperCase'] = true;
    if (!hasLowerCase) errors['missingLowerCase'] = true;
    if (!hasNumbers) errors['missingNumbers'] = true;
    if (!hasSpecialChar) errors['missingSpecialChar'] = true;

    return Object.keys(errors).length > 0 ? errors : null;
  }

  passwordMatchValidator(form: AbstractControl): ValidationErrors | null {
    const password = form.get('password')?.value;
    const confirmPassword = form.get('confirmPassword')?.value;
    
    if (password && confirmPassword && password !== confirmPassword) {
      return { mismatch: true };
    }
    return null;
  }

  // Password validation helper methods for template
  hasUpperCase(): boolean {
    const password = this.password?.value;
    return password && /[A-Z]/.test(password);
  }

  hasLowerCase(): boolean {
    const password = this.password?.value;
    return password && /[a-z]/.test(password);
  }

  hasNumbers(): boolean {
    const password = this.password?.value;
    return password && /\d/.test(password);
  }

  hasSpecialChar(): boolean {
    const password = this.password?.value;
    return password && /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);
  }

  hasMinLength(): boolean {
    const password = this.password?.value;
    return password && password.length >= 8;
  }

  // Field Getters for Easy Access in Template
  get name() { return this.registrationForm.get('name'); }
  get surname() { return this.registrationForm.get('surname'); }
  get address() { return this.registrationForm.get('address'); }
  get nationalId() { return this.registrationForm.get('nationalId'); }
  get contact() { return this.registrationForm.get('contact'); }
  get email() { return this.registrationForm.get('email'); }
  get password() { return this.registrationForm.get('password'); }
  get confirmPassword() { return this.registrationForm.get('confirmPassword'); }
  get role() { return this.registrationForm.get('role'); }

  // Password visibility toggle
  togglePasswordVisibility(field: 'password' | 'confirmPassword') {
    if (field === 'password') {
      this.passwordFieldType = this.passwordFieldType === 'password' ? 'text' : 'password';
    } else {
      this.confirmPasswordFieldType = this.confirmPasswordFieldType === 'password' ? 'text' : 'password';
    }
  }

  // Get validation error messages
  getErrorMessage(controlName: string): string {
    const control = this.registrationForm.get(controlName);
    
    if (!control || !control.errors || !control.touched) return '';

    const errors = control.errors;

    if (errors['required']) return 'This field is required';
    if (errors['email'] || errors['pattern']) return 'Please enter a valid email address';
    if (errors['minlength']) return `Minimum ${errors['minlength'].requiredLength} characters required`;
    if (errors['maxlength']) return `Maximum ${errors['maxlength'].requiredLength} characters allowed`;
    
    // Custom error messages
    switch (controlName) {
      case 'name':
      case 'surname':
        if (errors['pattern']) return 'Only letters and spaces are allowed';
        break;
      
      case 'nationalId':
        if (errors['pattern']) return 'National ID must be exactly 12 digits';
        if (errors['consecutiveDigits']) return 'National ID appears to be invalid';
        break;
      
      case 'contact':
        if (errors['invalidPhone']) return 'Phone must be in format: +266XXXXXXXX';
        break;
      
      case 'password':
        if (errors['missingUpperCase']) return 'Password must contain at least one uppercase letter';
        if (errors['missingLowerCase']) return 'Password must contain at least one lowercase letter';
        if (errors['missingNumbers']) return 'Password must contain at least one number';
        if (errors['missingSpecialChar']) return 'Password must contain at least one special character';
        break;
      
      case 'confirmPassword':
        if (errors['mismatch']) return 'Passwords do not match';
        break;
    }

    return 'Invalid field';
  }

  async signup() {
    if (this.registrationForm.invalid) {
      this.markAllFieldsAsTouched();
      this.showToast('Please fix all validation errors before submitting.', 'danger');
      return;
    }

    this.isLoading = true;
    const loading = await this.loadingController.create({
      message: 'Creating your account...',
      spinner: 'crescent'
    });
    await loading.present();

    const { name, surname, address, nationalId, contact, email, password, role } = this.registrationForm.value;

    try {
      // 1. Create user in Firebase Authentication
      const userCredential = await createUserWithEmailAndPassword(this.auth, email, password);
      const user = userCredential.user;
      const uid = user.uid;

      // 2. Prepare user data for Firestore
      const userData = {
        uid,
        name,
        surname,
        address,
        nationalId,
        contact,
        email,
        role,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        userStatus: 'active',
        emailVerified: false,
        lastLogin: null,
        devices: [
          {
            deviceId: this.generateDeviceId(),
            deviceType: this.getDeviceType(),
            createdAt: new Date().toISOString()
          }
        ]
      };

      // 3. Store user data in 'users' collection
      const userDocRef = doc(this.firestore, 'users', uid);
      await setDoc(userDocRef, userData);

      // 4. Create initial document in 'animals' subcollection
      const animalsCollectionRef = collection(this.firestore, `users/${uid}/animals`);
      await addDoc(animalsCollectionRef, {
        initialized: true,
        createdAt: new Date().toISOString(),
        totalAnimals: 0,
        lastUpdated: new Date().toISOString()
      });

      this.showToast('Account created successfully!', 'success');
      
      // Redirect to login page
      setTimeout(() => {
        this.router.navigate(['/login']);
      }, 2000);

    } catch (error: any) {
      console.error('Registration error:', error);
      this.handleRegistrationError(error);
    } finally {
      this.isLoading = false;
      loading.dismiss();
    }
  }

  private markAllFieldsAsTouched() {
    Object.keys(this.registrationForm.controls).forEach(key => {
      const control = this.registrationForm.get(key);
      control?.markAsTouched();
    });
  }

  private handleRegistrationError(error: any) {
    let errorMessage = 'Registration failed. Please try again.';

    switch (error.code) {
      case 'auth/email-already-in-use':
        errorMessage = 'This email is already registered. Please use a different email or try logging in.';
        break;
      case 'auth/invalid-email':
        errorMessage = 'The email address is invalid. Please check and try again.';
        break;
      case 'auth/operation-not-allowed':
        errorMessage = 'Email/password accounts are not enabled. Please contact support.';
        break;
      case 'auth/weak-password':
        errorMessage = 'The password is too weak. Please choose a stronger password.';
        break;
      case 'auth/network-request-failed':
        errorMessage = 'Network error. Please check your internet connection and try again.';
        break;
      case 'auth/too-many-requests':
        errorMessage = 'Too many attempts. Please try again later.';
        break;
    }

    this.showToast(errorMessage, 'danger');
  }

  private generateDeviceId(): string {
    return `device-${this.platform.platforms().join('-')}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private getDeviceType(): string {
    if (this.platform.is('mobile')) return 'mobile';
    if (this.platform.is('tablet')) return 'tablet';
    if (this.platform.is('desktop')) return 'desktop';
    return 'unknown';
  }

  async showToast(message: string, color: 'success' | 'danger' | 'warning' = 'danger') {
    const toast = await this.toastController.create({
      message,
      duration: 5000,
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

  goToLogin() {
    this.router.navigate(['/login']);
  }

  // Reset form
  resetForm() {
    this.registrationForm.reset();
    this.registrationForm.markAsPristine();
    this.registrationForm.markAsUntouched();
  }
}