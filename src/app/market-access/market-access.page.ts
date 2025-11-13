import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { AlertController, LoadingController, ToastController } from '@ionic/angular';
import { Router } from '@angular/router';
import { Firestore, collection, collectionData, query, where, addDoc, doc, updateDoc, deleteDoc, orderBy } from '@angular/fire/firestore';
import { Auth, authState } from '@angular/fire/auth';
import { Observable, Subscription, firstValueFrom } from 'rxjs';

interface MarketListing {
  id?: string;
  title: string;
  description: string;
  animalType: string;
  breed: string;
  age: number;
  weight: number;
  price: number;
  location: string;
  contactInfo: string;
  images: string[];
  sellerId: string;
  sellerName: string;
  createdAt: Date;
  status: 'active' | 'sold' | 'expired';
  category: 'cattle' | 'sheep' | 'goats' | 'poultry' | 'pigs' | 'other';
  views: number;
  inquiries: number;
}

interface User {
  uid: string;
  name: string;
  surname: string;
  phone: string;
  location: string;
}

@Component({
  selector: 'app-market-access',
  templateUrl: './market-access.page.html',
  styleUrls: ['./market-access.page.scss'],
  standalone: false
})
export class MarketAccessPage implements OnInit, OnDestroy {
  private firestore = inject(Firestore);
  private auth = inject(Auth);

  // Data
  marketListings: MarketListing[] = [];
  myListings: MarketListing[] = [];
  filteredListings: MarketListing[] = [];
  currentUser: User | null = null;
  currentUserId: string = '';

  // UI State
  selectedTab: 'browse' | 'my-listings' | 'create' = 'browse';
  isCreatingListing = false;
  loading = true;

  // Search and Filter
  searchTerm: string = '';
  selectedCategory: string = 'all';
  selectedStatus: string = 'active';
  priceRange: { lower: number; upper: number } = { lower: 0, upper: 10000 };
  locationFilter: string = '';

  // New Listing Form
  newListing: Partial<MarketListing> = {
    status: 'active',
    category: 'cattle',
    images: [],
    views: 0,
    inquiries: 0
  };

  // Categories
  categories = [
    { value: 'all', label: 'All Categories', icon: 'grid' },
    { value: 'cattle', label: 'Cattle', icon: 'paw' },
    { value: 'sheep', label: 'Sheep', icon: 'paw' },
    { value: 'goats', label: 'Goats', icon: 'paw' },
    { value: 'poultry', label: 'Poultry', icon: 'egg' },
    { value: 'pigs', label: 'Pigs', icon: 'paw' },
    { value: 'other', label: 'Other', icon: 'help' }
  ];

  // Animal types for form
  animalTypes = [
    { value: 'cattle', label: 'Cattle' },
    { value: 'sheep', label: 'Sheep' },
    { value: 'goats', label: 'Goats' },
    { value: 'poultry', label: 'Poultry' },
    { value: 'pigs', label: 'Pigs' },
    { value: 'other', label: 'Other' }
  ];

  private subscriptions: Subscription = new Subscription();

  constructor(
    private alertController: AlertController,
    private loadingController: LoadingController,
    private toastController: ToastController,
    private router: Router
  ) {}

  async ngOnInit() {
    await this.initializeUser();
    this.loadMarketData();
  }

  async initializeUser() {
    try {
      const user = await firstValueFrom(authState(this.auth));
      if (user) {
        this.currentUserId = user.uid;
        // Load user details
        const usersCollection = collection(this.firestore, 'users');
        const userQuery = query(usersCollection, where('uid', '==', this.currentUserId));
        const userData = await firstValueFrom(collectionData(userQuery));
        
        if (userData.length > 0) {
          this.currentUser = userData[0] as User;
          // Pre-fill contact info for new listings
          this.newListing.contactInfo = this.currentUser.phone || '';
          this.newListing.location = this.currentUser.location || '';
        }
      } else {
        this.router.navigate(['/login']);
      }
    } catch (error) {
      console.error('Error initializing user:', error);
    }
  }

  loadMarketData() {
    if (!this.currentUserId) return;

    // Load all active market listings
    const marketCollection = collection(this.firestore, 'marketListings');
    const marketQuery = query(
      marketCollection, 
      where('status', '==', 'active'),
      orderBy('createdAt', 'desc')
    );
    
    const market$ = collectionData(marketQuery, { idField: 'id' }) as Observable<MarketListing[]>;

    // Load user's listings
    const myListingsQuery = query(
      marketCollection, 
      where('sellerId', '==', this.currentUserId),
      orderBy('createdAt', 'desc')
    );
    
    const myListings$ = collectionData(myListingsQuery, { idField: 'id' }) as Observable<MarketListing[]>;

    const marketSub = market$.subscribe(listings => {
      this.marketListings = listings.map(listing => ({
        ...listing,
        createdAt: this.toDate(listing.createdAt)
      }));
      this.filterListings();
      this.loading = false;
    });

    const myListingsSub = myListings$.subscribe(listings => {
      this.myListings = listings.map(listing => ({
        ...listing,
        createdAt: this.toDate(listing.createdAt)
      }));
    });

    this.subscriptions.add(marketSub);
    this.subscriptions.add(myListingsSub);
  }

  toDate(value: any): Date {
    if (value instanceof Date) return value;
    if (value?.toDate) return value.toDate();
    if (typeof value === 'string') return new Date(value);
    return new Date();
  }

  filterListings() {
    this.filteredListings = this.marketListings.filter(listing => {
      // Category filter
      const matchesCategory = this.selectedCategory === 'all' || listing.category === this.selectedCategory;
      
      // Search term filter
      const matchesSearch = !this.searchTerm || 
        listing.title.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        listing.description.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        listing.breed.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        listing.animalType.toLowerCase().includes(this.searchTerm.toLowerCase());

      // Price range filter
      const matchesPrice = listing.price >= this.priceRange.lower && listing.price <= this.priceRange.upper;

      // Location filter
      const matchesLocation = !this.locationFilter || 
        listing.location.toLowerCase().includes(this.locationFilter.toLowerCase());

      return matchesCategory && matchesSearch && matchesPrice && matchesLocation;
    });
  }

  // Browse Listings Methods
  viewListingDetails(listing: MarketListing) {
    this.presentListingDetails(listing);
  }

  async contactSeller(listing: MarketListing) {
    const alert = await this.alertController.create({
      header: `Contact ${listing.sellerName}`,
      message: `
        <p><strong>Phone:</strong> ${listing.contactInfo}</p>
        <p><strong>Location:</strong> ${listing.location}</p>
        <p><strong>Animal:</strong> ${listing.animalType} - ${listing.breed}</p>
        <p><strong>Price:</strong> M ${listing.price.toLocaleString()}</p>
      `,
      buttons: [
        {
          text: 'Call',
          handler: () => {
            window.open(`tel:${listing.contactInfo}`, '_system');
          }
        },
        {
          text: 'OK',
          role: 'cancel'
        }
      ]
    });

    await alert.present();

    // Track inquiry
    await this.trackInquiry(listing.id!);
  }

  async trackInquiry(listingId: string) {
    try {
      const listingDoc = doc(this.firestore, 'marketListings', listingId);
      await updateDoc(listingDoc, {
        inquiries: (this.marketListings.find(l => l.id === listingId)?.inquiries || 0) + 1
      });
    } catch (error) {
      console.error('Error tracking inquiry:', error);
    }
  }

  async trackView(listingId: string) {
    try {
      const listingDoc = doc(this.firestore, 'marketListings', listingId);
      await updateDoc(listingDoc, {
        views: (this.marketListings.find(l => l.id === listingId)?.views || 0) + 1
      });
    } catch (error) {
      console.error('Error tracking view:', error);
    }
  }

  // My Listings Methods
  async editListing(listing: MarketListing) {
    this.newListing = { ...listing };
    this.selectedTab = 'create';
  }

  async markAsSold(listingId: string) {
    const loading = await this.loadingController.create({
      message: 'Updating listing...'
    });
    await loading.present();

    try {
      const listingDoc = doc(this.firestore, 'marketListings', listingId);
      await updateDoc(listingDoc, { status: 'sold' });
      
      this.showToast('Listing marked as sold!', 'success');
      this.loadMarketData();
    } catch (error) {
      console.error('Error marking as sold:', error);
      this.showToast('Failed to update listing', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  async deleteListing(listingId: string) {
    const alert = await this.alertController.create({
      header: 'Confirm Delete',
      message: 'Are you sure you want to delete this listing? This action cannot be undone.',
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Delete',
          role: 'destructive',
          handler: async () => {
            const loading = await this.loadingController.create({
              message: 'Deleting listing...'
            });
            await loading.present();

            try {
              const listingDoc = doc(this.firestore, 'marketListings', listingId);
              await deleteDoc(listingDoc);
              
              this.showToast('Listing deleted successfully!', 'success');
              this.loadMarketData();
            } catch (error) {
              console.error('Error deleting listing:', error);
              this.showToast('Failed to delete listing', 'danger');
            } finally {
              loading.dismiss();
            }
          }
        }
      ]
    });

    await alert.present();
  }

  // Create Listing Methods
  async createListing() {
    if (!this.validateListing()) {
      return;
    }

    const loading = await this.loadingController.create({
      message: 'Creating your listing...'
    });
    await loading.present();

    try {
      const listing: MarketListing = {
        title: this.newListing.title!,
        description: this.newListing.description!,
        animalType: this.newListing.animalType!,
        breed: this.newListing.breed!,
        age: this.newListing.age!,
        weight: this.newListing.weight!,
        price: this.newListing.price!,
        location: this.newListing.location!,
        contactInfo: this.newListing.contactInfo!,
        images: this.newListing.images || [],
        sellerId: this.currentUserId,
        sellerName: this.currentUser ? `${this.currentUser.name} ${this.currentUser.surname}` : 'Unknown Seller',
        createdAt: new Date(),
        status: 'active',
        category: this.newListing.category!,
        views: 0,
        inquiries: 0
      };

      const marketCollection = collection(this.firestore, 'marketListings');
      await addDoc(marketCollection, listing);

      this.showToast('Listing created successfully!', 'success');
      this.resetForm();
      this.selectedTab = 'my-listings';
      this.loadMarketData();

    } catch (error) {
      console.error('Error creating listing:', error);
      this.showToast('Failed to create listing. Please try again.', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  validateListing(): boolean {
    if (!this.newListing.title?.trim()) {
      this.showToast('Please enter a title for your listing', 'warning');
      return false;
    }
    if (!this.newListing.description?.trim()) {
      this.showToast('Please enter a description', 'warning');
      return false;
    }
    if (!this.newListing.animalType) {
      this.showToast('Please select animal type', 'warning');
      return false;
    }
    if (!this.newListing.breed?.trim()) {
      this.showToast('Please enter breed', 'warning');
      return false;
    }
    if (!this.newListing.price || this.newListing.price <= 0) {
      this.showToast('Please enter a valid price', 'warning');
      return false;
    }
    if (!this.newListing.location?.trim()) {
      this.showToast('Please enter location', 'warning');
      return false;
    }
    if (!this.newListing.contactInfo?.trim()) {
      this.showToast('Please enter contact information', 'warning');
      return false;
    }
    return true;
  }

  resetForm() {
    this.newListing = {
      status: 'active',
      category: 'cattle',
      images: [],
      views: 0,
      inquiries: 0,
      contactInfo: this.currentUser?.phone || '',
      location: this.currentUser?.location || ''
    };
  }

  // Helper Methods
  getCategoryIcon(category: string): string {
    const iconMap: { [key: string]: string } = {
      'cattle': 'paw',
      'sheep': 'paw',
      'goats': 'paw',
      'poultry': 'egg',
      'pigs': 'paw',
      'other': 'help'
    };
    return iconMap[category] || 'help';
  }

  getStatusColor(status: string): string {
    const colorMap: { [key: string]: string } = {
      'active': 'success',
      'sold': 'primary',
      'expired': 'medium'
    };
    return colorMap[status] || 'medium';
  }

  formatPrice(price: number): string {
    return `M ${price.toLocaleString('en-US')}`;
  }

  getDaysAgo(date: Date): string {
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    return `${Math.floor(diffDays / 30)} months ago`;
  }

  async presentListingDetails(listing: MarketListing) {
    await this.trackView(listing.id!);

    const alert = await this.alertController.create({
      header: listing.title,
      message: `
        <div class="listing-details">
          <p><strong>Description:</strong> ${listing.description}</p>
          <p><strong>Type:</strong> ${listing.animalType}</p>
          <p><strong>Breed:</strong> ${listing.breed}</p>
          <p><strong>Age:</strong> ${listing.age} months</p>
          <p><strong>Weight:</strong> ${listing.weight} kg</p>
          <p><strong>Price:</strong> ${this.formatPrice(listing.price)}</p>
          <p><strong>Location:</strong> ${listing.location}</p>
          <p><strong>Seller:</strong> ${listing.sellerName}</p>
          <p><strong>Contact:</strong> ${listing.contactInfo}</p>
          <p><strong>Listed:</strong> ${this.getDaysAgo(listing.createdAt)}</p>
          <p><strong>Views:</strong> ${listing.views} • <strong>Inquiries:</strong> ${listing.inquiries}</p>
        </div>
      `,
      buttons: [
        {
          text: 'Contact Seller',
          handler: () => {
            this.contactSeller(listing);
          }
        },
        {
          text: 'Close',
          role: 'cancel'
        }
      ]
    });

    await alert.present();
  }

  // UI Handlers
  onTabChange(event: any) {
    this.selectedTab = event.detail.value;
    if (this.selectedTab === 'browse') {
      this.filterListings();
    }
  }

  onSearchChange(event: any) {
    this.searchTerm = event.detail.value;
    this.filterListings();
  }

  onCategoryChange(event: any) {
    this.selectedCategory = event.detail.value;
    this.filterListings();
  }

  onPriceRangeChange(event: any) {
    this.priceRange = event.detail.value;
    this.filterListings();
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

  refreshData() {
    this.loading = true;
    this.loadMarketData();
    this.showToast('Market data refreshed', 'success');
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe();
  }
}