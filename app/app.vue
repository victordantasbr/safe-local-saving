<script setup lang="ts">
import 'vue-sonner/style.css'
import { Toaster } from './components/ui/sonner'
</script>

<template>
  <div class="dark min-h-screen">
    <NuxtPwaManifest />
    <NuxtPage />
    <Toaster
      theme="dark"
      position="bottom-right"
      close-button-position="top-right"
      :duration="4000"
      rich-colors
      close-button
    />
  </div>
</template>

<style>
:root {
  color-scheme: dark;
  --background: oklch(0.13 0.02 255);
  --foreground: oklch(0.96 0.01 230);
  --card: oklch(0.18 0.025 255);
  --card-foreground: var(--foreground);
  --popover: oklch(0.18 0.025 255);
  --popover-foreground: var(--foreground);
  --primary: oklch(0.82 0.14 170);
  --primary-foreground: oklch(0.16 0.03 250);
  --secondary: oklch(0.25 0.025 255);
  --secondary-foreground: var(--foreground);
  --muted: oklch(0.23 0.025 255);
  --muted-foreground: oklch(0.73 0.02 240);
  --accent: oklch(0.28 0.04 190);
  --accent-foreground: oklch(0.93 0.04 170);
  --destructive: oklch(0.66 0.2 27);
  --border: oklch(0.3 0.025 255);
  --input: oklch(0.3 0.025 255);
  --ring: oklch(0.82 0.14 170);
  --destructive-surface: oklch(0.27 0.1 27);
  --destructive-foreground: oklch(0.92 0.04 25);
  --chart-1: oklch(0.82 0.14 170);
  --chart-2: oklch(0.72 0.12 220);
  --chart-3: oklch(0.74 0.15 80);
  --chart-4: oklch(0.68 0.18 300);
  --chart-5: oklch(0.7 0.2 30);
  --sidebar: var(--card);
  --sidebar-foreground: var(--foreground);
  --sidebar-primary: var(--primary);
  --sidebar-primary-foreground: var(--primary-foreground);
  --sidebar-accent: var(--accent);
  --sidebar-accent-foreground: var(--accent-foreground);
  --sidebar-border: var(--border);
  --sidebar-ring: var(--ring);

  --success: oklch(0.78 0.15 155);
  --warning: oklch(0.82 0.16 80);
  --info: oklch(0.78 0.14 240);
  --risk-surface: oklch(0.2 0.045 35);
  --code-surface: oklch(0.1 0.02 255);
  --code-foreground: oklch(0.84 0.06 240);
  --control-background: oklch(0.15 0.025 255);

  --app-font-sans: Inter, ui-sans-serif, system-ui, sans-serif;
  --font-size-xs: 0.75rem;
  --font-size-sm: 0.875rem;
  --font-size-base: 1rem;
  --font-size-lg: 1.125rem;
  --font-size-xl: 1.25rem;
  --font-size-2xl: 1.5rem;
  --font-size-display: clamp(2rem, 6vw, 3rem);
  --font-size-hero: clamp(2rem, 7vw, 3.4rem);
  --font-weight-normal: 400;
  --font-weight-medium: 500;
  --font-weight-semibold: 600;
  --font-weight-bold: 700;
  --line-height-normal: 1.5;
  --line-height-relaxed: 1.6;
  --tracking-wide: 0.1em;
  --tracking-wider: 0.12em;

  --space-unit: 0.25rem;
  --space-1: calc(var(--space-unit) * 1);
  --space-1-5: calc(var(--space-unit) * 1.5);
  --space-2: calc(var(--space-unit) * 2);
  --space-2-5: calc(var(--space-unit) * 2.5);
  --space-3: calc(var(--space-unit) * 3);
  --space-3-5: calc(var(--space-unit) * 3.5);
  --space-4: calc(var(--space-unit) * 4);
  --space-5: calc(var(--space-unit) * 5);
  --space-6: calc(var(--space-unit) * 6);
  --space-8: calc(var(--space-unit) * 8);
  --space-10: calc(var(--space-unit) * 10);
  --space-12: calc(var(--space-unit) * 12);
  --space-16: calc(var(--space-unit) * 16);
  --space-11: calc(var(--space-unit) * 11);
  --space-page: clamp(1rem, 3vw, 2rem);
  --space-section: 1.5rem;
  --space-card: 1rem;
  --space-control: 0.625rem;
  --content-width: 65.625rem;
  --content-width-narrow: 47.5rem;
  --control-max-width: 20rem;
  --layout-min-item-width: 12rem;
  --code-max-height: 20rem;
  --minimum-layout-width: 20rem;
  --focus-ring-width: 2px;
  --focus-ring-offset: 2px;
  --radius-pill: 9999px;
  --radius: 0.75rem;
}

* {
  box-sizing: border-box;
}

html {
  background: var(--background);
}

body {
  min-width: var(--minimum-layout-width);
  margin: 0;
  background: var(--background);
  color: var(--foreground);
  font-family: var(--app-font-sans);
  font-size: var(--font-size-base);
  line-height: var(--line-height-normal);
  font-synthesis: none;
}

button,
input,
select,
textarea {
  font: inherit;
}

.form-label {
  display: grid !important;
  align-items: start;
  gap: var(--space-2);
}

a {
  color: var(--primary);
}
</style>
