import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Chemins relatifs : l'application marche quel que soit le nom du dépôt.
export default defineConfig({ plugins: [react()], base: './' });
