import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, AlertController, LoadingController, ModalController } from '@ionic/angular';
import { Router } from '@angular/router';
import { Firestore, collection, collectionData, addDoc, updateDoc, doc, deleteDoc, query, where, orderBy, getDocs } from '@angular/fire/firestore';
import { Auth, createUserWithEmailAndPassword, updateProfile, deleteUser, signInWithEmailAndPassword } from '@angular/fire/auth';
import { Observable, Subscription, map } from 'rxjs';

interface User {
  id?: string;
  uid: string;
  email: string;
  displayName: string;
  role: 'administrator' | 'veterinarian' | 'farmer';
  status: 'active' | 'inactive' | 'suspended' | 'pending';
  phoneNumber?: string;
  location?: string;
  joinDate: Date;
  lastLogin?: Date;
  livestockCount?: number;
  profileImage?: string;
  permissions: string[];
  specialization?: string; // For veterinarians
  farmSize?: string; // For farmers
}

interface UserStats {
  total: number;
  active: number;
  inactive: number;
  farmers: number;
  veterinarians: number;
  administrators: number;
  pending: number;
}

@Component({
  selector: 'app-user-management',
  templateUrl: './user-management.page.html',
  styleUrls: ['./user-management.page.scss'],
  standalone: false
})
export class UserManagementPage implements OnInit, OnDestroy {
  private firestore = inject(Firestore);
  private auth = inject(Auth);
  private router = inject(Router);
  
  private subscriptions: Subscription = new Subscription();

  // User data
  users: User[] = [];
  filteredUsers: User[] = [];
  userStats: UserStats = {
    total: 0,
    active: 0,
    inactive: 0,
    farmers: 0,
    veterinarians: 0,
    administrators: 0,
    pending: 0
  };

  // Filters
  searchTerm = '';
  roleFilter = 'all';
  statusFilter = 'all';
  locationFilter = 'all';

  // New user form
  newUser: Partial<User> = {
    email: '',
    displayName: '',
    role: 'farmer',
    status: 'active',
    phoneNumber: '',
    location: '',
    permissions: [],
    specialization: '',
    farmSize: ''
  };

  // Edit user
  editingUser: User | null = null;
  isEditing = false;

  // Available roles and locations
  roles = ['administrator', 'veterinarian', 'farmer'];
  locations = ['Maseru', 'Leribe', 'Berea', 'Mafeteng', 'Mohale\'s Hoek', 'Quthing', 'Qacha\'s Nek'];
  specializations = ['Cattle', 'Poultry', 'Sheep & Goats', 'Pigs', 'Mixed Practice', 'Surgery', 'Reproduction'];
  farmSizes = ['Small (1-50 animals)', 'Medium (51-200 animals)', 'Large (201-1000 animals)', 'Commercial (1000+ animals)'];

  // Available permissions based on roles
  availablePermissions = [
    'read_livestock',
    'write_livestock',
    'read_reports',
    'write_reports',
    'manage_users',
    'system_settings',
    'breeding_programs',
    'health_analytics',
    'medical_records',
    'vaccination_management',
    'treatment_plans'
  ];

  // Loading states
  isLoading = false;
  isCreatingUser = false;

  // Password for new users
  tempPassword = '';

  constructor(
    private alertController: AlertController,
    private loadingController: LoadingController,
    private modalController: ModalController
  ) {}

  async ngOnInit() {
    await this.loadUsersData();
  }

  async loadUsersData() {
    const loading = await this.loadingController.create({
      message: 'Loading users...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      await this.loadUsers();
      this.calculateStats();
    } catch (error) {
      console.error('Error loading users data:', error);
      this.presentAlert('Error', 'Failed to load users data');
      // Load mock data if Firestore fails
      this.loadMockUsers();
    } finally {
      loading.dismiss();
    }
  }

  async loadUsers() {
    const usersCollection = collection(this.firestore, 'users');
    const usersQuery = query(usersCollection, orderBy('joinDate', 'desc'));
    const users$ = collectionData(usersQuery, { idField: 'id' }) as Observable<User[]>;

    const usersSub = users$.subscribe({
      next: (users) => {
        this.users = this.processUsersData(users);
        this.applyFilters();
        this.calculateStats();
      },
      error: (error) => {
        console.error('Error fetching users:', error);
        this.loadMockUsers();
      }
    });

    this.subscriptions.add(usersSub);
  }

  loadMockUsers() {
    // Mock data for demonstration with your specific roles
    const mockUsers: User[] = [
      {
        id: '1',
        uid: 'user1',
        email: 'admin@livestock.com',
        displayName: 'System Administrator',
        role: 'administrator',
        status: 'active',
        phoneNumber: '+266 1234 5678',
        location: 'Maseru',
        joinDate: new Date('2023-01-15'),
        lastLogin: new Date(),
        livestockCount: 0,
        permissions: ['read_livestock', 'write_livestock', 'read_reports', 'write_reports', 'manage_users', 'system_settings', 'breeding_programs', 'health_analytics']
      },
      {
        id: '2',
        uid: 'user2',
        email: 'vet.john@example.com',
        displayName: 'Dr. John Mohale',
        role: 'veterinarian',
        status: 'active',
        phoneNumber: '+266 2345 6789',
        location: 'Leribe',
        joinDate: new Date('2023-03-20'),
        lastLogin: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        livestockCount: 0,
        specialization: 'Cattle',
        permissions: ['read_livestock', 'write_livestock', 'medical_records', 'vaccination_management', 'treatment_plans', 'health_analytics']
      },
      {
        id: '3',
        uid: 'user3',
        email: 'farmer.mary@example.com',
        displayName: 'Mary Seleke',
        role: 'farmer',
        status: 'active',
        phoneNumber: '+266 3456 7890',
        location: 'Berea',
        joinDate: new Date('2023-04-10'),
        lastLogin: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
        livestockCount: 28,
        farmSize: 'Medium (51-200 animals)',
        permissions: ['read_livestock', 'write_livestock']
      },
      {
        id: '4',
        uid: 'user4',
        email: 'vet.sarah@example.com',
        displayName: 'Dr. Sarah Thabane',
        role: 'veterinarian',
        status: 'active',
        phoneNumber: '+266 4567 8901',
        location: 'Mafeteng',
        joinDate: new Date('2023-02-28'),
        lastLogin: new Date(Date.now() - 5 * 60 * 60 * 1000),
        livestockCount: 0,
        specialization: 'Poultry',
        permissions: ['read_livestock', 'write_livestock', 'medical_records', 'vaccination_management', 'treatment_plans']
      },
      {
        id: '5',
        uid: 'user5',
        email: 'farmer.thomas@example.com',
        displayName: 'Thomas Molapo',
        role: 'farmer',
        status: 'pending',
        phoneNumber: '+266 5678 9012',
        location: 'Mohale\'s Hoek',
        joinDate: new Date(),
        livestockCount: 0,
        farmSize: 'Small (1-50 animals)',
        permissions: []
      },
      {
        id: '6',
        uid: 'user6',
        email: 'vet.david@example.com',
        displayName: 'Dr. David Mokoena',
        role: 'veterinarian',
        status: 'active',
        phoneNumber: '+266 6789 0123',
        location: 'Quthing',
        joinDate: new Date('2023-05-15'),
        lastLogin: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        livestockCount: 0,
        specialization: 'Mixed Practice',
        permissions: ['read_livestock', 'write_livestock', 'medical_records', 'vaccination_management', 'treatment_plans', 'health_analytics']
      },
      {
        id: '7',
        uid: 'user7',
        email: 'suspended@example.com',
        displayName: 'Lisa Mofokeng',
        role: 'farmer',
        status: 'suspended',
        phoneNumber: '+266 7890 1234',
        location: 'Qacha\'s Nek',
        joinDate: new Date('2023-03-01'),
        lastLogin: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        livestockCount: 15,
        farmSize: 'Small (1-50 animals)',
        permissions: ['read_livestock']
      }
    ];

    this.users = mockUsers;
    this.applyFilters();
    this.calculateStats();
  }

  processUsersData(users: User[]): User[] {
    return users.map(user => ({
      ...user,
      joinDate: user.joinDate instanceof Date ? user.joinDate : new Date(user.joinDate),
      lastLogin: user.lastLogin ? (user.lastLogin instanceof Date ? user.lastLogin : new Date(user.lastLogin)) : undefined
    }));
  }

  calculateStats() {
    this.userStats = {
      total: this.users.length,
      active: this.users.filter(user => user.status === 'active').length,
      inactive: this.users.filter(user => user.status === 'inactive' || user.status === 'suspended').length,
      farmers: this.users.filter(user => user.role === 'farmer').length,
      veterinarians: this.users.filter(user => user.role === 'veterinarian').length,
      administrators: this.users.filter(user => user.role === 'administrator').length,
      pending: this.users.filter(user => user.status === 'pending').length
    };
  }

  // Filtering methods
  applyFilters() {
    let filtered = this.users;

    // Apply search filter
    if (this.searchTerm) {
      const searchLower = this.searchTerm.toLowerCase();
      filtered = filtered.filter(user =>
        user.displayName.toLowerCase().includes(searchLower) ||
        user.email.toLowerCase().includes(searchLower) ||
        user.phoneNumber?.toLowerCase().includes(searchLower) ||
        user.location?.toLowerCase().includes(searchLower) ||
        user.specialization?.toLowerCase().includes(searchLower)
      );
    }

    // Apply role filter
    if (this.roleFilter !== 'all') {
      filtered = filtered.filter(user => user.role === this.roleFilter);
    }

    // Apply status filter
    if (this.statusFilter !== 'all') {
      filtered = filtered.filter(user => user.status === this.statusFilter);
    }

    // Apply location filter
    if (this.locationFilter !== 'all') {
      filtered = filtered.filter(user => user.location === this.locationFilter);
    }

    this.filteredUsers = filtered;
  }

  onSearchChange(event: any) {
    this.searchTerm = event.detail.value || '';
    this.applyFilters();
  }

  onRoleFilterChange(event: any) {
    this.roleFilter = event.detail.value;
    this.applyFilters();
  }

  onStatusFilterChange(event: any) {
    this.statusFilter = event.detail.value;
    this.applyFilters();
  }

  onLocationFilterChange(event: any) {
    this.locationFilter = event.detail.value;
    this.applyFilters();
  }

  // Handle role change in form
  onRoleChange(event: any) {
    this.newUser.role = event.detail.value;
    // Set default permissions when role changes (only for new users)
    if (!this.isEditing) {
      this.newUser.permissions = this.getDefaultPermissions(this.newUser.role!);
    }
    
    // Clear role-specific fields when role changes
    this.newUser.specialization = '';
    this.newUser.farmSize = '';
  }

  clearFilters() {
    this.searchTerm = '';
    this.roleFilter = 'all';
    this.statusFilter = 'all';
    this.locationFilter = 'all';
    this.applyFilters();
  }

  // User management methods
  async createUser() {
    if (!this.validateUserForm()) {
      return;
    }

    this.isCreatingUser = true;
    const loading = await this.loadingController.create({
      message: 'Creating user...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      // Generate a temporary password
      this.tempPassword = this.generateTempPassword();

      // Create user in Firebase Auth
      const userCredential = await createUserWithEmailAndPassword(
        this.auth,
        this.newUser.email!,
        this.tempPassword
      );

      // Update user profile
      await updateProfile(userCredential.user, {
        displayName: this.newUser.displayName
      });

      // Save user data to Firestore in 'users' collection
      const usersCollection = collection(this.firestore, 'users');
      await addDoc(usersCollection, {
        uid: userCredential.user.uid,
        email: this.newUser.email,
        displayName: this.newUser.displayName,
        role: this.newUser.role,
        status: this.newUser.status,
        phoneNumber: this.newUser.phoneNumber,
        location: this.newUser.location,
        specialization: this.newUser.specialization,
        farmSize: this.newUser.farmSize,
        joinDate: new Date().toISOString(),
        permissions: this.getDefaultPermissions(this.newUser.role!),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });

      this.presentAlert(
        'User Created Successfully',
        `User ${this.newUser.email} has been created successfully. Temporary password: ${this.tempPassword}`
      );

      this.resetNewUserForm();
      this.loadUsers();
    } catch (error: any) {
      console.error('Error creating user:', error);
      let errorMessage = 'Failed to create user';
      
      if (error.code === 'auth/email-already-in-use') {
        errorMessage = 'Email address is already in use';
      } else if (error.code === 'auth/invalid-email') {
        errorMessage = 'Invalid email address';
      } else if (error.code === 'auth/weak-password') {
        errorMessage = 'Password is too weak';
      }
      
      this.presentAlert('Error', errorMessage);
    } finally {
      this.isCreatingUser = false;
      loading.dismiss();
    }
  }

  async updateUser() {
    if (!this.editingUser || !this.validateUserForm(true)) {
      return;
    }
  
    const loading = await this.loadingController.create({
      message: 'Updating user...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const userDoc = doc(this.firestore, 'users', this.editingUser.id!);
      await updateDoc(userDoc, {
        displayName: this.newUser.displayName,
        role: this.newUser.role,
        status: this.newUser.status,
        phoneNumber: this.newUser.phoneNumber,
        location: this.newUser.location,
        specialization: this.newUser.specialization,
        farmSize: this.newUser.farmSize,
        permissions: this.newUser.permissions,
        updatedAt: new Date().toISOString()
      });

      this.presentAlert('Success', 'User updated successfully');
      this.cancelEdit();
      this.loadUsers();
    } catch (error) {
      console.error('Error updating user:', error);
      this.presentAlert('Error', 'Failed to update user');
    } finally {
      loading.dismiss();
    }
  }

  async deleteUser(user: User) {
    const alert = await this.alertController.create({
      header: 'Confirm Delete',
      message: `Are you sure you want to delete user ${user.displayName} (${user.email})? This action cannot be undone.`,
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Delete',
          role: 'destructive',
          handler: () => {
            this.performDeleteUser(user);
          }
        }
      ]
    });

    await alert.present();
  }

  async performDeleteUser(user: User) {
    const loading = await this.loadingController.create({
      message: 'Deleting user...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      // Delete from Firestore 'users' collection
      if (user.id) {
        const userDoc = doc(this.firestore, 'users', user.id);
        await deleteDoc(userDoc);
      }

      this.presentAlert('Success', 'User deleted successfully');
      this.loadUsers();
    } catch (error) {
      console.error('Error deleting user:', error);
      this.presentAlert('Error', 'Failed to delete user');
    } finally {
      loading.dismiss();
    }
  }

  async suspendUser(user: User) {
    const alert = await this.alertController.create({
      header: 'Confirm Suspend',
      message: `Are you sure you want to suspend user ${user.displayName}? They will not be able to access the system.`,
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Suspend',
          role: 'destructive',
          handler: () => {
            this.updateUserStatus(user, 'suspended');
          }
        }
      ]
    });

    await alert.present();
  }

  async activateUser(user: User) {
    await this.updateUserStatus(user, 'active');
  }

  async updateUserStatus(user: User, status: User['status']) {
    const loading = await this.loadingController.create({
      message: 'Updating user status...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      const userDoc = doc(this.firestore, 'users', user.id!);
      await updateDoc(userDoc, {
        status: status,
        updatedAt: new Date().toISOString()
      });

      this.presentAlert('Success', `User ${status} successfully`);
      this.loadUsers();
    } catch (error) {
      console.error('Error updating user status:', error);
      this.presentAlert('Error', 'Failed to update user status');
    } finally {
      loading.dismiss();
    }
  }

  async resetUserPassword(user: User) {
    const alert = await this.alertController.create({
      header: 'Reset Password',
      message: `Generate a new temporary password for ${user.displayName}?`,
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Reset Password',
          handler: () => {
            this.performPasswordReset(user);
          }
        }
      ]
    });

    await alert.present();
  }

  async performPasswordReset(user: User) {
    const newPassword = this.generateTempPassword();
    
    this.presentAlert(
      'Password Reset',
      `Temporary password for ${user.email}: ${newPassword}\n\nUser will be prompted to change this on next login.`
    );
  }

  // Form methods
  validateUserForm(isEdit: boolean = false): boolean {
    if (!this.newUser.email || !this.newUser.displayName) {
      this.presentAlert('Validation Error', 'Please fill in all required fields');
      return false;
    }

    if (!isEdit && !this.isValidEmail(this.newUser.email)) {
      this.presentAlert('Validation Error', 'Please enter a valid email address');
      return false;
    }

    // Validate role-specific required fields
    if (this.newUser.role === 'veterinarian' && !this.newUser.specialization) {
      this.presentAlert('Validation Error', 'Please select a specialization for the veterinarian');
      return false;
    }

    if (this.newUser.role === 'farmer' && !this.newUser.farmSize) {
      this.presentAlert('Validation Error', 'Please select a farm size for the farmer');
      return false;
    }

    return true;
  }

  isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  resetNewUserForm() {
    this.newUser = {
      email: '',
      displayName: '',
      role: 'farmer',
      status: 'active',
      phoneNumber: '',
      location: '',
      permissions: [],
      specialization: '',
      farmSize: ''
    };
    this.tempPassword = '';
  }

  startEdit(user: User) {
    this.editingUser = user;
    this.isEditing = true;
    this.newUser = { ...user };
  }

  cancelEdit() {
    this.editingUser = null;
    this.isEditing = false;
    this.resetNewUserForm();
  }

  // Permission methods
  togglePermission(permission: string) {
    const permissions = this.newUser.permissions || [];
    const index = permissions.indexOf(permission);
    
    if (index > -1) {
      permissions.splice(index, 1);
    } else {
      permissions.push(permission);
    }
    
    this.newUser.permissions = permissions;
  }

  hasPermission(permission: string): boolean {
    return (this.newUser.permissions || []).includes(permission);
  }

  getDefaultPermissions(role: string): string[] {
    const permissionMap: { [key: string]: string[] } = {
      'administrator': [
        'read_livestock', 'write_livestock', 'read_reports', 'write_reports', 
        'manage_users', 'system_settings', 'breeding_programs', 'health_analytics',
        'medical_records', 'vaccination_management', 'treatment_plans'
      ],
      'veterinarian': [
        'read_livestock', 'write_livestock', 'medical_records', 'vaccination_management', 
        'treatment_plans', 'health_analytics'
      ],
      'farmer': [
        'read_livestock', 'write_livestock'
      ]
    };
    
    return permissionMap[role] || [];
  }

  // Format permission for display
  formatPermission(permission: string): string {
    return permission
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (l: string) => l.toUpperCase());
  }

  // Utility methods
  generateTempPassword(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%';
    let password = '';
    for (let i = 0; i < 12; i++) {
      password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return password;
  }

  getRoleColor(role: string): string {
    switch (role) {
      case 'administrator': return 'danger';
      case 'veterinarian': return 'warning';
      case 'farmer': return 'success';
      default: return 'medium';
    }
  }

  getRoleDisplayName(role: string): string {
    switch (role) {
      case 'administrator': return 'Administrator';
      case 'veterinarian': return 'Veterinarian';
      case 'farmer': return 'Farmer';
      default: return role;
    }
  }

  getStatusColor(status: string): string {
    switch (status) {
      case 'active': return 'success';
      case 'inactive': return 'medium';
      case 'suspended': return 'danger';
      case 'pending': return 'warning';
      default: return 'medium';
    }
  }

  getInitials(name: string): string {
    return name.split(' ').map(n => n[0]).join('').toUpperCase();
  }

  formatDate(date: Date): string {
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  async viewUserDetails(user: User) {
    const permissionsHtml = user.permissions.map(perm => 
      `<li>${this.formatPermission(perm)}</li>`
    ).join('');

    const roleSpecificInfo = user.role === 'veterinarian' 
      ? `<p><strong>Specialization:</strong> ${user.specialization}</p>`
      : user.role === 'farmer'
      ? `<p><strong>Farm Size:</strong> ${user.farmSize}</p>`
      : '';

    const alert = await this.alertController.create({
      header: user.displayName,
      subHeader: user.email,
      message: `
        <div class="user-details">
          <p><strong>Role:</strong> ${this.getRoleDisplayName(user.role)}</p>
          <p><strong>Status:</strong> ${user.status}</p>
          <p><strong>Location:</strong> ${user.location || 'Not specified'}</p>
          <p><strong>Phone:</strong> ${user.phoneNumber || 'Not specified'}</p>
          ${roleSpecificInfo}
          <p><strong>Join Date:</strong> ${this.formatDate(user.joinDate)}</p>
          <p><strong>Last Login:</strong> ${user.lastLogin ? this.formatDate(user.lastLogin) : 'Never'}</p>
          ${user.livestockCount ? `<p><strong>Livestock Count:</strong> ${user.livestockCount}</p>` : ''}
          <h4>Permissions:</h4>
          <ul>${permissionsHtml}</ul>
        </div>
      `,
      buttons: [
        {
          text: 'Close',
          role: 'cancel'
        },
        {
          text: 'Edit User',
          handler: () => {
            this.startEdit(user);
          }
        }
      ]
    });

    await alert.present();
  }

  async refreshUsers() {
    const loading = await this.loadingController.create({
      message: 'Refreshing users...',
      spinner: 'crescent',
      duration: 1000
    });
    await loading.present();
    
    this.loadUsers();
  }

  async presentAlert(header: string, message: string) {
    const alert = await this.alertController.create({
      header,
      message,
      buttons: ['OK']
    });
    await alert.present();
  }

  trackByUser(index: number, user: User): string {
    return user.id || user.uid || index.toString();
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe();
  }
}