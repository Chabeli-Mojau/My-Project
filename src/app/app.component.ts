import { Component, OnInit } from '@angular/core';
import { Platform } from '@ionic/angular';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  standalone: false,
})
export class AppComponent implements OnInit {
  constructor(private platform: Platform) {}

  ngOnInit() {
    // Force light mode
    document.body.classList.remove('dark');
    document.body.classList.add('light');
    
    // Prevent system dark mode from affecting the app
    if (this.platform.is('hybrid')) {
      // For mobile devices, ensure light mode
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');
      prefersDark.addEventListener('change', () => {
        document.body.classList.remove('dark');
        document.body.classList.add('light');
      });
    }
  }
}
