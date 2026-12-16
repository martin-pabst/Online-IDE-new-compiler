import { mergeConfig, type UserConfig } from 'vite';
import testConfig from './vitest.config';

/**
 * Benchmarks (npm run benchmark), see src/test/benchmark/InterpreterBenchmark.benchmark.ts
 */
const config = mergeConfig(testConfig as UserConfig, { test: { maxWorkers: 1 } });
config.test.include = ['src/test/benchmark/*.benchmark.ts'];

export default config;
