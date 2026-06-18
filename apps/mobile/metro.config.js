// Metro config for the SANAD monorepo (npm workspaces).
// Lets Metro resolve modules from the repo-root node_modules and watch the
// shared packages/ workspace (e.g. @sanad/types).
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

// 1. Watch the monorepo root too (preserve Expo's defaults) so changes in
//    packages/ (e.g. @sanad/types) are picked up.
config.watchFolders = [...(config.watchFolders ?? []), workspaceRoot];

// 2. Resolve modules from both the app and the repo root (npm workspaces hoist).
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(workspaceRoot, "node_modules"),
];

module.exports = config;
