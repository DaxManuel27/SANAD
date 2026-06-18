/** @type {import('jest').Config} */
module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  // Only unit-test pure logic here. Component/Expo rendering is out of scope for
  // this suite (would need jsdom + a React Native transform); these run in Node.
  roots: ["<rootDir>/tests"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/$1",
  },
  transform: {
    "^.+\\.(ts|tsx)$": [
      "ts-jest",
      {
        // The repo tsconfig targets Next's bundler; relax module settings so
        // ts-jest can run these files standalone under CommonJS.
        tsconfig: {
          module: "commonjs",
          esModuleInterop: true,
          resolveJsonModule: true,
          jsx: "react-jsx",
          skipLibCheck: true,
        },
      },
    ],
  },
};
