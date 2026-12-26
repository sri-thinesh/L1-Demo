import path from 'node:path';
import { builtinModules } from 'node:module';
import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const PROJECT_ROOT = path.resolve(import.meta.dirname);
const SRC_ROOT = path.join(PROJECT_ROOT, 'src');
const NODE_BUILTINS = new Set(
  builtinModules.flatMap((m) =>
    m.startsWith('node:') ? [m, m.slice(5)] : [m, `node:${m}`],
  ),
);

function normalizeSlashes(p) {
  return p.split(path.sep).join('/');
}

function getSourceArea(filename) {
  if (!filename || filename === '<input>') return null;
  const rel = normalizeSlashes(path.relative(PROJECT_ROOT, path.resolve(filename)));
  if (rel.startsWith('src/engine/')) return 'engine';
  if (rel.startsWith('src/content/')) return 'content';
  if (rel.startsWith('src/store/')) return 'store';
  if (rel.startsWith('src/lib/')) return 'lib';
  if (rel.startsWith('src/components/')) return 'components';
  if (rel.startsWith('src/app/')) return 'app';
  if (rel.startsWith('scripts/')) return 'scripts';
  return null;
}

function resolveImportTarget(specifier, filename) {
  if (specifier.startsWith('node:') || NODE_BUILTINS.has(specifier)) {
    return { kind: 'node-builtin', specifier };
  }
  if (specifier.startsWith('@/')) {
    const abs = path.resolve(SRC_ROOT, specifier.slice(2));
    return { kind: 'local', rel: normalizeSlashes(path.relative(PROJECT_ROOT, abs)) };
  }
  if (specifier.startsWith('src/')) {
    const abs = path.resolve(PROJECT_ROOT, specifier);
    return { kind: 'local', rel: normalizeSlashes(path.relative(PROJECT_ROOT, abs)) };
  }
  if (specifier.startsWith('.')) {
    const abs = path.resolve(path.dirname(path.resolve(filename)), specifier);
    return { kind: 'local', rel: normalizeSlashes(path.relative(PROJECT_ROOT, abs)) };
  }
  const parts = specifier.split('/');
  const pkg = specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
  return { kind: 'package', pkg, specifier };
}

function isAllowedImport(area, isTest, target) {
  if (area === 'engine') {
    if (target.kind === 'local') return target.rel.startsWith('src/engine/');
    if (target.kind === 'package') return isTest && target.pkg === 'vitest';
    return false;
  }
  if (area === 'content') {
    if (target.kind === 'local') {
      return (
        target.rel.startsWith('src/content/') || target.rel.startsWith('src/engine/')
      );
    }
    if (target.kind === 'package') {
      return target.pkg === 'zod' || (isTest && target.pkg === 'vitest');
    }
    return false;
  }
  if (area === 'store') {
    if (target.kind === 'local') {
      return (
        target.rel.startsWith('src/store/') ||
        target.rel.startsWith('src/lib/') ||
        target.rel.startsWith('src/engine/') ||
        target.rel === 'src/content/registry' ||
        target.rel.startsWith('src/content/registry.')
      );
    }
    if (target.kind === 'package') {
      return target.pkg === 'zustand' || (isTest && target.pkg === 'vitest');
    }
    return false;
  }
  if (area === 'lib') {
    if (target.kind === 'local') {
      return (
        target.rel.startsWith('src/lib/') ||
        target.rel.startsWith('src/content/') ||
        target.rel.startsWith('src/engine/')
      );
    }
    if (target.kind === 'package') {
      return target.pkg === 'zod' || (isTest && target.pkg === 'vitest');
    }
    return false;
  }
  if (area === 'components' || area === 'app') {
    if (target.kind === 'local') return !target.rel.startsWith('src/engine/');
    return true;
  }
  if (area === 'scripts') {
    if (target.kind === 'local') {
      return (
        !target.rel.startsWith('src/components/') &&
        !target.rel.startsWith('src/app/') &&
        !target.rel.startsWith('src/store/') &&
        !target.rel.startsWith('src/engine/')
      );
    }
    if (target.kind === 'package') {
      return (
        target.pkg !== 'react' && target.pkg !== 'react-dom' && target.pkg !== 'next'
      );
    }
    return true;
  }
  return true;
}

const boundariesPlugin = {
  rules: {
    'enforce-boundaries': {
      meta: {
        type: 'problem',
        docs: { description: 'Enforce ARCHITECTURE.md section 3 import boundaries.' },
        schema: [],
        messages: {
          forbidden:
            "Import '{{specifier}}' violates the '{{area}}' boundary in MD files/ARCHITECTURE.md.",
        },
      },
      create(context) {
        const filename = context.filename ?? context.getFilename();
        const area = getSourceArea(filename);
        if (!area) return {};
        const isTest = /\.test\.[cm]?[jt]sx?$/.test(filename);

        function checkSpecifier(node, specifier) {
          if (typeof specifier !== 'string' || !specifier) return;
          const target = resolveImportTarget(specifier, filename);
          // Scripts may import pure circuit definitions from src/engine/circuits/** only.
          if (
            area === 'scripts' &&
            target.kind === 'local' &&
            target.rel.startsWith('src/engine/circuits/')
          ) {
            return;
          }
          if (!isAllowedImport(area, isTest, target)) {
            context.report({ node, messageId: 'forbidden', data: { specifier, area } });
          }
        }

        return {
          ImportDeclaration(node) {
            checkSpecifier(node.source, node.source.value);
          },
          ExportNamedDeclaration(node) {
            if (node.source) checkSpecifier(node.source, node.source.value);
          },
          ExportAllDeclaration(node) {
            checkSpecifier(node.source, node.source.value);
          },
          ImportExpression(node) {
            if (node.source.type === 'Literal') {
              checkSpecifier(node.source, node.source.value);
            }
          },
          CallExpression(node) {
            if (
              node.callee.type === 'Identifier' &&
              node.callee.name === 'require' &&
              node.arguments.length === 1 &&
              node.arguments[0].type === 'Literal'
            ) {
              checkSpecifier(node.arguments[0], node.arguments[0].value);
            }
          },
        };
      },
    },
  },
};

const engineForbiddenGlobals = [
  'window',
  'document',
  'navigator',
  'localStorage',
  'sessionStorage',
  'fetch',
  'HTMLElement',
  'SVGElement',
  'Element',
  'Node',
  'Event',
  'AbortController',
  'URLSearchParams',
  'history',
  'location',
  'CanvasRenderingContext2D',
  'AudioContext',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'setTimeout',
  'clearTimeout',
  'setInterval',
  'clearInterval',
  'queueMicrotask',
  'console',
  'performance',
  'globalThis',
  'self',
].map((name) => ({
  name,
  message: `Global '${name}' is forbidden in pure src/engine code.`,
}));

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
    plugins: { l1: boundariesPlugin },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      'l1/enforce-boundaries': 'error',
    },
  },
  {
    files: ['src/engine/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-globals': ['error', ...engineForbiddenGlobals],
      'no-restricted-properties': [
        'error',
        {
          object: 'globalThis',
          message:
            'Accessing globalThis properties is forbidden in pure src/engine code.',
        },
        {
          object: 'self',
          message: 'Accessing self properties is forbidden in pure src/engine code.',
        },
      ],
    },
  },
]);
