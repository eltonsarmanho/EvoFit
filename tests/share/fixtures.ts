import type { ShareData } from '@/features/share/domain/share-data';

/** Invented people and workouts. */
export const workout: ShareData = {
  studentName: 'Marina Souza',
  date: '2026-12-16',
  trainingName: 'Peito e tríceps',
  exerciseCount: 7,
  setCount: 24,
  muscleGroups: ['Peito', 'Tríceps', 'Ombros'],
  loadIncreases: 3,
  weekPosition: 3,
  watch: null,
  activities: null,
};

export const watched: ShareData = { ...workout, watch: { minutes: 52, calories: 386, zone: 3 } };

export const bare: ShareData = {
  ...workout,
  studentName: null,
  exerciseCount: 1,
  setCount: null,
  muscleGroups: [],
  loadIncreases: null,
  weekPosition: null,
};

export const free: ShareData = { ...bare, trainingName: 'Treino Livre', exerciseCount: 0, activities: ['Corrida', 'Alongamento'] };
