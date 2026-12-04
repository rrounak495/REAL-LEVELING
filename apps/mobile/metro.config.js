/**
 * metro.config.js — Real Leveling Mobile
 *
 * Responsibilities:
 * 1. withNativeWind — processes global.css through PostCSS/Tailwind
 * 2. Monorepo support — ensures Metro resolves packages from workspace root
 * 3. Explicit projectRoot — prevents Expo CLI's serverRoot (workspace root)
 *    from hijacking the bundle entry point resolution in monorepo setups.
 */
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');
const path = require('path');

// apps/mobile directory
const projectRoot = __dirname;
// workspace root (two levels up: apps/mobile -> apps -> REAL LEVLING)
const workspaceRoot = path.resolve(projectRoot, '../..');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(projectRoot);

// ── Monorepo: Watch only hoisted root node_modules instead of entire workspace ──
config.watchFolders = [path.resolve(workspaceRoot, 'node_modules')];

// ── Monorepo: Resolve node_modules from mobile-app first, then workspace ─
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

// ── Performance: Block huge non-app folders from being crawled by Metro ──
const defaultBlockList = Array.isArray(config.resolver.blockList)
  ? config.resolver.blockList
  : config.resolver.blockList
    ? [config.resolver.blockList]
    : [];

config.resolver.blockList = [
  ...defaultBlockList,
  /.*node_modules - Copy.*/,
  /.*apps - Copy.*/,
  /.*apps[/\\]web[/\\]\.next.*/,
  /.*apps[/\\]web[/\\]node_modules.*/,
  /.*scratch.*/,
  /.*\.git.*/,
];

// ── Monorepo: Disallow symlinks from being followed into workspace root ──
// This prevents Metro from re-resolving the entry point from workspace root
// when Expo CLI sets serverRoot = workspaceRoot.
config.resolver.disableHierarchicalLookup = false;

// ── NativeWind: Process global.css with explicit paths ───────────────────
module.exports = withNativeWind(config, {
  input: path.resolve(projectRoot, 'global.css'),
  configPath: path.resolve(projectRoot, 'tailwind.config.js'),
  inlineRem: 16,
});
