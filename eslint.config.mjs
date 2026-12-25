import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const engineForbiddenPatterns = [
  {
    group: [
      'react',
      'react/*',
      'react-dom',
      'react-dom/*',
      'next',
      'next/*',
      'zod',
      'zustand',
      'zustand/*',
      'katex',
      'katex/*',
      '@/content',
      '@/content/**',
      '@/store',
      '@/store/**',
      '@/lib',
      '@/lib/**',
      '@/components',
      '@/components/**',
      '@/app',
      '@/app/**',
      '../content',
      '../content/**',
      '../../content',
      '../../content/**',
      '../../../content',
      '../../../content/**',
      '../store',
      '../store/**',
      '../../store',
      '../../store/**',
      '../../../store',
      '../../../store/**',
      '../lib',
      '../lib/**',
      '../../lib',
      '../../lib/**',
      '../../../lib',
      '../../../lib/**',
      '../components',
      '../components/**',
      '../../components',
      '../../components/**',
      '../../../components',
      '../../../components/**',
      '../app',
      '../app/**',
      '../../app',
      '../../app/**',
      '../../../app',
      '../../../app/**',
    ],
    message:
      'src/engine must remain pure TypeScript and may only import from src/engine.',
  },
];

const engineForbiddenGlobals = [
  { name: 'window', message: 'DOM globals are forbidden in src/engine.' },
  { name: 'document', message: 'DOM globals are forbidden in src/engine.' },
  { name: 'navigator', message: 'Browser globals are forbidden in src/engine.' },
  { name: 'localStorage', message: 'Storage globals are forbidden in src/engine.' },
  { name: 'sessionStorage', message: 'Storage globals are forbidden in src/engine.' },
  { name: 'fetch', message: 'Network globals are forbidden in src/engine.' },
  { name: 'HTMLElement', message: 'DOM globals are forbidden in src/engine.' },
  { name: 'SVGElement', message: 'DOM globals are forbidden in src/engine.' },
  {
    name: 'CanvasRenderingContext2D',
    message: 'Canvas globals are forbidden in src/engine.',
  },
  {
    name: 'requestAnimationFrame',
    message: 'Browser globals are forbidden in src/engine.',
  },
];

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'coverage/**',
    'playwright-report/**',
    'test-results/**',
    'next-env.d.ts',
    'MD files/**',
    'reports/**',
  ]),
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    files: ['src/engine/**/*.{ts,tsx}'],
    ignores: ['src/engine/**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            ...engineForbiddenPatterns,
            {
              group: ['vitest', 'vitest/*'],
              message: 'Vitest may only be imported inside *.test.ts files.',
            },
          ],
        },
      ],
      'no-restricted-globals': ['error', ...engineForbiddenGlobals],
    },
  },
  {
    files: ['src/engine/**/*.test.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: engineForbiddenPatterns }],
      'no-restricted-globals': ['error', ...engineForbiddenGlobals],
    },
  },
  {
    files: ['src/content/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'react',
                'react/*',
                'react-dom',
                'react-dom/*',
                'next',
                'next/*',
                '@/store',
                '@/store/**',
                '@/components',
                '@/components/**',
                '@/app',
                '@/app/**',
                '../store',
                '../store/**',
                '../../store',
                '../../store/**',
                '../components',
                '../components/**',
                '../../components',
                '../../components/**',
                '../app',
                '../app/**',
                '../../app',
                '../../app/**',
              ],
              message:
                'src/content may only import from src/content, zod, and types/data from src/engine.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/store/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'react',
                'react/*',
                'react-dom',
                'react-dom/*',
                'next',
                'next/*',
                '@/components',
                '@/components/**',
                '@/app',
                '@/app/**',
                '../components',
                '../components/**',
                '../../components',
                '../../components/**',
                '../app',
                '../app/**',
                '../../app',
                '../../app/**',
              ],
              message: 'src/store may not import from react, next, components, or app.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/lib/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'react',
                'react/*',
                'react-dom',
                'react-dom/*',
                'next',
                'next/*',
                '@/store',
                '@/store/**',
                '@/components',
                '@/components/**',
                '@/app',
                '@/app/**',
                '../store',
                '../store/**',
                '../../store',
                '../../store/**',
                '../components',
                '../components/**',
                '../../components',
                '../../components/**',
                '../app',
                '../app/**',
                '../../app',
                '../../app/**',
              ],
              message:
                'src/lib may not import from react, next, store, components, or app.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/components/**/*.{ts,tsx}', 'src/app/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@/engine',
                '@/engine/**',
                '../engine',
                '../engine/**',
                '../../engine',
                '../../engine/**',
                '../../../engine',
                '../../../engine/**',
              ],
              message:
                'Components and routes must access engine data/types via @/content/registry or @/store.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['scripts/**/*.{ts,mjs}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'react',
                'react/*',
                'react-dom',
                'react-dom/*',
                'next',
                'next/*',
                '@/components',
                '@/components/**',
                '@/app',
                '@/app/**',
              ],
              message: 'scripts may not import React, Next.js, components, or app.',
            },
          ],
        },
      ],
    },
  },
]);
