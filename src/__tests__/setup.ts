// src/__tests__/setup.ts
import { beforeAll, afterAll } from '@jest/globals';
import * as fs from 'fs';


beforeAll(() => {
  // Create test directories
  const testDirs = ['./test-uploads', './test-downloads', './test-logs'];
  testDirs.forEach(dir => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });
});

afterAll(() => {
  // Cleanup test files if needed
  const testDirs = ['./test-uploads', './test-downloads'];
  testDirs.forEach(dir => {
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
