import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { Router } from '@angular/router';
import { AlertController, LoadingController, ToastController } from '@ionic/angular';
import { Auth, createUserWithEmailAndPassword } from '@angular/fire/auth';
import { Firestore, doc, setDoc, collection, addDoc } from '@angular/fire/firestore';

interface FarmerData {
  // Personal Information
  name: string;
  surname: string;
  email: string;
  contact: string;
  address: string;
  nationalId: string;
  
  // Farm Information
  farmName: string;
  farmLocation: string;
  farmSize: number;
  farmType: string;
  yearsFarming: number;
  
  // Livestock Information
  livestockTypes: string[];
  totalAnimals: number;
  
  // System Information
  role: string;
  status: string;
  createdAt: string;
  createdBy: string;
}

@Component({
  selector: 'app-add-farmer',
  templateUrl: './add-farmer.page.html',
  styleUrls: ['./add-farmer.page.scss'],
  standalone: false
})
export class AddFarmerPage implements OnInit {
  farmerForm!: FormGroup;
  isLoading = false;
  currentStep = 1;
  totalSteps = 3;
  
  // Farm types
  farmTypes = [
    'Dairy Farm',
    'Beef Farm',
    'Poultry Farm',
    'Sheep Farm',
    'Goat Farm',
    'Mixed Livestock',
    'Organic Farm',
    'Commercial Farm',
    'Subsistence Farm'
  ];

  // Livestock types
  livestockTypes = [
    'Cattle',
    'Sheep',
    'Goats',
    'Poultry',
    'Pigs',
    'Horses',
    'Donkeys',
    'Other'
  ];

  // Districts in Lesotho
  districts = [
    'Maseru',
    'Leribe',
    'Berea',
    'Mafeteng',
    'Mohale\'s Hoek',
    'Quthing',
    'Qacha\'s Nek',
    'Mokhotlong',
    'Thaba-Tseka',
    'Butha-Buthe'
  ];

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
    this.initializeForm();
  }

  initializeForm() {
    this.farmerForm = this.fb.group({
      // Step 1: Personal Information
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
      email: ['', [
        Validators.required,
        Validators.email,
        Validators.pattern(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/)
      ]],
      contact: ['', [
        Validators.required,
        Validators.pattern(/^\+266\d{8}$/),
        this.phoneNumberValidator
      ]],
      nationalId: ['', [
        Validators.required,
        Validators.pattern(/^\d{12}$/),
        this.nationalIdValidator
      ]],
      address: ['', [
        Validators.required,
        Validators.minLength(5),
        Validators.maxLength(200)
      ]],

      // Step 2: Farm Information
      farmName: ['', [
        Validators.required,
        Validators.minLength(2),
        Validators.maxLength(100)
      ]],
      farmLocation: ['', [Validators.required]],
      farmSize: ['', [
        Validators.required,
        Validators.min(0.1),
        Validators.max(10000)
      ]],
      farmType: ['', [Validators.required]],
      yearsFarming: ['', [
        Validators.required,
        Validators.min(0),
        Validators.max(80)
      ]],

      // Step 3: Livestock Information
      livestockTypes: [[], [Validators.required, this.livestockTypesValidator]],
      totalAnimals: ['', [
        Validators.required,
        Validators.min(1),
        Validators.max(10000)
      ]]
    });
  }

  // Custom Validators
  nationalIdValidator(control: AbstractControl): ValidationErrors | null {
    const value = control.value;
    if (!value) return null;

    // Check for consecutive same digits
    if (/(\d)\1{11}/.test(value)) {
      return { consecutiveDigits: true };
    }

    return null;
  }

  phoneNumberValidator(control: AbstractControl): ValidationErrors | null {
    const value = control.value;
    if (!value) return null;

    const phoneRegex = /^\+266\d{8}$/;
    if (!phoneRegex.test(value)) {
      return { invalidPhone: true };
    }

    return null;
  }

  livestockTypesValidator(control: AbstractControl): ValidationErrors | null {
    const value = control.value;
    if (!value || value.length === 0) {
      return { required: true };
    }
    return null;
  }

  // Step Navigation
  nextStep() {
    if (this.isCurrentStepValid()) {
      this.currentStep++;
    } else {
      this.markCurrentStepAsTouched();
      this.showToast('Please fix validation errors before proceeding', 'warning');
    }
  }

  previousStep() {
    this.currentStep--;
  }

  isCurrentStepValid(): boolean {
    switch (this.currentStep) {
      case 1:
        return this.isStep1Valid();
      case 2:
        return this.isStep2Valid();
      case 3:
        return this.isStep3Valid();
      default:
        return false;
    }
  }

  isStep1Valid(): boolean {
    const controls = ['name', 'surname', 'email', 'contact', 'nationalId', 'address'];
    return controls.every(control => this.farmerForm.get(control)?.valid);
  }

  isStep2Valid(): boolean {
    const controls = ['farmName', 'farmLocation', 'farmSize', 'farmType', 'yearsFarming'];
    return controls.every(control => this.farmerForm.get(control)?.valid);
  }

  isStep3Valid(): boolean {
    const controls = ['livestockTypes', 'totalAnimals'];
    return controls.every(control => this.farmerForm.get(control)?.valid);
  }

  markCurrentStepAsTouched() {
    let controls: string[] = [];
    
    switch (this.currentStep) {
      case 1:
        controls = ['name', 'surname', 'email', 'contact', 'nationalId', 'address'];
        break;
      case 2:
        controls = ['farmName', 'farmLocation', 'farmSize', 'farmType', 'yearsFarming'];
        break;
      case 3:
        controls = ['livestockTypes', 'totalAnimals'];
        break;
    }

    controls.forEach(control => {
      this.farmerForm.get(control)?.markAsTouched();
    });
  }

  // Livestock Types Management
  toggleLivestockType(type: string) {
    const currentTypes = this.farmerForm.get('livestockTypes')?.value || [];
    const index = currentTypes.indexOf(type);

    if (index > -1) {
      currentTypes.splice(index, 1);
    } else {
      currentTypes.push(type);
    }

    this.farmerForm.get('livestockTypes')?.setValue(currentTypes);
  }

  isLivestockTypeSelected(type: string): boolean {
    const currentTypes = this.farmerForm.get('livestockTypes')?.value || [];
    return currentTypes.includes(type);
  }

  // Form Submission
  async addFarmer() {
    if (this.farmerForm.invalid) {
      this.markAllFieldsAsTouched();
      this.showToast('Please fix all validation errors before submitting', 'warning');
      return;
    }

    this.isLoading = true;
    const loading = await this.loadingController.create({
      message: 'Adding farmer to system...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const formData = this.farmerForm.value;
      const adminUser = this.auth.currentUser;

      if (!adminUser) {
        throw new Error('Admin not authenticated');
      }

      // Generate a temporary password
      const temporaryPassword = this.generateTemporaryPassword();
      
      // 1. Create user in Firebase Authentication
      const userCredential = await createUserWithEmailAndPassword(
        this.auth, 
        formData.email, 
        temporaryPassword
      );
      const user = userCredential.user;
      const farmerUid = user.uid;

      // 2. Prepare farmer data for Firestore
      const farmerData: FarmerData = {
        // Personal Information
        name: formData.name,
        surname: formData.surname,
        email: formData.email,
        contact: formData.contact,
        address: formData.address,
        nationalId: formData.nationalId,
        
        // Farm Information
        farmName: formData.farmName,
        farmLocation: formData.farmLocation,
        farmSize: formData.farmSize,
        farmType: formData.farmType,
        yearsFarming: formData.yearsFarming,
        
        // Livestock Information
        livestockTypes: formData.livestockTypes,
        totalAnimals: formData.totalAnimals,
        
        // System Information
        role: 'farmer',
        status: 'active',
        createdAt: new Date().toISOString(),
        createdBy: adminUser.uid
      };

      // 3. Store farmer data in 'users' collection
      const userDocRef = doc(this.firestore, 'users', farmerUid);
      await setDoc(userDocRef, farmerData);

      // 4. Create initial document in 'animals' subcollection
      const animalsCollectionRef = collection(this.firestore, `users/${farmerUid}/animals`);
      await addDoc(animalsCollectionRef, {
        initialized: true,
        createdAt: new Date().toISOString(),
        totalAnimals: 0,
        lastUpdated: new Date().toISOString()
      });

      // 5. Create farm record in 'farms' collection
      const farmsCollectionRef = collection(this.firestore, 'farms');
      await addDoc(farmsCollectionRef, {
        farmName: formData.farmName,
        farmLocation: formData.farmLocation,
        farmSize: formData.farmSize,
        farmType: formData.farmType,
        ownerId: farmerUid,
        ownerName: `${formData.name} ${formData.surname}`,
        livestockTypes: formData.livestockTypes,
        totalAnimals: formData.totalAnimals,
        status: 'active',
        createdAt: new Date().toISOString(),
        createdBy: adminUser.uid
      });

      // 6. Show success message with credentials
      await this.showSuccessAlert(formData.email, temporaryPassword);

      // 7. Reset form and go back to dashboard
      this.farmerForm.reset();
      this.currentStep = 1;
      
      // Optional: Navigate back to admin dashboard
      setTimeout(() => {
        this.router.navigate(['/admin-dashboard']);
      }, 2000);

    } catch (error: any) {
      console.error('Error adding farmer:', error);
      this.handleAddFarmerError(error);
    } finally {
      this.isLoading = false;
      loading.dismiss();
    }
  }

  private generateTemporaryPassword(): string {
    const length = 12;
    const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
    let password = '';
    
    // Ensure at least one uppercase, one lowercase, one number, and one special character
    password += 'A'; // Uppercase
    password += 'b'; // Lowercase
    password += '1'; // Number
    password += '!'; // Special character
    
    // Fill the rest randomly
    for (let i = 4; i < length; i++) {
      password += charset.charAt(Math.floor(Math.random() * charset.length));
    }
    
    // Shuffle the password
    return password.split('').sort(() => 0.5 - Math.random()).join('');
  }

  private async showSuccessAlert(email: string, password: string) {
    const alert = await this.alertController.create({
      header: 'Farmer Added Successfully!',
      message: `
        <div class="success-message">
          <p><strong>Farmer has been successfully added to the system.</strong></p>
          <p><strong>Login Credentials:</strong></p>
          <p><strong>Email:</strong> ${email}</p>
          <p><strong>Temporary Password:</strong> ${password}</p>
          <p class="warning-text">Please provide these credentials to the farmer and advise them to change their password upon first login.</p>
        </div>
      `,
      buttons: [
        {
          text: 'Copy Credentials',
          handler: () => {
            this.copyCredentialsToClipboard(email, password);
          }
        },
        {
          text: 'OK',
          role: 'confirm'
        }
      ]
    });

    await alert.present();
  }

  private copyCredentialsToClipboard(email: string, password: string) {
    const credentials = `Email: ${email}\nTemporary Password: ${password}`;
    navigator.clipboard.writeText(credentials).then(() => {
      this.showToast('Credentials copied to clipboard!', 'success');
    }).catch(() => {
      this.showToast('Failed to copy credentials', 'warning');
    });
  }

  private handleAddFarmerError(error: any) {
    let errorMessage = 'Failed to add farmer. Please try again.';

    switch (error.code) {
      case 'auth/email-already-in-use':
        errorMessage = 'This email is already registered. Please use a different email address.';
        break;
      case 'auth/invalid-email':
        errorMessage = 'The email address is invalid. Please check and try again.';
        break;
      case 'auth/operation-not-allowed':
        errorMessage = 'Email/password accounts are not enabled. Please contact support.';
        break;
      case 'auth/weak-password':
        errorMessage = 'The password is too weak. Please try again.';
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

  private markAllFieldsAsTouched() {
    Object.keys(this.farmerForm.controls).forEach(key => {
      const control = this.farmerForm.get(key);
      control?.markAsTouched();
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

  // Field getters for easy access in template
  get name() { return this.farmerForm.get('name'); }
  get surname() { return this.farmerForm.get('surname'); }
  get email() { return this.farmerForm.get('email'); }
  get contact() { return this.farmerForm.get('contact'); }
  get nationalId() { return this.farmerForm.get('nationalId'); }
  get address() { return this.farmerForm.get('address'); }
  get farmName() { return this.farmerForm.get('farmName'); }
  get farmLocation() { return this.farmerForm.get('farmLocation'); }
  get farmSize() { return this.farmerForm.get('farmSize'); }
  get farmType() { return this.farmerForm.get('farmType'); }
  get yearsFarming() { return this.farmerForm.get('yearsFarming'); }
  get livestockTypesControl() { return this.farmerForm.get('livestockTypes'); }
  get totalAnimals() { return this.farmerForm.get('totalAnimals'); }

  // Progress calculation
  get progressPercentage(): number {
    return (this.currentStep / this.totalSteps) * 100;
  }
}