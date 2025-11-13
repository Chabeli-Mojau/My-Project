import { NgModule } from '@angular/core';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';


const routes: Routes = [
  {
    path: 'home',
    loadChildren: () => import('./home/home.module').then( m => m.HomePageModule)
  },
  {
    path: '',
    redirectTo: 'home',
    pathMatch: 'full'
  },
  {
    path: 'registration',
    loadChildren: () => import('./registration/registration.module').then( m => m.RegistrationPageModule)
  },
  {
    path: 'login',
    loadChildren: () => import('./login/login.module').then( m => m.LoginPageModule)
  },
   {
    path: 'farmer-dashboard',
    loadChildren: () => import('./farmer-dashboard/farmer-dashboard.module').then( m => m.FarmerDashboardPageModule)
  },
  
  {
    path: 'add-animals',
    loadChildren: () => import('./add-animals/add-animals.module').then( m => m.AddAnimalsPageModule)
  },
  {
    path: 'admin-dashboard',
    loadChildren: () => import('./admin-dashboard/admin-dashboard.module').then( m => m.AdminDashboardPageModule)
  },
  {
    path: 'menu',
    loadChildren: () => import('./menu/menu.module').then( m => m.MenuPageModule)
  },
  
  {
    path: 'veterinarian-dashboard',
    loadChildren: () => import('./veterinarian-dashboard/veterinarian-dashboard.module').then( m => m.VeterinarianDashboardPageModule)
  },
  {
    path: 'admin-reports',
    loadChildren: () => import('./admin-reports/admin-reports.module').then( m => m.AdminReportsPageModule)
  },
  {
    path: 'farmer-livestock',
    loadChildren: () => import('./farmer-livestock/farmer-livestock.module').then( m => m.FarmerLivestockPageModule)
  },
  {
    path: 'farmer-reports',
    loadChildren: () => import('./farmer-reports/farmer-reports.module').then( m => m.FarmerReportsPageModule)
  },
  {
    path: 'profile',
    loadChildren: () => import('./profile/profile.module').then( m => m.ProfilePageModule)
  },
  {
    path: 'settings',
    loadChildren: () => import('./settings/settings.module').then( m => m.SettingsPageModule)
  },
  {
    path: 'admin-profile',
    loadChildren: () => import('./admin-profile/admin-profile.module').then( m => m.AdminProfilePageModule)
  },
  {
    path: 'add-farmer',
    loadChildren: () => import('./add-farmer/add-farmer.module').then( m => m.AddFarmerPageModule)
  },
  {
    path: 'system-settings',
    loadChildren: () => import('./system-settings/system-settings.module').then( m => m.SystemSettingsPageModule)
  },
  {
    path: 'livestock-management',
    loadChildren: () => import('./livestock-management/livestock-management.module').then( m => m.LivestockManagementPageModule)
  },
  {
    path: 'farmers-management',
    loadChildren: () => import('./farmers-management/farmers-management.module').then( m => m.FarmersManagementPageModule)
  },
  {
    path: 'health-analytics',
    loadChildren: () => import('./health-analytics/health-analytics.module').then( m => m.HealthAnalyticsPageModule)
  },
  {
    path: 'market-insights',
    loadChildren: () => import('./market-insights/market-insights.module').then( m => m.MarketInsightsPageModule)
  },
  {
    path: 'breeding-programs',
    loadChildren: () => import('./breeding-programs/breeding-programs.module').then( m => m.BreedingProgramsPageModule)
  },
  {
    path: 'system-logs',
    loadChildren: () => import('./system-logs/system-logs.module').then( m => m.SystemLogsPageModule)
  },
  {
    path: 'user-management',
    loadChildren: () => import('./user-management/user-management.module').then( m => m.UserManagementPageModule)
  },
  {
    path: 'veterinarian-profile',
    loadChildren: () => import('./veterinarian-profile/veterinarian-profile.module').then( m => m.VeterinarianProfilePageModule)
  },
  {
    path: 'feeding-schedule',
    loadChildren: () => import('./feeding-schedule/feeding-schedule.module').then( m => m.FeedingSchedulePageModule)
  },
  {
    path: 'breeding-cycle',
    loadChildren: () => import('./breeding-cycle/breeding-cycle.module').then( m => m.BreedingCyclePageModule)
  },
  {
    path: 'market-access',
    loadChildren: () => import('./market-access/market-access.module').then( m => m.MarketAccessPageModule)
  },
  {
    path: 'health-records',
    loadChildren: () => import('./health-records/health-records.module').then( m => m.HealthRecordsPageModule)
  },
 
  {
    path: 'farmer-appointments',
    loadChildren: () => import('./farmer-appointments/farmer-appointments.module').then( m => m.FarmerAppointmentsPageModule)
  },
  {
    path: 'veterinarians-management',
    loadChildren: () => import('./veterinarians-management/veterinarians-management.module').then( m => m.VeterinariansManagementPageModule)
  },
  {
    path: 'notifications-management',
    loadChildren: () => import('./notifications-management/notifications-management.module').then( m => m.NotificationsManagementPageModule)
  },
  {
    path: 'farmer-notifications',
    loadChildren: () => import('./farmer-notifications/farmer-notifications.module').then( m => m.FarmerNotificationsPageModule)
  },
  {
    path: 'vet-appointments',
    loadChildren: () => import('./vet-appointments/vet-appointments.module').then( m => m.VetAppointmentsPageModule)
  },
  {
    path: 'vet-calender',
    loadChildren: () => import('./vet-calender/vet-calender.module').then( m => m.VetCalenderPageModule)
  },
  
 
];

@NgModule({
  imports: [
    RouterModule.forRoot(routes, { preloadingStrategy: PreloadAllModules })
  ],
  exports: [RouterModule]
})
export class AppRoutingModule { }
