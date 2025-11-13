import { Injectable } from '@angular/core';
import { collection, addDoc, doc, setDoc, updateDoc, deleteDoc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../../firebase-config'; // adjust path to your firebase-config export

export interface Animal {
  id?: string;
  tag?: string;
  species?: string;
  breed?: string;
  age?: number;
  healthStatus?: 'Healthy' | 'Sick' | string;
  weight?: number;
  createdAt?: string;
  [key: string]: any;
}

@Injectable({
  providedIn: 'root'
})
export class AnimalService {
  private animalsCollectionPath = 'animals'; // top-level collection or per-user path handled by consumer

  constructor() {}

  // Add an animal under a specific user (e.g. collectionPath = `users/${uid}/animals`)
  async addAnimal(collectionPath: string, animal: Animal): Promise<string> {
    const colRef = collection(db, collectionPath);
    const docRef = await addDoc(colRef, {
      ...animal,
      createdAt: new Date().toISOString()
    });
    return docRef.id;
  }

  // Get all animals from a collectionPath
  async getAnimals(collectionPath: string): Promise<Animal[]> {
    const colRef = collection(db, collectionPath);
    const snap = await getDocs(colRef);
    return snap.docs.map(d => ({ id: d.id, ...d.data() })) as Animal[];
  }

  // Get single animal by id
  async getAnimalById(collectionPath: string, animalId: string): Promise<Animal | null> {
    const docRef = doc(db, collectionPath, animalId);
    const d = await getDoc(docRef);
    return d.exists() ? ({ id: d.id, ...d.data() } as Animal) : null;
  }

  // Update animal
  async updateAnimal(collectionPath: string, animalId: string, data: Partial<Animal>): Promise<void> {
    const docRef = doc(db, collectionPath, animalId);
    await updateDoc(docRef, {
      ...data,
      updatedAt: new Date().toISOString()
    } as any);
  }

  // Delete animal
  async deleteAnimal(collectionPath: string, animalId: string): Promise<void> {
    const docRef = doc(db, collectionPath, animalId);
    await deleteDoc(docRef);
  }

  // Optional: check duplicates by tag
  async findByTag(collectionPath: string, tag: string): Promise<Animal[]> {
    const colRef = collection(db, collectionPath);
    const q = query(colRef, where('tag', '==', tag));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() })) as Animal[];
  }
}
