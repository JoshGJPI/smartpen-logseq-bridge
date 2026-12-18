/**
 * NeoSmartpen → LogSeq Bridge
 * Svelte App Entry Point
 * Force rebuild timestamp: 2024-12-19
 */

// Load polyfills first (required by web_pen_sdk)
import '$lib/polyfills.js';

// Design tokens, fonts and base styles (before any component's own styles).
import './styles/theme.css';
import '$stores/theme.js'; // puts the chosen background color on <html> before anything draws
import App from './App.svelte';

const app = new App({
  target: document.getElementById('app'),
});

export default app;
