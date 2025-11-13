import { TestBed } from '@angular/core/testing';
import { IonicAuth } from './ionic-auth';
import { AngularFireModule } from '@angular/fire/compat';
import { AngularFireAuthModule } from '@angular/fire/compat/auth';
import { AngularFirestoreModule } from '@angular/fire/compat/firestore';
import { environment } from '../environments/environment';  

describe('IonicAuth', () => {
  let service: IonicAuth;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [
        AngularFireModule.initializeApp(environment.firebaseConfig),
        AngularFireAuthModule,
        AngularFirestoreModule
      ],
      providers: [IonicAuth]
    });
    service = TestBed.inject(IonicAuth);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
