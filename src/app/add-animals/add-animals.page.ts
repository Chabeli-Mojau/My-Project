import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ToastController } from '@ionic/angular';
import { auth, db } from '../../firebase-config';
import { addDoc, collection } from 'firebase/firestore';
import { Router } from '@angular/router';

@Component({
  selector: 'app-add-animals',
  templateUrl: './add-animals.page.html',
  styleUrls: ['./add-animals.page.scss'],
  standalone: false
})
export class AddAnimalsPage implements OnInit {
  animalForm!: FormGroup;
  isLoading = false;

  constructor(
    private fb: FormBuilder,
    private toastController: ToastController,
    private router: Router
  ) {}

  ngOnInit() {
    this.animalForm = this.fb.group({
      name: ['', Validators.required],
      type: ['', Validators.required],
      age: ['', Validators.required],
      breed: [''],
      healthStatus: ['Healthy']
    });
  }

  get f() {
    return this.animalForm.controls;
  }

  async showToast(message: string, color: string = 'success') {
    const toast = await this.toastController.create({
      message,
      duration: 3000,
      position: 'bottom',
      color,
    });
    await toast.present();
  }

  async addAnimal() {
    if (this.animalForm.invalid) {
      this.showToast('Please fill all required fields.', 'danger');
      return;
    }

    this.isLoading = true;

    try {
      const user = auth.currentUser;
      if (!user) {
        this.showToast('User not logged in.', 'danger');
        this.isLoading = false;
        return;
      }

      const uid = user.uid;
      const animalData = {
        ...this.animalForm.value,
        createdAt: new Date().toISOString()
      };

      await addDoc(collection(db, `users/${uid}/animals`), animalData);
      this.showToast('Animal added successfully!');
      this.animalForm.reset();
      this.router.navigate(['/farmerdasboard']); // Redirect to farmer dashboard
    } catch (err: any) {
      console.error('Error adding animal:', err);
      this.showToast(err.message || 'Error adding animal', 'danger');
    } finally {
      this.isLoading = false;
    }
  }
}
