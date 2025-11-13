import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators, AbstractControl } from '@angular/forms';
import { Router } from '@angular/router';
import { ToastController, LoadingController, AlertController } from '@ionic/angular';
import { Auth, updateProfile, updateEmail, updatePassword, reauthenticateWithCredential, EmailAuthProvider } from '@angular/fire/auth';
import { Firestore, doc, getDoc, updateDoc, collection, query, where, getDocs, orderBy, limit } from '@angular/fire/firestore';

interface VeterinarianProfile {
  uid: string;
  name: string;
  surname: string;
  email: string;
  contact: string;
  address: string;
  nationalId: string;
  specialization: string;
  licenseNumber: string;
  yearsOfExperience: number;
  qualifications: string[];
  bio: string;
  profileImage?: string;
  clinicName?: string;
  clinicAddress?: string;
  clinicContact?: string;
  consultationFee?: number;
  availability: {
    monday: boolean;
    tuesday: boolean;
    wednesday: boolean;
    thursday: boolean;
    friday: boolean;
    saturday: boolean;
    sunday: boolean;
  };
  workingHours: {
    start: string;
    end: string;
  };
  services: string[];
  emergencyContact: string;
  createdAt: Date;
  updatedAt: Date;
}

interface StatCard {
  title: string;
  value: number;
  icon: string;
  color: string;
  description: string;
}

interface RecentActivity {
  type: string;
  title: string;
  description: string;
  time: string;
  animalName?: string;
  ownerName?: string;
}

@Component({
  selector: 'app-veterinarian-profile',
  templateUrl: './veterinarian-profile.page.html',
  styleUrls: ['./veterinarian-profile.page.scss'],
  standalone: false
})
export class VeterinarianProfilePage implements OnInit {
  profileForm!: FormGroup;
  passwordForm!: FormGroup;
  isLoading = false;
  isEditing = false;
  activeTab: string = 'profile';
  currentUser: any;
  veterinarianProfile: VeterinarianProfile | null = null;

  // Statistics
  stats: StatCard[] = [
    { title: 'Total Patients', value: 0, icon: 'paw', color: 'primary', description: 'Animals under care' },
    { title: 'Appointments', value: 0, icon: 'calendar', color: 'secondary', description: 'This month' },
    { title: 'Health Alerts', value: 0, icon: 'warning', color: 'danger', description: 'Active cases' },
    { title: 'Success Rate', value: 0, icon: 'trending-up', color: 'success', description: 'Treatment success' }
  ];

  recentActivities: RecentActivity[] = [];

  // Available specializations
  specializations = [
    'Large Animal Medicine',
    'Small Animal Medicine',
    'Poultry Health',
    'Equine Medicine',
    'Surgery',
    'Reproductive Health',
    'Preventive Medicine',
    'Emergency Care',
    'Dermatology',
    'Internal Medicine'
  ];

  // Available services
  availableServices = [
    'General Consultation',
    'Vaccinations',
    'Surgery',
    'Dental Care',
    'Emergency Care',
    'Reproductive Services',
    'Diagnostic Imaging',
    'Laboratory Tests',
    'Preventive Care',
    'Health Certificates'
  ];

  // Days of week for type-safe iteration
  daysOfWeek: (keyof VeterinarianProfile['availability'])[] = [
    'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'
  ];

  private auth = inject(Auth);
  private firestore = inject(Firestore);

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private toastController: ToastController,
    private loadingController: LoadingController,
    private alertController: AlertController
  ) {}

  async ngOnInit() {
    await this.initializeUser();
    this.initializeForms();
    await this.loadVeterinarianProfile();
    await this.loadStatistics();
    await this.loadRecentActivities();
  }

  async initializeUser() {
    this.currentUser = this.auth.currentUser;
    if (!this.currentUser) {
      this.showToast('Please log in to access your profile', 'danger');
      this.router.navigate(['/login']);
      return;
    }
  }

  initializeForms() {
    // Profile Form
    this.profileForm = this.fb.group({
      // Personal Information
      name: ['', [Validators.required, Validators.minLength(2)]],
      surname: ['', [Validators.required, Validators.minLength(2)]],
      contact: ['', [Validators.required, Validators.pattern(/^\+266\d{8}$/)]],
      address: ['', [Validators.required]],
      email: ['', [Validators.required, Validators.email]],
      
      // Professional Information
      specialization: ['', [Validators.required]],
      licenseNumber: ['', [Validators.required]],
      yearsOfExperience: [0, [Validators.required, Validators.min(0), Validators.max(50)]],
      qualifications: [''],
      bio: ['', [Validators.maxLength(500)]],
      
      // Clinic Information
      clinicName: [''],
      clinicAddress: [''],
      clinicContact: [''],
      consultationFee: [0, [Validators.min(0)]],
      
      // Availability
      workingHours: this.fb.group({
        start: ['08:00', [Validators.required]],
        end: ['17:00', [Validators.required]]
      }),
      
      availability: this.fb.group({
        monday: [true],
        tuesday: [true],
        wednesday: [true],
        thursday: [true],
        friday: [true],
        saturday: [false],
        sunday: [false]
      }),
      
      // Services
      services: [[]],
      
      // Emergency Contact
      emergencyContact: ['', [Validators.pattern(/^\+266\d{8}$/)]]
    });

    // Password Form
    this.passwordForm = this.fb.group({
      currentPassword: ['', [Validators.required]],
      newPassword: ['', [
        Validators.required,
        Validators.minLength(8),
        this.strongPasswordValidator
      ]],
      confirmPassword: ['', [Validators.required]]
    }, { validators: this.passwordMatchValidator });
  }

  // Custom Validators
  strongPasswordValidator(control: AbstractControl) {
    const value = control.value;
    if (!value) return null;

    const hasUpperCase = /[A-Z]/.test(value);
    const hasLowerCase = /[a-z]/.test(value);
    const hasNumbers = /\d/.test(value);
    const hasSpecialChar = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(value);

    const errors: any = {};

    if (!hasUpperCase) errors.missingUpperCase = true;
    if (!hasLowerCase) errors.missingLowerCase = true;
    if (!hasNumbers) errors.missingNumbers = true;
    if (!hasSpecialChar) errors.missingSpecialChar = true;

    return Object.keys(errors).length > 0 ? errors : null;
  }

  passwordMatchValidator(form: AbstractControl) {
    const newPassword = form.get('newPassword')?.value;
    const confirmPassword = form.get('confirmPassword')?.value;
    
    if (newPassword && confirmPassword && newPassword !== confirmPassword) {
      return { mismatch: true };
    }
    return null;
  }

  async loadVeterinarianProfile() {
    if (!this.currentUser) return;

    const loading = await this.loadingController.create({
      message: 'Loading profile...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const userDocRef = doc(this.firestore, 'users', this.currentUser.uid);
      const userDoc = await getDoc(userDocRef);

      if (userDoc.exists()) {
        const userData = userDoc.data();
        this.veterinarianProfile = userData as VeterinarianProfile;
        this.populateFormWithProfileData();
      } else {
        this.showToast('Profile not found. Please complete your profile setup.', 'warning');
        this.isEditing = true;
      }
    } catch (error) {
      console.error('Error loading profile:', error);
      this.showToast('Failed to load profile', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  populateFormWithProfileData() {
    if (!this.veterinarianProfile) return;

    this.profileForm.patchValue({
      name: this.veterinarianProfile.name,
      surname: this.veterinarianProfile.surname,
      contact: this.veterinarianProfile.contact,
      address: this.veterinarianProfile.address,
      email: this.veterinarianProfile.email,
      specialization: this.veterinarianProfile.specialization,
      licenseNumber: this.veterinarianProfile.licenseNumber,
      yearsOfExperience: this.veterinarianProfile.yearsOfExperience,
      qualifications: this.veterinarianProfile.qualifications?.join(', '),
      bio: this.veterinarianProfile.bio,
      clinicName: this.veterinarianProfile.clinicName,
      clinicAddress: this.veterinarianProfile.clinicAddress,
      clinicContact: this.veterinarianProfile.clinicContact,
      consultationFee: this.veterinarianProfile.consultationFee,
      workingHours: this.veterinarianProfile.workingHours,
      availability: this.veterinarianProfile.availability,
      services: this.veterinarianProfile.services,
      emergencyContact: this.veterinarianProfile.emergencyContact
    });
  }

  async loadStatistics() {
    if (!this.currentUser) return;

    try {
      // Load total patients (animals assigned to this vet)
      const animalsCollection = collection(this.firestore, 'livestock');
      const animalsQuery = query(
        animalsCollection,
        where('assignedVetId', '==', this.currentUser.uid)
      );
      const animalsSnapshot = await getDocs(animalsQuery);
      this.stats[0].value = animalsSnapshot.size;

      // Load this month's appointments
      const appointmentsCollection = collection(this.firestore, 'appointments');
      const currentMonth = new Date().getMonth();
      const currentYear = new Date().getFullYear();
      
      const appointmentsQuery = query(
        appointmentsCollection,
        where('vetId', '==', this.currentUser.uid)
        // Note: You might want to add date filtering here
      );
      const appointmentsSnapshot = await getDocs(appointmentsQuery);
      this.stats[1].value = appointmentsSnapshot.size;

      // Load active health alerts
      const alertsCollection = collection(this.firestore, 'healthAlerts');
      const alertsQuery = query(
        alertsCollection,
        where('vetId', '==', this.currentUser.uid),
        where('status', '==', 'active')
      );
      const alertsSnapshot = await getDocs(alertsQuery);
      this.stats[2].value = alertsSnapshot.size;

      // Calculate success rate (simplified)
      const completedAppointmentsQuery = query(
        appointmentsCollection,
        where('vetId', '==', this.currentUser.uid),
        where('status', '==', 'completed')
      );
      const completedAppointmentsSnapshot = await getDocs(completedAppointmentsQuery);
      
      const totalAppointments = appointmentsSnapshot.size;
      const completedAppointments = completedAppointmentsSnapshot.size;
      
      this.stats[3].value = totalAppointments > 0 
        ? Math.round((completedAppointments / totalAppointments) * 100)
        : 0;

    } catch (error) {
      console.error('Error loading statistics:', error);
    }
  }

  async loadRecentActivities() {
    if (!this.currentUser) return;

    try {
      // Load recent appointments
      const appointmentsCollection = collection(this.firestore, 'appointments');
      const appointmentsQuery = query(
        appointmentsCollection,
        where('vetId', '==', this.currentUser.uid),
        orderBy('date', 'desc'),
        limit(5)
      );
      const appointmentsSnapshot = await getDocs(appointmentsQuery);

      this.recentActivities = appointmentsSnapshot.docs.map(doc => {
        const data = doc.data();
        return {
          type: 'appointment',
          title: `Appointment with ${data['animalName']}`,
          description: `Scheduled for ${data['date']} at ${data['time']}`,
          time: this.getRelativeTime(new Date(data['date'])),
          animalName: data['animalName'],
          ownerName: data['ownerName']
        };
      });

      // If no appointments, add some placeholder activities
      if (this.recentActivities.length === 0) {
        this.recentActivities = [
          {
            type: 'system',
            title: 'Welcome to VetConnect',
            description: 'Complete your profile to get started',
            time: 'Just now'
          }
        ];
      }
    } catch (error) {
      console.error('Error loading recent activities:', error);
    }
  }

  getRelativeTime(date: Date): string {
    const now = new Date();
    const diffInMs = now.getTime() - date.getTime();
    const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
    const diffInDays = Math.floor(diffInHours / 24);

    if (diffInHours < 1) return 'Just now';
    if (diffInHours < 24) return `${diffInHours} hours ago`;
    if (diffInDays === 1) return '1 day ago';
    if (diffInDays < 7) return `${diffInDays} days ago`;
    
    return date.toLocaleDateString();
  }

  // Form Field Getters
  get name() { return this.profileForm.get('name'); }
  get surname() { return this.profileForm.get('surname'); }
  get contact() { return this.profileForm.get('contact'); }
  get address() { return this.profileForm.get('address'); }
  get email() { return this.profileForm.get('email'); }
  get specialization() { return this.profileForm.get('specialization'); }
  get licenseNumber() { return this.profileForm.get('licenseNumber'); }
  get yearsOfExperience() { return this.profileForm.get('yearsOfExperience'); }
  get bio() { return this.profileForm.get('bio'); }
  get clinicName() { return this.profileForm.get('clinicName'); }
  get clinicAddress() { return this.profileForm.get('clinicAddress'); }
  get clinicContact() { return this.profileForm.get('clinicContact'); }
  get consultationFee() { return this.profileForm.get('consultationFee'); }
  get emergencyContact() { return this.profileForm.get('emergencyContact'); }

  // Password Form Getters
  get currentPassword() { return this.passwordForm.get('currentPassword'); }
  get newPassword() { return this.passwordForm.get('newPassword'); }
  get confirmPassword() { return this.passwordForm.get('confirmPassword'); }

  // Password validation helpers for template
  hasUpperCase(): boolean {
    const password = this.newPassword?.value;
    return password && /[A-Z]/.test(password);
  }

  hasLowerCase(): boolean {
    const password = this.newPassword?.value;
    return password && /[a-z]/.test(password);
  }

  hasNumbers(): boolean {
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

  // Service Management
  toggleService(service: string) {
    const services = this.profileForm.get('services')?.value || [];
    const index = services.indexOf(service);

    if (index > -1) {
      services.splice(index, 1);
    } else {
      services.push(service);
    }

    this.profileForm.patchValue({ services });
  }

  isServiceSelected(service: string): boolean {
    const services = this.profileForm.get('services')?.value || [];
    return services.includes(service);
  }

  // Tab Management - Fixed to handle SegmentValue (string | number | undefined)
  setActiveTab(tab: string | number | undefined) {
    if (typeof tab === 'string') {
      this.activeTab = tab;
    } else if (typeof tab === 'number') {
      this.activeTab = tab.toString();
    }
    // If undefined, do nothing (keep current tab)
  }

  // Edit Mode Toggle
  toggleEdit() {
    this.isEditing = !this.isEditing;
    if (!this.isEditing && this.veterinarianProfile) {
      this.populateFormWithProfileData();
    }
  }

  // Save Profile
  async saveProfile() {
    if (this.profileForm.invalid) {
      this.markFormGroupTouched(this.profileForm);
      this.showToast('Please fix all validation errors before saving.', 'danger');
      return;
    }

    this.isLoading = true;
    const loading = await this.loadingController.create({
      message: 'Saving profile...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const formValue = this.profileForm.value;
      
      // Prepare update data
      const updateData = {
        name: formValue.name,
        surname: formValue.surname,
        contact: formValue.contact,
        address: formValue.address,
        email: formValue.email,
        specialization: formValue.specialization,
        licenseNumber: formValue.licenseNumber,
        yearsOfExperience: formValue.yearsOfExperience,
        qualifications: formValue.qualifications ? formValue.qualifications.split(',').map((q: string) => q.trim()) : [],
        bio: formValue.bio,
        clinicName: formValue.clinicName,
        clinicAddress: formValue.clinicAddress,
        clinicContact: formValue.clinicContact,
        consultationFee: formValue.consultationFee,
        workingHours: formValue.workingHours,
        availability: formValue.availability,
        services: formValue.services,
        emergencyContact: formValue.emergencyContact,
        updatedAt: new Date().toISOString()
      };

      // Update Firestore
      const userDocRef = doc(this.firestore, 'users', this.currentUser.uid);
      await updateDoc(userDocRef, updateData);

      // Update Firebase Auth profile
      await updateProfile(this.currentUser, {
        displayName: `${formValue.name} ${formValue.surname}`
      });

      // Update email if changed
      if (formValue.email !== this.currentUser.email) {
        await updateEmail(this.currentUser, formValue.email);
      }

      this.showToast('Profile updated successfully!', 'success');
      this.isEditing = false;
      await this.loadVeterinarianProfile();
      await this.loadStatistics();

    } catch (error: any) {
      console.error('Error updating profile:', error);
      this.handleProfileUpdateError(error);
    } finally {
      this.isLoading = false;
      loading.dismiss();
    }
  }

  // Change Password
  async changePassword() {
    if (this.passwordForm.invalid) {
      this.markFormGroupTouched(this.passwordForm);
      this.showToast('Please fix all validation errors.', 'danger');
      return;
    }

    const loading = await this.loadingController.create({
      message: 'Changing password...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const { currentPassword, newPassword } = this.passwordForm.value;

      // Re-authenticate user
      const credential = EmailAuthProvider.credential(this.currentUser.email, currentPassword);
      await reauthenticateWithCredential(this.currentUser, credential);

      // Update password
      await updatePassword(this.currentUser, newPassword);

      this.showToast('Password changed successfully!', 'success');
      this.passwordForm.reset();

    } catch (error: any) {
      console.error('Error changing password:', error);
      
      if (error.code === 'auth/wrong-password') {
        this.showToast('Current password is incorrect', 'danger');
      } else if (error.code === 'auth/requires-recent-login') {
        this.showToast('Please log in again to change your password', 'warning');
      } else {
        this.showToast('Failed to change password', 'danger');
      }
    } finally {
      loading.dismiss();
    }
  }

  // Utility Methods
  private markFormGroupTouched(formGroup: FormGroup) {
    Object.keys(formGroup.controls).forEach(key => {
      const control = formGroup.get(key);
      control?.markAsTouched();
    });
  }

  private handleProfileUpdateError(error: any) {
    let errorMessage = 'Failed to update profile. Please try again.';

    switch (error.code) {
      case 'auth/email-already-in-use':
        errorMessage = 'This email is already in use. Please use a different email.';
        break;
      case 'auth/invalid-email':
        errorMessage = 'The email address is invalid.';
        break;
      case 'auth/requires-recent-login':
        errorMessage = 'Please log in again to update your email.';
        break;
    }

    this.showToast(errorMessage, 'danger');
  }

  // Get validation error messages
  getErrorMessage(control: AbstractControl | null): string {
    if (!control || !control.errors || !control.touched) return '';

    const errors = control.errors;

    if (errors['required']) return 'This field is required';
    if (errors['email']) return 'Please enter a valid email address';
    if (errors['minlength']) return `Minimum ${errors['minlength'].requiredLength} characters required`;
    if (errors['pattern']) {
      if (control === this.contact || control === this.emergencyContact) {
        return 'Phone must be in format: +266XXXXXXXX';
      }
      return 'Invalid format';
    }
    if (errors['min']) return `Minimum value is ${errors['min'].min}`;
    if (errors['max']) return `Maximum value is ${errors['max'].max}`;
    if (errors['missingUpperCase']) return 'Password must contain at least one uppercase letter';
    if (errors['missingLowerCase']) return 'Password must contain at least one lowercase letter';
    if (errors['missingNumbers']) return 'Password must contain at least one number';
    if (errors['missingSpecialChar']) return 'Password must contain at least one special character';
    if (errors['mismatch']) return 'Passwords do not match';

    return 'Invalid field';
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

  // Navigation
  goToDashboard() {
    this.router.navigate(['/vet-dashboard']);
  }

  // Get user initials for avatar
  getUserInitials(): string {
    if (!this.veterinarianProfile) return 'VT';
    return `${this.veterinarianProfile.name?.charAt(0)}${this.veterinarianProfile.surname?.charAt(0)}`.toUpperCase();
  }

  // Get full name
  getFullName(): string {
    if (!this.veterinarianProfile) return 'Veterinarian';
    return `${this.veterinarianProfile.name} ${this.veterinarianProfile.surname}`;
  }

  // Get specialization with experience
  getSpecializationWithExperience(): string {
    if (!this.veterinarianProfile) return '';
    const exp = this.veterinarianProfile.yearsOfExperience;
    return `${this.veterinarianProfile.specialization} • ${exp} ${exp === 1 ? 'year' : 'years'} experience`;
  }
}